/**
 * Construcción de la aplicación Express (sin arrancar el servidor).
 *
 * Separar app.js de server.js permite que las pruebas creen instancias
 * aisladas con una base de datos en memoria y límites propios.
 */
'use strict';

const express = require('express');
const config = require('./config');
const { openDatabase } = require('./database/connection');
const { createEventRepository } = require('./database/eventRepository');
const { createCampaignRepository } = require('./database/campaignRepository');
const { createEventService } = require('./services/eventService');
const { createStatsService } = require('./services/statsService');
const { createEventsController } = require('./controllers/eventsController');
const { createStatsController } = require('./controllers/statsController');
const { createHealthController } = require('./controllers/healthController');
const { createApiRouter } = require('./routes/api');
const { localhostOnly } = require('./middleware/localhostOnly');
const { securityHeaders } = require('./middleware/security');
const { errorHandler } = require('./middleware/errorHandler');

/**
 * @param {object} [options]
 * @param {string} [options.dbFile]      Ruta de la BD (':memory:' en pruebas).
 * @param {object} [options.rateLimit]   Sobrescribe los límites de tasa.
 * @returns {{ app: import('express').Express, db: import('better-sqlite3').Database }}
 */
function createApp(options = {}) {
  const db = openDatabase(options.dbFile || config.database.file);
  const eventRepository = createEventRepository(db);
  const campaignRepository = createCampaignRepository(db);
  const repos = { eventRepository, campaignRepository };

  const eventsController = createEventsController(createEventService(repos));
  const statsController = createStatsController(createStatsService(repos));
  const healthController = createHealthController(db);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false); // Nunca confiar en X-Forwarded-For.
  app.set('json spaces', 0);

  // 1. Solo equipo local + cabecera Host válida, para TODO (páginas, API y dashboard).
  app.use(localhostOnly());
  // 2. Cabeceras de seguridad.
  app.use(securityHeaders());

  // 3. API REST.
  app.use(
    '/api',
    createApiRouter({
      eventsController,
      statsController,
      healthController,
      rateLimit: { ...config.rateLimit, ...(options.rateLimit || {}) },
    })
  );

  // 4. Chart.js servido desde node_modules (sin CDN ni conexiones externas).
  app.get('/vendor/chart.umd.min.js', (req, res, next) => {
    res.type('application/javascript');
    res.sendFile(config.chartJsFile, { maxAge: '1d' }, (err) => {
      if (err) next(err);
    });
  });

  // 5. Archivos estáticos del frontend.
  app.use(
    express.static(config.frontendDir, {
      dotfiles: 'deny',
      index: 'index.html',
      extensions: ['html'],
      maxAge: 0,
    })
  );

  // 6. 404 para páginas inexistentes.
  app.use((req, res) => {
    res.status(404).type('text/plain; charset=utf-8').send('404 – Página no encontrada');
  });

  app.use(errorHandler);

  return { app, db };
}

module.exports = { createApp };
