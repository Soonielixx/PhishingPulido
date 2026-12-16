/**
 * Utilidades compartidas por las pruebas.
 *
 * Se usa node:http (y no fetch) porque fetch no permite modificar la cabecera
 * Host, necesaria para probar la protección contra DNS rebinding.
 */
'use strict';

const http = require('node:http');
const { createApp } = require('../src/app');

/**
 * Arranca una app aislada en 127.0.0.1 con puerto aleatorio y BD en memoria.
 * @param {object} [options] Opciones para createApp (p. ej. rateLimit).
 */
function startTestServer(options = {}) {
  const { app, db } = createApp({ dbFile: ':memory:', ...options });
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1');
    server.once('error', reject);
    server.once('listening', () => {
      const { port } = server.address();
      resolve({
        app,
        db,
        port,
        request: (opts) => request({ port, ...opts }),
        close: () =>
          new Promise((done) => {
            server.close(() => {
              db.close();
              done();
            });
            server.closeAllConnections();
          }),
      });
    });
  });
}

/**
 * Petición HTTP mínima.
 * @param {object} opts
 * @param {number} opts.port
 * @param {string} [opts.method='GET']
 * @param {string} opts.path
 * @param {object} [opts.headers]
 * @param {string|object} [opts.body]  Objetos se serializan a JSON automáticamente.
 * @returns {Promise<{ status: number, headers: object, text: string, json: any }>}
 */
function request({ port, method = 'GET', path, headers = {}, body }) {
  return new Promise((resolve, reject) => {
    let payload;
    const finalHeaders = { ...headers };

    if (body !== undefined) {
      payload = typeof body === 'string' ? body : JSON.stringify(body);
      if (typeof body !== 'string' && !finalHeaders['Content-Type']) {
        finalHeaders['Content-Type'] = 'application/json';
      }
      finalHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(
      { host: '127.0.0.1', port, method, path, headers: finalHeaders, agent: false },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      }
    );
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

/** Número total de filas en la tabla events. */
function countEvents(db) {
  return db.prepare('SELECT COUNT(*) AS n FROM events').get().n;
}

module.exports = { startTestServer, request, countEvents };
