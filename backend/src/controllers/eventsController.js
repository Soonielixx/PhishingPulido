/**
 * Controlador de eventos: POST /api/events y GET /api/events.
 * Delega la validación y el acceso a datos en el servicio de eventos.
 */
'use strict';

const config = require('../config');
const { normalizeCampaign, ValidationError } = require('../services/eventService');

/** Convierte un parámetro de consulta en un entero acotado. */
function toBoundedInt(value, { min, max, fallback }) {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min) throw new ValidationError('Parámetro de paginación inválido.');
  return Math.min(n, max);
}

/**
 * @param {ReturnType<import('../services/eventService').createEventService>} eventService
 */
function createEventsController(eventService) {
  return {
    create(req, res, next) {
      try {
        const saved = eventService.record(req.body);
        res.status(201).json({ ok: true, event: saved });
      } catch (err) {
        next(err);
      }
    },

    list(req, res, next) {
      try {
        const limit = toBoundedInt(req.query.limit, {
          min: 1,
          max: config.stats.eventsPageMax,
          fallback: config.stats.eventsPageDefault,
        });
        const offset = toBoundedInt(req.query.offset, { min: 0, max: Number.MAX_SAFE_INTEGER, fallback: 0 });

        let campaignName = null;
        const raw = req.query.campaign;
        if (raw !== undefined && raw !== '' && raw !== 'all') {
          campaignName = normalizeCampaign(raw);
          if (!campaignName) throw new ValidationError('Parámetro campaign inválido.');
        }

        res.set('Cache-Control', 'no-store');
        res.json(eventService.list({ limit, offset, campaignName }));
      } catch (err) {
        next(err);
      }
    },
  };
}

module.exports = { createEventsController };
