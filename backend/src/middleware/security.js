/**
 * Cabeceras de seguridad (Helmet) y limitadores de tasa.
 */
'use strict';

const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

/**
 * Helmet con una CSP estricta: solo recursos del propio origen.
 *  - Sin scripts ni estilos en línea (protección XSS).
 *  - form-action 'none': ningún formulario puede enviarse a ningún sitio.
 *  - connect-src 'self': el JS solo puede hablar con esta misma API.
 *  - Sin HSTS ni upgrade-insecure-requests: el laboratorio corre en HTTP local.
 */
function securityHeaders() {
  return helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
        scriptSrcAttr: ["'none'"],
      },
    },
    strictTransportSecurity: false,
    referrerPolicy: { policy: 'no-referrer' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
  });
}

/**
 * Limitador de tasa. Como todo el tráfico es local, se usa una única clave
 * fija ("lab"): así no se procesa ni se guarda ninguna dirección IP.
 */
function createLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: () => 'lab',
    message: { error: message },
  });
}

module.exports = { securityHeaders, createLimiter };
