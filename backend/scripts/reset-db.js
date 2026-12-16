/**
 * Elimina todos los eventos registrados (útil entre sesiones de laboratorio).
 * Uso: npm run db:reset -- --yes
 */
'use strict';

const config = require('../src/config');
const { openDatabase } = require('../src/database/connection');
const { createEventRepository } = require('../src/database/eventRepository');

if (!process.argv.includes('--yes')) {
  console.log('Esto borrará TODOS los eventos de', config.database.file);
  console.log('Para confirmar ejecuta: npm run db:reset -- --yes');
  process.exit(0);
}

const db = openDatabase(config.database.file);
try {
  const removed = createEventRepository(db).deleteAll();
  db.exec('VACUUM');
  console.log(`✔ ${removed} eventos eliminados.`);
} catch (err) {
  console.error(`✘ Error al vaciar la base de datos: ${err.message}`);
  process.exitCode = 1;
} finally {
  db.close();
}
