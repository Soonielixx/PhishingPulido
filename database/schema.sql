-- ============================================================================
-- Connectly – Phishing Awareness Lab
-- Esquema de la base de datos (SQLite)
--
-- Modelo entidad-relación (3 tablas):
--
--   event_types 1 ──< events >── 1 campaigns
--
--   - Una campaña tiene muchos eventos.
--   - Un tipo de evento clasifica muchos eventos.
--   - events es la tabla de hechos; campaigns y event_types son catálogos.
--
-- Principio de privacidad: NO existe ninguna tabla ni columna para usuarios,
-- contraseñas, sesiones, cookies, direcciones IP ni datos personales.
-- Toda la información es sintética y anónima.
-- Este archivo es idempotente (CREATE TABLE IF NOT EXISTS).
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ----------------------------------------------------------------------------
-- Catálogo de campañas (grupos o sesiones del laboratorio).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS campaigns (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_name TEXT NOT NULL UNIQUE
                  CHECK (length(campaign_name) BETWEEN 1 AND 32),
  description   TEXT NOT NULL DEFAULT '',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- Catálogo de tipos de evento permitidos (lista blanca a nivel de datos).
-- La columna "name" es la clave natural referenciada por events.event_type.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_types (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL UNIQUE
                CHECK (length(name) BETWEEN 1 AND 32),
  description TEXT NOT NULL DEFAULT ''
);

-- ----------------------------------------------------------------------------
-- Tabla de hechos: cada fila es un evento sintético y anónimo.
--   campaign_id  → campaigns(id)       (ON DELETE CASCADE)
--   event_type   → event_types(name)   (ON DELETE RESTRICT)
--   event_status → si la interacción se inició o se completó.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id  INTEGER NOT NULL
                 REFERENCES campaigns(id) ON DELETE CASCADE,
  event_type   TEXT NOT NULL
                 REFERENCES event_types(name) ON DELETE RESTRICT,
  event_status TEXT NOT NULL DEFAULT 'completed'
                 CHECK (event_status IN ('started', 'completed', 'simulated')),
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- Índices para las consultas del dashboard y del endpoint de listado.
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_events_campaign ON events (campaign_id);
CREATE INDEX IF NOT EXISTS idx_events_type     ON events (event_type);
CREATE INDEX IF NOT EXISTS idx_events_status   ON events (event_status);
CREATE INDEX IF NOT EXISTS idx_events_created  ON events (created_at);
