/**
 * Pruebas de los endpoints REST: /api/health, /api/events y /api/stats.
 */
'use strict';

const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer, countEvents } = require('./helpers');
const config = require('../src/config');

let srv;
before(async () => {
  srv = await startTestServer();
});
after(async () => {
  await srv.close();
});
beforeEach(() => {
  srv.db.exec('DELETE FROM events');
});

const postEvent = (body, headers) => srv.request({ method: 'POST', path: '/api/events', body, headers });

describe('GET /api/health', () => {
  test('responde 200 con estado de la base de datos', async () => {
    const res = await srv.request({ path: '/api/health' });
    assert.equal(res.status, 200);
    assert.equal(res.json.status, 'ok');
    assert.equal(res.json.database, 'ok');
    assert.equal(typeof res.json.uptime_seconds, 'number');
    assert.equal(res.headers['cache-control'], 'no-store');
  });
});

describe('POST /api/events – eventos permitidos', () => {
  for (const type of Object.keys(config.events.types)) {
    test(`acepta "${type}"`, async () => {
      const res = await postEvent({ event_type: type, campaign_id: 'grupo-a' });
      assert.equal(res.status, 201);
      assert.deepEqual(res.json.event, {
        id: res.json.event.id,
        event_type: type,
        campaign_id: 'grupo-a',
        event_status: 'completed',
      });
      assert.equal(countEvents(srv.db), 1);
    });
  }

  test('usa la campaña "demo" si no se indica', async () => {
    const res = await postEvent({ event_type: 'page_view' });
    assert.equal(res.status, 201);
    assert.equal(res.json.event.campaign_id, 'demo');
  });

  test('normaliza la campaña a minúsculas', async () => {
    const res = await postEvent({ event_type: 'page_view', campaign_id: ' Grupo-B ' });
    assert.equal(res.status, 201);
    assert.equal(res.json.event.campaign_id, 'grupo-b');
  });

  test('acepta Content-Type con charset', async () => {
    const res = await postEvent(JSON.stringify({ event_type: 'help_click' }), {
      'Content-Type': 'application/json; charset=utf-8',
    });
    assert.equal(res.status, 201);
  });

  test('acepta y guarda un event_status permitido', async () => {
    const res = await postEvent({ event_type: 'form_interaction', event_status: 'started' });
    assert.equal(res.status, 201);
    assert.equal(res.json.event.event_status, 'started');
    assert.equal(srv.db.prepare("SELECT event_status FROM events WHERE id=?").get(res.json.event.id).event_status, 'started');
  });

  test('crea la campaña nueva al vuelo y la relaciona por clave foránea', async () => {
    const res = await postEvent({ event_type: 'page_view', campaign_id: 'turno-noche' });
    assert.equal(res.status, 201);
    const row = srv.db
      .prepare('SELECT c.campaign_name AS name FROM events e JOIN campaigns c ON c.id=e.campaign_id WHERE e.id=?')
      .get(res.json.event.id);
    assert.equal(row.name, 'turno-noche');
  });
});

describe('POST /api/events – event_status inválido', () => {
  test('rechaza un event_status fuera de la lista', async () => {
    const res = await postEvent({ event_type: 'page_view', event_status: 'robado' });
    assert.equal(res.status, 400);
    assert.equal(countEvents(srv.db), 0);
  });
});

