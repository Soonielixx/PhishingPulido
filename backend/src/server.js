/**
 * Punto de entrada: arranca el servidor HTTP en 127.0.0.1.
 *
 *   npm start      → producción local
 *   npm run dev    → con recarga automática (nodemon)
 */
'use strict';

const config = require('./config');
const { createApp } = require('./app');

/**
 * Arranca el servidor.
 * @param {object} [options]
 * @param {number} [options.port]   Puerto (0 = aleatorio, útil en pruebas).
 * @param {string} [options.dbFile] Ruta de la base de datos.
 * @param {boolean} [options.quiet] No imprimir mensajes.
 * @returns {Promise<{ server: import('node:http').Server, db: import('better-sqlite3').Database, url: string, close: () => Promise<void> }>}
 */
function start(options = {}) {
  const { app, db } = createApp({ dbFile: options.dbFile });
  const port = options.port ?? config.server.port;
  const host = config.server.host; // Siempre 127.0.0.1.

  return new Promise((resolve, reject) => {
    const server = app.listen(port, host);

    server.once('error', (err) => {
      db.close();
      if (err.code === 'EADDRINUSE') {
        reject(new Error(`El puerto ${port} ya está en uso. Prueba: PORT=3001 npm start`));
      } else {
        reject(err);
      }
    });

    server.once('listening', () => {
      const address = server.address();
      const url = `http://${address.address}:${address.port}`;

      const close = () =>
        new Promise((done) => {
          server.close(() => {
            if (db.open) db.close();
            done();
          });
          server.closeAllConnections();
        });

      if (!options.quiet) {
        console.log('──────────────────────────────────────────────');
        console.log(' Connectly – Phishing Awareness Lab');
        console.log(' Entorno académico · solo equipo local');
        console.log('──────────────────────────────────────────────');
        console.log(` Portal:      ${url}/`);
        console.log(` Simulación:  ${url}/simulation.html`);
        console.log(` Educación:   ${url}/education.html`);
        console.log(` Dashboard:   ${url}/dashboard.html`);
        console.log(` API salud:   ${url}/api/health`);
        console.log(` API eventos: ${url}/api/events`);
        console.log(' Ctrl+C para detener.');
      }

      resolve({ server, db, url, close });
    });
  });
}

// Arranque directo (no cuando se importa desde las pruebas).
if (require.main === module) {
  start()
    .then(({ close }) => {
      const shutdown = (signal) => {
        console.log(`\n${signal} recibido. Cerrando servidor…`);
        close().then(() => process.exit(0));
      };
      process.on('SIGINT', () => shutdown('SIGINT'));
      process.on('SIGTERM', () => shutdown('SIGTERM'));
    })
    .catch((err) => {
      console.error(`[inicio] ${err.message}`);
      process.exit(1);
    });
}

module.exports = { start };
