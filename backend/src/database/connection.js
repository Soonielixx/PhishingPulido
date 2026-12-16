/**
 * Conexión e inicialización de SQLite.
 *
 * openDatabase():
 *   1. crea la carpeta data/ si hace falta,
 *   2. abre el archivo (o ':memory:' en pruebas),
 *   3. aplica PRAGMAs recomendados (incluidas claves foráneas),
 *   4. ejecuta database/schema.sql  (DDL idempotente),
 *   5. ejecuta database/seed.sql    (datos de referencia idempotentes).
 *
 * Así la base de datos queda siempre lista: tablas, índices, los 8 tipos de
 * evento y las campañas base, sin pasos manuales.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const config = require('../config');

/** Lee un archivo .sql y lo ejecuta. */
function runSqlFile(db, file) {
  const sql = fs.readFileSync(file, 'utf8');
  db.exec(sql);
}

/**
 * Abre (o crea) la base de datos y garantiza esquema y datos de referencia.
 * @param {string} [file] Ruta del archivo .db o ':memory:'. Por defecto, config.
 * @returns {import('better-sqlite3').Database}
 */
function openDatabase(file = config.database.file) {
  if (file !== ':memory:') {
    fs.mkdirSync(path.dirname(file), { recursive: true });
  }

  let db;
  try {
    db = new Database(file);
  } catch (err) {
    throw new Error(`No se pudo abrir la base de datos "${file}": ${err.message}`, { cause: err });
  }

  // WAL mejora la concurrencia lectura/escritura; no aplica a ':memory:'.
  if (file !== ':memory:') db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 3000');

  runSqlFile(db, config.database.schemaFile);
  runSqlFile(db, config.database.seedFile);

  return db;
}

module.exports = { openDatabase, runSqlFile };
