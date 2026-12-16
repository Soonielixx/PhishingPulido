/**
 * Protección contra peticiones de escritura entre sitios (CSRF).
 *
 * Para métodos que modifican datos (POST, PUT, PATCH, DELETE):
 *  - Si el navegador envía Sec-Fetch-Site y no es "same-origin" → 403.
 *  - Si llega cabecera Origin, su host debe ser el mismo que la cabecera Host → 403 si no.
 * Las peticiones sin estas cabeceras (curl, pruebas) pasan: siguen limitadas
 * por localhostOnly, que exige conexión loopback.
 */
'use strict';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function sameOrigin(req, res, next) {
  if (!UNSAFE_METHODS.has(req.method)) return next();

  const fetchSite = req.headers['sec-fetch-site'];
  if (fetchSite && fetchSite !== 'same-origin') {
    return res.status(403).json({ error: 'Origen de la petición no permitido.' });
  }

  const origin = req.headers.origin;
  if (origin) {
    let originHost;
    try {
      originHost = new URL(origin).host.toLowerCase();
    } catch {
      return res.status(403).json({ error: 'Origen de la petición no permitido.' });
    }
    if (originHost !== String(req.headers.host || '').toLowerCase()) {
      return res.status(403).json({ error: 'Origen de la petición no permitido.' });
    }
  }

  return next();
}

module.exports = { sameOrigin };
