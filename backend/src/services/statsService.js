/**
 * Cálculo de estadísticas agregadas para el dashboard.
 *
 * Métricas (documentadas también en el README y en docs/architecture.md):
 *  - visits            = page_view
 *  - formInteractions  = form_interaction
 *  - attempts          = login_attempt
 *  - clicks            = link_click + help_click + report_click
 *  - reports           = report_click
 *  - interactions      = todos los eventos de la simulación salvo page_view
 *  - attemptRate       = attempts / visits          (porcentaje de interacción)
 *  - reportRate        = reports / visits
 *  - interactionRate   = formInteractions / visits
 */
'use strict';

const config = require('../config');

const { types } = config.events;

const SIMULATION_INTERACTIONS = [
  'form_interaction',
  'login_attempt',
  'link_click',
  'help_click',
  'report_click',
];

/** Porcentaje con un decimal, acotado a [0, 100]. Devuelve 0 si no hay base. */
function percent(part, whole) {
  if (!whole) return 0;
  return Math.min(100, Math.round((part / whole) * 1000) / 10);
}

/** Lista de fechas YYYY-MM-DD (UTC) de los últimos `days` días, de más antigua a hoy. */
function lastDays(days, now = new Date()) {
  const result = [];
  const base = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  for (let i = days - 1; i >= 0; i -= 1) {
    result.push(new Date(base - i * 86_400_000).toISOString().slice(0, 10));
  }
  return result;
}

/**
 * @param {object} deps
 * @param {ReturnType<import('../database/eventRepository').createEventRepository>} deps.eventRepository
 * @param {ReturnType<import('../database/campaignRepository').createCampaignRepository>} deps.campaignRepository
 */
function createStatsService({ eventRepository, campaignRepository }) {
  return {
    /** Resumen completo. `campaignName` = null → todas las campañas. */
    getSummary(campaignName = null) {
      const counts = Object.fromEntries(Object.keys(types).map((type) => [type, 0]));
      for (const row of eventRepository.countByType(campaignName)) {
        if (Object.hasOwn(counts, row.event_type)) counts[row.event_type] = row.count;
      }

      const visits = counts.page_view;
      const attempts = counts.login_attempt;
      const reports = counts.report_click;
      const formInteractions = counts.form_interaction;
      const clicks = counts.link_click + counts.help_click + counts.report_click;
      const interactions = SIMULATION_INTERACTIONS.reduce((sum, type) => sum + counts[type], 0);
      const totalEvents = Object.values(counts).reduce((sum, n) => sum + n, 0);

      // Serie diaria (visitas, intentos y reportes).
      const days = lastDays(config.stats.days);
      const daily = Object.fromEntries(
        days.map((day) => [day, { date: day, visits: 0, attempts: 0, reports: 0 }])
      );
      const seriesKey = { page_view: 'visits', login_attempt: 'attempts', report_click: 'reports' };
      for (const row of eventRepository.dailyCounts(config.stats.days, campaignName)) {
        const key = seriesKey[row.event_type];
        if (key && daily[row.day]) daily[row.day][key] = row.count;
      }

      const recent = eventRepository.recent(config.stats.recentLimit, campaignName).map((row) => ({
        id: row.id,
        event_type: row.event_type,
        label: types[row.event_type] || row.event_type,
        event_status: row.event_status,
        campaign_id: row.campaign_id,
        created_at: row.created_at,
      }));

      // Estadísticas por campaña, con su propio porcentaje de interacción.
      const byCampaign = eventRepository.byCampaign().map((row) => ({
        campaign_id: row.campaign_id,
        events: row.events,
        visits: row.visits,
        attempts: row.attempts,
        reports: row.reports,
        attempt_rate: percent(row.attempts, row.visits),
      }));

      return {
        campaign: campaignName || 'all',
        generated_at: new Date().toISOString(),
        totals: {
          events: totalEvents,
          visits,
          interactions,
          clicks,
          attempts,
          reports,
          form_interactions: formInteractions,
          education_views: counts.education_view,
          quizzes_completed: counts.quiz_completed,
        },
        rates: {
          attempt_rate: percent(attempts, visits),
          report_rate: percent(reports, visits),
          interaction_rate: percent(formInteractions, visits),
        },
        by_type: Object.entries(counts).map(([type, count]) => ({
          event_type: type,
          label: types[type],
          count,
        })),
        by_day: Object.values(daily),
        by_campaign: byCampaign,
        recent,
        campaigns: campaignRepository
          .all()
          .map((c) => ({ campaign_id: c.campaign_name, description: c.description })),
      };
    },
  };
}

module.exports = { createStatsService, percent, lastDays };
