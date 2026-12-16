/**
 * Controlador de GET /api/stats.
 * Filtro opcional: ?campaign=<id>. Solo devuelve datos agregados y anónimos.
 */
'use strict';

const { normalizeCampaign, ValidationError } = require('../services/eventService');

/**
 * @param {ReturnType<import('../services/statsService').createStatsService>} statsService
 */
function createStatsController(statsService) {
  return {
    summary(req, res, next) {
      try {
        const raw = req.query.campaign;
        let campaignId = null;

        if (raw !== undefined && raw !== '' && raw !== 'all') {
          campaignId = normalizeCampaign(raw);
          if (!campaignId) throw new ValidationError('Parámetro campaign inválido.');
        }

        res.set('Cache-Control', 'no-store');
        res.json(statsService.getSummary(campaignId));
      } catch (err) {
        next(err);
      }
    },
  };
}

module.exports = { createStatsController };
