/**
 * Controlador de GET /api/health.
 * Comprueba que el proceso responde y que SQLite está operativo.
 */
'use strict';

/**
 * @param {import('better-sqlite3').Database} db
 */
function createHealthController(db) {
  const ping = db.prepare('SELECT 1 AS ok');
  const startedAt = Date.now();

  return {
    check(req, res) {
      let database = 'ok';
      try {
        ping.get();
      } catch {
        database = 'error';
      }
      const healthy = database === 'ok';
      res.set('Cache-Control', 'no-store');
      res.status(healthy ? 200 : 503).json({
        status: healthy ? 'ok' : 'degraded',
        database,
        uptime_seconds: Math.round((Date.now() - startedAt) / 1000),
        timestamp: new Date().toISOString(),
      });
    },
  };
}

module.exports = { createHealthController };
