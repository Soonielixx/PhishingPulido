/**
 * Pruebas de las restricciones de seguridad.
 */
'use strict';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer, countEvents } = require('./helpers');
const { localhostOnly, isLoopbackAddress, hostnameFromHeader } = require('../src/middleware/localhostOnly');

describe('Cabeceras de seguridad (Helmet)', () => {
  let srv;
  before(async () => {
    srv = await startTestServer();
  });
  after(async () => srv.close());

  test('la CSP solo permite recursos propios y bloquea formularios y scripts en línea', async () => {
    const res = await srv.request({ path: '/' });
    const csp = res.headers['content-security-policy'];
    assert.ok(csp, 'falta Content-Security-Policy');
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /script-src 'self'(;|$)/);
    assert.match(csp, /connect-src 'self'/);
    assert.match(csp, /form-action 'none'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /object-src 'none'/);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|https?:\/\//);
  });

  test('envía cabeceras anti-sniffing, anti-iframe y sin referrer', async () => {
    const res = await srv.request({ path: '/' });
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-frame-options'], 'SAMEORIGIN');
    assert.equal(res.headers['referrer-policy'], 'no-referrer');
    assert.equal(res.headers['x-powered-by'], undefined);
    assert.equal(res.headers['strict-transport-security'], undefined);
  });

  test('no establece cookies', async () => {
    const pages = ['/', '/simulation.html', '/api/health', '/api/stats'];
    for (const path of pages) {
      const res = await srv.request({ path });
      assert.equal(res.headers['set-cookie'], undefined, `cookie en ${path}`);
    }
  });
});

describe('Restricción al equipo local', () => {
  let srv;
  before(async () => {
    srv = await startTestServer();
  });
  after(async () => srv.close());

  test('acepta Host 127.0.0.1, localhost y [::1]', async () => {
    for (const host of ['127.0.0.1', `localhost:${srv.port}`, `[::1]:${srv.port}`]) {
      const res = await srv.request({ path: '/api/health', headers: { Host: host } });
      assert.equal(res.status, 200, host);
    }
  });

  test('rechaza otros Host (DNS rebinding) en páginas, API y dashboard', async () => {
    for (const path of ['/', '/dashboard.html', '/api/stats', '/api/health']) {
      const res = await srv.request({ path, headers: { Host: 'evil.example' } });
      assert.equal(res.status, 403, path);
    }
  });

  test('el middleware rechaza conexiones que no son loopback', () => {
    const middleware = localhostOnly();
    let statusCode;
    let nextCalled = false;
    const req = { socket: { remoteAddress: '192.168.1.50' }, headers: { host: '127.0.0.1:3000' } };
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    };
    middleware(req, res, () => {
      nextCalled = true;
    });
    assert.equal(statusCode, 403);
    assert.equal(nextCalled, false);
  });

  test('isLoopbackAddress reconoce solo direcciones locales', () => {
    for (const ok of ['127.0.0.1', '127.1.2.3', '::1', '::ffff:127.0.0.1']) assert.ok(isLoopbackAddress(ok), ok);
    for (const bad of ['10.0.0.1', '192.168.0.2', '::ffff:10.0.0.1', '0.0.0.0', '', undefined]) {
      assert.ok(!isLoopbackAddress(bad), String(bad));
    }
  });

  test('hostnameFromHeader separa el puerto e IPv6', () => {
    assert.equal(hostnameFromHeader('LocalHost:3000'), 'localhost');
    assert.equal(hostnameFromHeader('[::1]:3000'), '[::1]');
    assert.equal(hostnameFromHeader(''), null);
  });
});

describe('Protección contra peticiones entre sitios', () => {
  let srv;
  before(async () => {
    srv = await startTestServer();
  });
  after(async () => srv.close());

  test('rechaza POST con Origin externo', async () => {
    const res = await srv.request({
      method: 'POST',
      path: '/api/events',
      body: { event_type: 'page_view' },
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(res.status, 403);
    assert.equal(countEvents(srv.db), 0);
  });

  test('rechaza POST con Sec-Fetch-Site: cross-site', async () => {
    const res = await srv.request({
      method: 'POST',
      path: '/api/events',
      body: { event_type: 'page_view' },
      headers: { 'Sec-Fetch-Site': 'cross-site' },
    });
    assert.equal(res.status, 403);
  });

  test('acepta POST del mismo origen', async () => {
    const res = await srv.request({
      method: 'POST',
      path: '/api/events',
      body: { event_type: 'page_view' },
      headers: { Origin: `http://127.0.0.1:${srv.port}`, 'Sec-Fetch-Site': 'same-origin' },
    });
    assert.equal(res.status, 201);
  });
});

describe('Limitación de tasa', () => {
  let srv;
  before(async () => {
    srv = await startTestServer({ rateLimit: { eventsMax: 3, apiMax: 50 } });
  });
  after(async () => srv.close());

  test('devuelve 429 al superar el límite de eventos', async () => {
    const statuses = [];
    for (let i = 0; i < 5; i += 1) {
      const res = await srv.request({ method: 'POST', path: '/api/events', body: { event_type: 'page_view' } });
      statuses.push(res.status);
    }
    assert.deepEqual(statuses, [201, 201, 201, 429, 429]);
    assert.equal(countEvents(srv.db), 3);
  });

  test('incluye cabeceras estándar de RateLimit', async () => {
    const res = await srv.request({ path: '/api/health' });
    assert.ok(res.headers.ratelimit || res.headers['ratelimit-policy'], 'faltan cabeceras RateLimit');
  });
});

describe('Archivos estáticos', () => {
  let srv;
  before(async () => {
    srv = await startTestServer();
  });
  after(async () => srv.close());

  test('sirve todas las páginas del frontend', async () => {
    for (const path of ['/', '/simulation.html', '/education.html', '/about.html', '/dashboard.html']) {
      const res = await srv.request({ path });
      assert.equal(res.status, 200, path);
      assert.match(res.headers['content-type'], /text\/html/);
    }
  });

  test('sirve Chart.js localmente', async () => {
    const res = await srv.request({ path: '/vendor/chart.umd.min.js' });
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /javascript/);
  });

  test('no permite salir de public/ (path traversal) ni leer archivos ocultos', async () => {
    for (const path of ['/../package.json', '/%2e%2e/package.json', '/.env', '/../src/config/index.js']) {
      const res = await srv.request({ path });
      assert.notEqual(res.status, 200, path);
      assert.ok(!res.text.includes('"dependencies"'), path);
    }
  });

  test('el HTML no contiene scripts en línea ni recursos externos', async () => {
    for (const path of ['/', '/simulation.html', '/education.html', '/about.html', '/dashboard.html']) {
      const { text } = await srv.request({ path });
      assert.doesNotMatch(text, /<script(?![^>]*\bsrc=)[^>]*>/i, `script en línea en ${path}`);
      assert.doesNotMatch(text, /\son[a-z]+\s*=/i, `manejador en línea en ${path}`);
      assert.doesNotMatch(text, /(src|href)="https?:\/\//i, `recurso externo en ${path}`);
    }
  });

  test('la simulación no tiene <form> ni campos con atributo name', async () => {
    const { text } = await srv.request({ path: '/simulation.html' });
    assert.doesNotMatch(text, /<form[\s>]/i);
    const inputs = text.match(/<input[^>]*>/gi) || [];
    assert.ok(inputs.length >= 2);
    for (const input of inputs) {
      assert.doesNotMatch(input, /\sname=/i);
      assert.match(input, /\sreadonly/i);
      assert.doesNotMatch(input, /type="password"/i);
    }
  });
});
