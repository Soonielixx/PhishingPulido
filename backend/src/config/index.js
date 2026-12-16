/**
 * Configuración central de Connectly – Phishing Awareness Lab.
 *
 * Todo valor que pueda variar vive aquí para no repetirlo en el resto del código.
 * El HOST está fijado a 127.0.0.1 a propósito: NO se lee de variables de entorno
 * para que nadie pueda exponer el laboratorio a la red por accidente.
 *
 * Rutas (el backend vive en una subcarpeta del repositorio):
 *   backendDir = .../Connectly/backend
 *   repoRoot   = .../Connectly
 */
'use strict';

const path = require('node:path');

const BACKEND_DIR = path.resolve(__dirname, '..', '..');
const REPO_ROOT = path.resolve(BACKEND_DIR, '..');

/** Lee el puerto de la variable PORT y lo valida (1024–65535). */
function readPort() {
  const raw = process.env.PORT;
  if (raw === undefined || raw === '') return 3000;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error(`PORT inválido: "${raw}". Usa un entero entre 1024 y 65535.`);
  }
  return port;
}

/**
 * Lista blanca de tipos de evento. Es la fuente de verdad en la aplicación y
 * debe coincidir con la tabla event_types (database/seed.sql). La prueba
 * tests/database.test.js verifica que no se desincronicen.
 */
const EVENT_TYPES = Object.freeze({
  page_view: 'Visita a la simulación',
  form_interaction: 'Interacción con el formulario',
  login_attempt: 'Intento de acceso',
  link_click: 'Clic en enlace',
  help_click: 'Clic en ayuda',
  report_click: 'Reporte de página',
  education_view: 'Visita a la página educativa',
  quiz_completed: 'Cuestionario completado',
});

const config = Object.freeze({
  repoRoot: REPO_ROOT,
  backendDir: BACKEND_DIR,
  frontendDir: path.join(REPO_ROOT, 'frontend'),
  chartJsFile: path.join(BACKEND_DIR, 'node_modules', 'chart.js', 'dist', 'chart.umd.min.js'),

  server: Object.freeze({
    host: '127.0.0.1', // Fijo: solo loopback.
    port: readPort(),
  }),

  database: Object.freeze({
    file: process.env.CONNECTLY_DB || path.join(BACKEND_DIR, 'data', 'connectly.db'),
    schemaFile: path.join(REPO_ROOT, 'database', 'schema.sql'),
    seedFile: path.join(REPO_ROOT, 'database', 'seed.sql'),
  }),

  events: Object.freeze({
    types: EVENT_TYPES,
    statuses: Object.freeze(['started', 'completed', 'simulated']),
    defaultStatus: 'completed',
    allowedKeys: Object.freeze(['event_type', 'campaign_id', 'event_status']),
    defaultCampaign: 'demo',
    // Minúsculas, dígitos y guiones; empieza por letra o dígito; máx. 32 caracteres.
    campaignPattern: /^[a-z0-9][a-z0-9-]{0,31}$/,
    maxBodyBytes: '1kb',
  }),

  rateLimit: Object.freeze({
    windowMs: 60 * 1000,
    apiMax: 300, // Peticiones totales a /api por minuto.
    eventsMax: 120, // POST /api/events por minuto.
  }),

  stats: Object.freeze({
    recentLimit: 15,
    days: 14,
    eventsPageMax: 200, // Tope de GET /api/events.
    eventsPageDefault: 50,
  }),

  // Nombres de host aceptados en la cabecera Host (protección contra DNS rebinding).
  allowedHostnames: Object.freeze(['127.0.0.1', 'localhost', '[::1]']),
});

module.exports = config;
