/**
 * Genera eventos anónimos de ejemplo para practicar con el dashboard.
 * Uso: npm run db:seed            (300 visitas simuladas, campañas grupo-a y grupo-b)
 *      npm run db:seed -- 500     (número de visitas personalizado)
 *
 * Los datos son sintéticos: no representan a ninguna persona.
 */
'use strict';

const config = require('../src/config');
const { openDatabase } = require('../src/database/connection');
const { createEventRepository } = require('../src/database/eventRepository');
const { createCampaignRepository } = require('../src/database/campaignRepository');

const visits = Number.parseInt(process.argv[2] || '300', 10);
if (!Number.isInteger(visits) || visits < 1 || visits > 10_000) {
  console.error('Indica un número de visitas entre 1 y 10000.');
  process.exit(1);
}

const campaignNames = ['grupo-a', 'grupo-b'];
const DAY_MS = 86_400_000;

/** Fecha aleatoria en los últimos `days` días, en formato SQLite (UTC). */
function randomDate(days) {
  const date = new Date(Date.now() - Math.random() * days * DAY_MS);
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

/** Devuelve la fecha `seconds` segundos después de `base` (sin pasar de ahora). */
function after(base, seconds) {
  const date = new Date(`${base.replace(' ', 'T')}Z`);
  return new Date(Math.min(Date.now(), date.getTime() + seconds * 1000))
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ');
}

const db = openDatabase(config.database.file);
try {
  const campaignRepo = createCampaignRepository(db);
  const eventRepo = createEventRepository(db);

  // Resuelve (o crea) los ids de campaña una sola vez.
  const campaignId = Object.fromEntries(
    campaignNames.map((name) => [name, campaignRepo.getOrCreateId(name)])
  );

  const rows = [];
  for (let i = 0; i < visits; i += 1) {
    const name = campaignNames[i % campaignNames.length];
    const id = campaignId[name];
    const at = randomDate(config.stats.days);
    const push = (eventType, status, seconds) =>
      rows.push({ campaignId: id, eventType, status, createdAt: seconds ? after(at, seconds) : at });

    push('page_view', 'completed');
    if (Math.random() < 0.55) push('form_interaction', 'started', 5);
    if (Math.random() < 0.12) push('help_click', 'completed', 8);
    if (Math.random() < 0.1) push('link_click', 'completed', 9);

    const roll = Math.random();
    if (roll < 0.32) {
      push('login_attempt', 'completed', 15);
      push('education_view', 'completed', 17);
      if (Math.random() < 0.6) push('quiz_completed', 'completed', 240);
    } else if (roll < 0.47) {
      push('report_click', 'completed', 12);
      push('education_view', 'completed', 14);
      if (Math.random() < 0.7) push('quiz_completed', 'completed', 200);
    }
  }

  rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const inserted = eventRepo.insertManyAt(rows);
  console.log(`✔ ${inserted} eventos de ejemplo insertados en ${config.database.file}`);
} catch (err) {
  console.error(`✘ Error al insertar: ${err.message}`);
  process.exitCode = 1;
} finally {
  db.close();
}