describe('POST /api/events – rechazos', () => {
  const rejectCases = [
    ['tipo no incluido en la lista blanca', { event_type: 'credential_submit' }, 400],
    ['tipo con mayúsculas', { event_type: 'PAGE_VIEW' }, 400],
    ['tipo numérico', { event_type: 42 }, 400],
    ['sin event_type', { campaign_id: 'demo' }, 400],
    ['objeto vacío', {}, 400],
    ['nombre de propiedad heredada (__proto__ como tipo)', { event_type: '__proto__' }, 400],
    ['campaña con caracteres no permitidos', { event_type: 'page_view', campaign_id: '<script>' }, 400],
    ['campaña demasiado larga', { event_type: 'page_view', campaign_id: 'a'.repeat(33) }, 400],
    ['campaña no textual', { event_type: 'page_view', campaign_id: ['demo'] }, 400],
  ];

  for (const [name, body, status] of rejectCases) {
    test(`rechaza ${name}`, async () => {
      const res = await postEvent(body);
      assert.equal(res.status, status);
      assert.equal(typeof res.json.error, 'string');
      assert.equal(countEvents(srv.db), 0);
    });
  }

  test('rechaza propiedades adicionales (p. ej. credenciales) y no guarda NADA', async () => {
    const res = await postEvent({
      event_type: 'login_attempt',
      campaign_id: 'demo',
      username: 'alumno',
      password: 'secreto123',
    });
    assert.equal(res.status, 400);
    assert.equal(countEvents(srv.db), 0);
    // La respuesta no refleja los valores recibidos.
    assert.ok(!res.text.includes('secreto123'));
    assert.ok(!res.text.includes('alumno'));
  });

  test('rechaza un array como cuerpo', async () => {
    const res = await postEvent([{ event_type: 'page_view' }]);
    assert.equal(res.status, 400);
    assert.equal(countEvents(srv.db), 0);
  });

  test('rechaza JSON mal formado con 400', async () => {
    const res = await postEvent('{"event_type": "page_view"', { 'Content-Type': 'application/json' });
    assert.equal(res.status, 400);
    assert.equal(res.json.error, 'JSON mal formado.');
  });

  test('rechaza un literal JSON que no es objeto (modo strict)', async () => {
    const res = await postEvent('"page_view"', { 'Content-Type': 'application/json' });
    assert.equal(res.status, 400);
  });

  test('rechaza Content-Type distinto de JSON con 415', async () => {
    const res = await postEvent('event_type=page_view', {
      'Content-Type': 'application/x-www-form-urlencoded',
    });
    assert.equal(res.status, 415);
    assert.equal(countEvents(srv.db), 0);
  });

  test('rechaza cuerpos de más de 1 KB con 413', async () => {
    const res = await postEvent({ event_type: 'page_view', campaign_id: 'x'.repeat(2048) });
    assert.equal(res.status, 413);
    assert.equal(countEvents(srv.db), 0);
  });

  test('rechaza métodos no definidos en /api/events', async () => {
    const res = await srv.request({ method: 'DELETE', path: '/api/events' });
    assert.equal(res.status, 404);
  });

  test('rutas /api inexistentes devuelven 404 en JSON', async () => {
    const res = await srv.request({ path: '/api/users' });
    assert.equal(res.status, 404);
    assert.equal(res.json.error, 'Recurso no encontrado.');
  });
});

