/**
 * Rutas de la API REST.
 *
 *   GET  /api/health   Estado del servidor y de la base de datos.
 *   POST /api/events   Registra un evento anónimo de la lista blanca.
 *   GET  /api/events   Lista paginada y anónima de eventos (?campaign=&limit=&offset=).
 *   GET  /api/stats    Estadísticas agregadas (filtro opcional ?campaign=).
 */
'use strict';

const express = require('express');
const config = require('../config');
const { requireJson } = require('../middleware/requireJson');
const { sameOrigin } = require('../middleware/sameOrigin');
const { createLimiter } = require('../middleware/security');
const { apiNotFound } = require('../middleware/errorHandler');

/**
 * @param {object} deps
 * @param {ReturnType<import('../controllers/eventsController').createEventsController>} deps.eventsController
 * @param {ReturnType<import('../controllers/statsController').createStatsController>} deps.statsController
 * @param {ReturnType<import('../controllers/healthController').createHealthController>} deps.healthController
 * @param {{ windowMs: number, apiMax: number, eventsMax: number }} deps.rateLimit
 */
function createApiRouter({ eventsController, statsController, healthController, rateLimit }) {
  const router = express.Router();

  router.use(
    createLimiter({
      windowMs: rateLimit.windowMs,
      max: rateLimit.apiMax,
      message: 'Demasiadas peticiones. Espera un momento.',
    })
  );

  router.get('/health', healthController.check);
  router.get('/stats', statsController.summary);
  router.get('/events', eventsController.list);

  router.post(
    '/events',
    createLimiter({
      windowMs: rateLimit.windowMs,
      max: rateLimit.eventsMax,
      message: 'Demasiados eventos. Espera un momento.',
    }),
    sameOrigin,
    requireJson,
    express.json({ limit: config.events.maxBodyBytes, strict: true }),
    eventsController.create
  );

  router.use(apiNotFound);
  return router;
}

module.exports = { createApiRouter };
