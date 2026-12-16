/**
 * Repositorio de eventos: capa SQL de la tabla de hechos events.
 *
 * Todas las sentencias son preparadas una sola vez y reutilizadas
 * (parámetros enlazados → sin inyección SQL). Las lecturas unen events con
 * campaigns para exponer el nombre de la campaña, nunca su id interno.
 */
'use strict';

function createEventRepository(db) {
  const stmt = {
    insert: db.prepare(
      'INSERT INTO events (campaign_id, event_type, event_status) VALUES (?, ?, ?)'
    ),
    insertAt: db.prepare(
      'INSERT INTO events (campaign_id, event_type, event_status, created_at) VALUES (?, ?, ?, ?)'
    ),

    countByTypeAll: db.prepare(
      'SELECT event_type, COUNT(*) AS count FROM events GROUP BY event_type'
    ),
    countByTypeCampaign: db.prepare(`
      SELECT e.event_type, COUNT(*) AS count
      FROM events e JOIN campaigns c ON c.id = e.campaign_id
      WHERE c.campaign_name = ?
      GROUP BY e.event_type`),

    dailyAll: db.prepare(`
      SELECT date(created_at) AS day, event_type, COUNT(*) AS count
      FROM events
      WHERE created_at >= date('now', ?)
      GROUP BY day, event_type`),
    dailyCampaign: db.prepare(`
      SELECT date(e.created_at) AS day, e.event_type, COUNT(*) AS count
      FROM events e JOIN campaigns c ON c.id = e.campaign_id
      WHERE e.created_at >= date('now', ?) AND c.campaign_name = ?
      GROUP BY day, e.event_type`),

    recentAll: db.prepare(`
      SELECT e.id, e.event_type, e.event_status, e.created_at, c.campaign_name AS campaign_id
      FROM events e JOIN campaigns c ON c.id = e.campaign_id
      ORDER BY e.id DESC LIMIT ?`),
    recentCampaign: db.prepare(`
      SELECT e.id, e.event_type, e.event_status, e.created_at, c.campaign_name AS campaign_id
      FROM events e JOIN campaigns c ON c.id = e.campaign_id
      WHERE c.campaign_name = ?
      ORDER BY e.id DESC LIMIT ?`),

    listAll: db.prepare(`
      SELECT e.id, e.event_type, e.event_status, e.created_at, c.campaign_name AS campaign_id
      FROM events e JOIN campaigns c ON c.id = e.campaign_id
      ORDER BY e.id DESC LIMIT ? OFFSET ?`),
    listCampaign: db.prepare(`
      SELECT e.id, e.event_type, e.event_status, e.created_at, c.campaign_name AS campaign_id
      FROM events e JOIN campaigns c ON c.id = e.campaign_id
      WHERE c.campaign_name = ?
      ORDER BY e.id DESC LIMIT ? OFFSET ?`),
    countAll: db.prepare('SELECT COUNT(*) AS count FROM events'),
    countCampaign: db.prepare(`
      SELECT COUNT(*) AS count
      FROM events e JOIN campaigns c ON c.id = e.campaign_id
      WHERE c.campaign_name = ?`),

    byCampaign: db.prepare(`
      SELECT c.campaign_name AS campaign_id,
             COUNT(*) AS events,
             SUM(CASE WHEN e.event_type = 'page_view'     THEN 1 ELSE 0 END) AS visits,
             SUM(CASE WHEN e.event_type = 'login_attempt' THEN 1 ELSE 0 END) AS attempts,
             SUM(CASE WHEN e.event_type = 'report_click'  THEN 1 ELSE 0 END) AS reports
      FROM events e JOIN campaigns c ON c.id = e.campaign_id
      GROUP BY c.campaign_name
      ORDER BY events DESC`),

    deleteAll: db.prepare('DELETE FROM events'),
  };

  return {
    /** Inserta un evento y devuelve su id. */
    insert(campaignId, eventType, status) {
      return Number(stmt.insert.run(campaignId, eventType, status).lastInsertRowid);
    },

    /** Inserta varios eventos con fecha explícita en una transacción (seed masivo). */
    insertManyAt: db.transaction((rows) => {
      for (const { campaignId, eventType, status, createdAt } of rows) {
        stmt.insertAt.run(campaignId, eventType, status, createdAt);
      }
      return rows.length;
    }),

    countByType(campaignName) {
      return campaignName ? stmt.countByTypeCampaign.all(campaignName) : stmt.countByTypeAll.all();
    },

    dailyCounts(days, campaignName) {
      const since = `-${days - 1} days`; // date('now','-N days') = inicio de ese día (UTC).
      return campaignName ? stmt.dailyCampaign.all(since, campaignName) : stmt.dailyAll.all(since);
    },

    recent(limit, campaignName) {
      return campaignName ? stmt.recentCampaign.all(campaignName, limit) : stmt.recentAll.all(limit);
    },

    /** Listado paginado para GET /api/events. */
    list({ limit, offset, campaignName }) {
      return campaignName
        ? stmt.listCampaign.all(campaignName, limit, offset)
        : stmt.listAll.all(limit, offset);
    },

    count(campaignName) {
      return campaignName ? stmt.countCampaign.get(campaignName).count : stmt.countAll.get().count;
    },

    byCampaign() {
      return stmt.byCampaign.all();
    },

    deleteAll() {
      return stmt.deleteAll.run().changes;
    },
  };
}

module.exports = { createEventRepository };