describe('GET /api/stats', () => {
  async function seed(campaign, types) {
    for (const type of types) {
      const res = await postEvent({ event_type: type, campaign_id: campaign });
      assert.equal(res.status, 201);
    }
  }

  test('sin datos devuelve totales y porcentajes en cero', async () => {
    const res = await srv.request({ path: '/api/stats' });
    assert.equal(res.status, 200);
    assert.equal(res.json.totals.events, 0);
    assert.equal(res.json.rates.attempt_rate, 0);
    assert.equal(res.json.by_day.length, config.stats.days);
    assert.deepEqual(res.json.recent, []);
  });

  test('calcula totales, categorías y porcentajes', async () => {
    await seed('grupo-a', [
      'page_view', 'page_view', 'page_view', 'page_view',
      'form_interaction', 'form_interaction',
      'login_attempt',
      'report_click',
      'help_click',
      'link_click',
      'education_view',
      'quiz_completed',
    ]);

    const { json } = await srv.request({ path: '/api/stats' });
    assert.deepEqual(json.totals, {
      events: 12,
      visits: 4,
      interactions: 6, // form(2) + attempt(1) + report(1) + help(1) + link(1)
      clicks: 3, // link + help + report
      attempts: 1,
      reports: 1,
      form_interactions: 2,
      education_views: 1,
      quizzes_completed: 1,
    });
    assert.deepEqual(json.rates, { attempt_rate: 25, report_rate: 25, interaction_rate: 50 });
    assert.equal(json.by_type.length, Object.keys(config.events.types).length);
    assert.equal(json.by_type.find((t) => t.event_type === 'page_view').label, 'Visita a la simulación');

    const today = json.by_day.at(-1);
    assert.deepEqual({ v: today.visits, a: today.attempts, r: today.reports }, { v: 4, a: 1, r: 1 });
  });

  test('filtra por campaña y lista las campañas existentes', async () => {
    await seed('grupo-a', ['page_view', 'login_attempt']);
    await seed('grupo-b', ['page_view', 'page_view', 'report_click']);

    const { json } = await srv.request({ path: '/api/stats?campaign=grupo-b' });
    assert.equal(json.campaign, 'grupo-b');
    assert.equal(json.totals.visits, 2);
    assert.equal(json.totals.attempts, 0);
    assert.equal(json.totals.reports, 1);
    assert.ok(json.recent.every((e) => e.campaign_id === 'grupo-b'));
    // `campaigns` es el catálogo (incluye al menos las campañas de la semilla).
    const names = json.campaigns.map((c) => c.campaign_id);
    assert.ok(names.includes('grupo-a') && names.includes('grupo-b'));
  });

  test('"all" o vacío equivalen a todas las campañas', async () => {
    await seed('grupo-a', ['page_view']);
    await seed('grupo-b', ['page_view']);
    const all = await srv.request({ path: '/api/stats?campaign=all' });
    const empty = await srv.request({ path: '/api/stats?campaign=' });
    assert.equal(all.json.totals.visits, 2);
    assert.equal(empty.json.totals.visits, 2);
  });

  test('rechaza un parámetro campaign inválido', async () => {
    const res = await srv.request({ path: "/api/stats?campaign=a'%20OR%201=1" });
    assert.equal(res.status, 400);
  });

  test('la actividad reciente solo contiene campos anónimos', async () => {
    await seed('demo', ['page_view']);
    const { json } = await srv.request({ path: '/api/stats' });
    assert.deepEqual(
      Object.keys(json.recent[0]).sort(),
      ['campaign_id', 'created_at', 'event_status', 'event_type', 'id', 'label']
    );
  });

  test('incluye estadísticas por campaña', async () => {
    await seed('grupo-a', ['page_view', 'login_attempt']);
    await seed('grupo-b', ['page_view']);
    const { json } = await srv.request({ path: '/api/stats' });
    const grupoA = json.by_campaign.find((c) => c.campaign_id === 'grupo-a');
    assert.equal(grupoA.visits, 1);
    assert.equal(grupoA.attempts, 1);
    assert.equal(grupoA.attempt_rate, 100);
  });

  test('el porcentaje nunca supera el 100 %', async () => {
    await seed('demo', ['page_view', 'login_attempt', 'login_attempt']);
    const { json } = await srv.request({ path: '/api/stats' });
    assert.equal(json.rates.attempt_rate, 100);
  });
});

describe('GET /api/events', () => {
  async function seed(campaign, n, type = 'page_view') {
    for (let i = 0; i < n; i += 1) {
      await postEvent({ event_type: type, campaign_id: campaign });
    }
  }

  test('lista eventos anónimos con paginación', async () => {
    await seed('grupo-a', 5);
    const res = await srv.request({ path: '/api/events?limit=2' });
    assert.equal(res.status, 200);
    assert.equal(res.json.total, 5);
    assert.equal(res.json.limit, 2);
    assert.equal(res.json.events.length, 2);
    assert.ok(res.json.events[0].id > res.json.events[1].id);
    assert.deepEqual(
      Object.keys(res.json.events[0]).sort(),
      ['campaign_id', 'created_at', 'event_status', 'event_type', 'id', 'label']
    );
  });

  test('respeta el offset', async () => {
    await seed('demo', 4);
    const first = await srv.request({ path: '/api/events?limit=2&offset=0' });
    const second = await srv.request({ path: '/api/events?limit=2&offset=2' });
    const ids = new Set([...first.json.events, ...second.json.events].map((e) => e.id));
    assert.equal(ids.size, 4);
  });

  test('filtra por campaña', async () => {
    await seed('grupo-a', 2);
    await seed('grupo-b', 3);
    const res = await srv.request({ path: '/api/events?campaign=grupo-b' });
    assert.equal(res.json.total, 3);
    assert.ok(res.json.events.every((e) => e.campaign_id === 'grupo-b'));
  });

  test('acota el limit al máximo permitido', async () => {
    const res = await srv.request({ path: '/api/events?limit=99999' });
    assert.equal(res.status, 200);
    assert.ok(res.json.limit <= 200);
  });

  test('rechaza parámetros de paginación inválidos', async () => {
    for (const q of ['?limit=-1', '?limit=abc', '?offset=-5']) {
      const res = await srv.request({ path: `/api/events${q}` });
      assert.equal(res.status, 400, q);
    }
  });
});
