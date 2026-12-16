/**
 * Repositorio de campañas: capa SQL del catálogo campaigns.
 * Sentencias preparadas una vez y reutilizadas (parámetros enlazados).
 */
'use strict';

/**
 * @param {import('better-sqlite3').Database} db
 */
function createCampaignRepository(db) {
  const stmt = {
    getByName: db.prepare('SELECT id, campaign_name, description, created_at FROM campaigns WHERE campaign_name = ?'),
    insert: db.prepare('INSERT INTO campaigns (campaign_name, description) VALUES (?, ?)'),
    all: db.prepare('SELECT id, campaign_name, description, created_at FROM campaigns ORDER BY campaign_name'),
  };

  const repository = {
    getByName(name) {
      return stmt.getByName.get(name);
    },

    /**
     * Devuelve el id de la campaña, creándola si no existe.
     * El laboratorio permite campañas nuevas sobre la marcha (p. ej. "turno-tarde").
     * @returns {number} id de la campaña.
     */
    getOrCreateId(name, description = 'Campaña creada automáticamente.') {
      const existing = stmt.getByName.get(name);
      if (existing) return existing.id;
      try {
        return Number(stmt.insert.run(name, description).lastInsertRowid);
      } catch (err) {
        // Carrera: otra inserción la creó entre el SELECT y el INSERT.
        const row = stmt.getByName.get(name);
        if (row) return row.id;
        throw err;
      }
    },

    all() {
      return stmt.all.all();
    },
  };

  return repository;
}

module.exports = { createCampaignRepository };
