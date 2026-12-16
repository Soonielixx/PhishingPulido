-- ============================================================================
-- Connectly – Phishing Awareness Lab
-- Datos de referencia (semilla base).
--
-- Contiene SOLO datos sintéticos y de catálogo:
--   - Los 8 tipos de evento permitidos.
--   - 3 campañas de ejemplo.
--
-- Es idempotente (INSERT OR IGNORE): puede ejecutarse en cada arranque sin
-- duplicar filas. Los eventos de demostración masivos NO están aquí; se generan
-- con `npm run db:seed` (scripts/seed-db.js).
-- ============================================================================

-- Tipos de evento (lista blanca) --------------------------------------------
INSERT OR IGNORE INTO event_types (name, description) VALUES
  ('page_view',        'Visita a la pantalla de simulación.'),
  ('form_interaction', 'El participante enfocó o pulsó un campo de demostración.'),
  ('login_attempt',    'El participante pulsó «Entrar» (intento de acceso simulado).'),
  ('link_click',       'Clic en un enlace de registro o del pie de página.'),
  ('help_click',       'Apertura de la sección de ayuda.'),
  ('report_click',     'El participante reportó la página como sospechosa.'),
  ('education_view',   'Visita a la página educativa posterior.'),
  ('quiz_completed',   'El participante completó el cuestionario educativo.');

-- Campañas de ejemplo (grupos del laboratorio) ------------------------------
INSERT OR IGNORE INTO campaigns (campaign_name, description) VALUES
  ('demo',    'Campaña de demostración por defecto.'),
  ('grupo-a', 'Grupo A del laboratorio académico.'),
  ('grupo-b', 'Grupo B del laboratorio académico.');
