/**
 * Exige Content-Type: application/json en las peticiones con cuerpo.
 * Esto también obliga a los navegadores a hacer una petición "preflight" CORS
 * para orígenes externos, que este servidor nunca aprueba.
 */
'use strict';

function requireJson(req, res, next) {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'Content-Type debe ser application/json.' });
  }
  return next();
}

module.exports = { requireJson };
