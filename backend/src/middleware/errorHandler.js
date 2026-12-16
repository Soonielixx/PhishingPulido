/**
 * Manejo centralizado de errores y rutas inexistentes de la API.
 * Nunca se devuelve el cuerpo recibido ni trazas internas al cliente.
 */
'use strict';

/** 404 en JSON para cualquier ruta /api no definida. */
function apiNotFound(req, res) {
  res.status(404).json({ error: 'Recurso no encontrado.' });
}

/** Middleware de error final (firma de 4 argumentos obligatoria en Express). */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Errores de body-parser / express.json
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON mal formado.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Cuerpo de la petición demasiado grande.' });
  }
  if (err.type === 'charset.unsupported' || err.type === 'encoding.unsupported') {
    return res.status(415).json({ error: 'Codificación no soportada.' });
  }

  // Errores de validación propios
  if (err.name === 'ValidationError') {
    return res.status(err.status || 400).json({ error: err.message });
  }

  // Cualquier otro error: se registra en consola (sin datos de la petición) y 500 genérico.
  console.error(`[error] ${err.name}: ${err.message}`);
  return res.status(500).json({ error: 'Error interno del servidor.' });
}

module.exports = { apiNotFound, errorHandler };
