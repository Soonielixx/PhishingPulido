/**
 * Verificador de entorno.
 * Comprueba la versión de Node, que cada dependencia cargue y que la base de
 * datos se inicialice con su esquema y datos de referencia.
 * Uso: npm run check
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REQUIRED_NODE_MAJOR = 22;
const deps = ['express', 'helmet', 'express-rate-limit', 'better-sqlite3', 'chart.js'];

let ok = true;

// 1. Versión de Node
const major = Number(process.versions.node.split('.')[0]);
if (major >= REQUIRED_NODE_MAJOR) {
  console.log(`✔ Node ${process.versions.node}`);
} else {
  console.error(`✘ Node ${process.versions.node} (se requiere >= ${REQUIRED_NODE_MAJOR})`);
  ok = false;
}

// 2. Cada dependencia está instalada (chart.js es de navegador: se comprueba su archivo).
for (const name of deps) {
  try {
    const pkgFile = path.join(__dirname, '..', 'node_modules', name, 'package.json');
    const { version } = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
    if (name !== 'chart.js') require(name);
    console.log(`✔ ${name} ${version}`);
  } catch (err) {
    console.error(`✘ ${name}: ${err.message}`);
    ok = false;
  }
}

const config = require('../src/config');

// 3. Archivo de Chart.js que sirve el backend
if (fs.existsSync(config.chartJsFile)) {
  console.log('✔ Chart.js disponible localmente');
} else {
  console.error(`✘ No se encuentra ${config.chartJsFile}`);
  ok = false;
}

// 4. La base de datos se inicializa (esquema + semilla) en memoria
try {
  const { openDatabase } = require('../src/database/connection');
  const db = openDatabase(':memory:');
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
    .all()
    .map((r) => r.name);
  const types = db.prepare('SELECT COUNT(*) AS n FROM event_types').get().n;
  const sqliteVersion = db.prepare('SELECT sqlite_version() AS v').get().v;
  db.close();

  const expected = ['campaigns', 'event_types', 'events'];
  const hasAll = expected.every((t) => tables.includes(t));
  if (hasAll && types === Object.keys(config.events.types).length) {
    console.log(`✔ SQLite ${sqliteVersion}: tablas [${expected.join(', ')}] y ${types} tipos de evento`);
  } else {
    console.error('✘ La inicialización de la base de datos no es correcta.');
    ok = false;
  }
} catch (err) {
  console.error(`✘ SQLite: ${err.message}`);
  ok = false;
}

console.log(ok ? '\nEntorno listo.' : '\nHay errores: revísalos antes de continuar.');
process.exit(ok ? 0 : 1);
