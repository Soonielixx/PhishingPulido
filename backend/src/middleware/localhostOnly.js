/**
 * Restricción de acceso al equipo local.
 *
 * Doble barrera (además de que el servidor solo escucha en 127.0.0.1):
 *  1. La conexión TCP debe venir de una dirección loopback.
 *  2. La cabecera Host debe ser 127.0.0.1, localhost o [::1]. Esto bloquea
 *     ataques de "DNS rebinding", en los que un dominio externo se resuelve
 *     a 127.0.0.1 para que una web remota hable con el laboratorio.
 */
'use strict';

const config = require('../config');

/** true si la dirección remota es loopback (IPv4 127.0.0.0/8, IPv6 ::1 o IPv4-mapeada). */
function isLoopbackAddress(address) {
  if (typeof address !== 'string') return false;
  return (
    address === '::1' ||
    address.startsWith('127.') ||
    address.startsWith('::ffff:127.')
  );
}

/** Extrae el nombre de host (sin puerto) de una cabecera Host. */
function hostnameFromHeader(hostHeader) {
  if (typeof hostHeader !== 'string' || hostHeader === '') return null;
  const value = hostHeader.trim().toLowerCase();
  if (value.startsWith('[')) {
    const end = value.indexOf(']');
    return end === -1 ? null : value.slice(0, end + 1);
  }
  return value.split(':')[0];
}

/**
 * Fábrica del middleware.
 * @param {{ allowedHostnames?: readonly string[] }} [options]
 */
function localhostOnly(options = {}) {
  const allowed = new Set(options.allowedHostnames || config.allowedHostnames);

  return function localhostOnlyMiddleware(req, res, next) {
    const remote = req.socket && req.socket.remoteAddress;
    if (!isLoopbackAddress(remote)) {
      return res.status(403).json({ error: 'Acceso permitido solo desde el equipo local.' });
    }

    const hostname = hostnameFromHeader(req.headers.host);
    if (!hostname || !allowed.has(hostname)) {
      return res.status(403).json({ error: 'Cabecera Host no permitida.' });
    }

    return next();
  };
}

module.exports = { localhostOnly, isLoopbackAddress, hostnameFromHeader };
