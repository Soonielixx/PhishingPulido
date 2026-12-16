/**
 * Pruebas de la capa de datos: conexión, esquema de 3 tablas, relaciones,
 * claves foráneas, índices y consultas preparadas.
 */
'use strict';

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const config = require('../src/config');
const { openDatabase } = require('../src/database/connection');
const { createEventRepository } = require('../src/database/eventRepository');
const { createCampaignRepository } = require('../src/database/campaignRepository');

describe('Conexión e inicialización de SQLite', () => {
  test('abre una base en memoria con esquema y datos de referencia', () => {
    const db = openDatabase(':memory:');
    assert.equal(db.prepare('SELECT 1 AS ok').get().ok, 1);
    assert.equal(db.pragma('foreign_keys', { simple: true }), 1);
    db.close();
  });

  test('crea la carpeta y el archivo .db si no existen', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'connectly-'));
    const file = path.join(dir, 'nested', 'lab.db');
    try {
      const db = openDatabase(file);
      assert.ok(fs.existsSync(file));
      assert.equal(db.pragma('journal_mode', { simple: true }), 'wal');
      db.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('la inicialización es idempotente (abrir dos veces no duplica catálogos)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'connectly-'));
    const file = path.join(dir, 'lab.db');
    try {
      openDatabase(file).close();
      const db = openDatabase(file);
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM event_types').get().n, Object.keys(config.events.types).length);
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM campaigns').get().n, 3);
      db.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('Esquema de 3 tablas', () => {
  let db;
  beforeEach(() => {
    db = openDatabase(':memory:');
  });
  afterEach(() => db.close());

  test('existen las tablas campaigns, event_types y events', () => {
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all()
      .map((r) => r.name);
    for (const t of ['campaigns', 'event_types', 'events']) assert.ok(tables.includes(t), `falta ${t}`);
  });

  test('NO existen tablas de usuarios, contraseñas o sesiones', () => {
    const tables = db
      .prepare("SELECT lower(name) AS name FROM sqlite_master WHERE type='table'")
      .all()
      .map((r) => r.name);
    for (const forbidden of ['users', 'user', 'passwords', 'credentials', 'sessions', 'accounts']) {
      assert.ok(!tables.includes(forbidden), `no debería existir la tabla ${forbidden}`);
    }
  });

  test('events tiene las columnas esperadas y ninguna de datos personales', () => {
    const columns = db.prepare('PRAGMA table_info(events)').all();
    assert.deepEqual(
      columns.map((c) => c.name),
      ['id', 'campaign_id', 'event_type', 'event_status', 'created_at']
    );
  });

  test('define las claves foráneas de events', () => {
    const fks = db.prepare('PRAGMA foreign_key_list(events)').all();
    const byTable = Object.fromEntries(fks.map((fk) => [fk.table, fk]));
    assert.ok(byTable.campaigns, 'falta FK a campaigns');
    assert.ok(byTable.event_types, 'falta FK a event_types');
    assert.equal(byTable.campaigns.on_delete, 'CASCADE');
  });

  test('crea los índices de consulta', () => {
    const indexes = db
      .prepare("SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'idx_%'")
      .all()
      .map((r) => r.name)
      .sort();
    assert.deepEqual(indexes, [
      'idx_events_campaign',
      'idx_events_created',
      'idx_events_status',
      'idx_events_type',
    ]);
  });

  test('event_status solo admite los valores permitidos (CHECK)', () => {
    const campaignId = createCampaignRepository(db).getOrCreateId('demo');
    const insert = db.prepare('INSERT INTO events (campaign_id, event_type, event_status) VALUES (?, ?, ?)');
    assert.throws(() => insert.run(campaignId, 'page_view', 'hackeado'), /CHECK/);
  });

  test('la tabla event_types coincide con la lista blanca de la configuración', () => {
    const names = db.prepare('SELECT name FROM event_types ORDER BY name').all().map((r) => r.name);
    assert.deepEqual(names, Object.keys(config.events.types).sort());
  });
});

describe('Claves foráneas', () => {
  let db;
  let campaignRepo;
  let eventRepo;
  beforeEach(() => {
    db = openDatabase(':memory:');
    campaignRepo = createCampaignRepository(db);
    eventRepo = createEventRepository(db);
  });
  afterEach(() => db.close());

  test('rechaza un evento con campaña inexistente', () => {
    assert.throws(() => eventRepo.insert(9999, 'page_view', 'completed'), /FOREIGN KEY/);
  });

  test('rechaza un evento con un tipo fuera del catálogo', () => {
    const id = campaignRepo.getOrCreateId('demo');
    assert.throws(() => eventRepo.insert(id, 'tipo_inventado', 'completed'), /FOREIGN KEY/);
  });

  test('al borrar una campaña se borran sus eventos en cascada', () => {
    const id = campaignRepo.getOrCreateId('temporal');
    eventRepo.insert(id, 'page_view', 'completed');
    assert.equal(eventRepo.count('temporal'), 1);
    db.prepare('DELETE FROM campaigns WHERE id = ?').run(id);
    assert.equal(eventRepo.count(null), 0);
  });
});

describe('Repositorio de campañas', () => {
  let db;
  let repo;
  beforeEach(() => {
    db = openDatabase(':memory:');
    repo = createCampaignRepository(db);
  });
  afterEach(() => db.close());

  test('getOrCreateId crea una campaña nueva y es idempotente', () => {
    const first = repo.getOrCreateId('turno-tarde');
    const second = repo.getOrCreateId('turno-tarde');
    assert.equal(first, second);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM campaigns WHERE campaign_name = ?').get('turno-tarde').n, 1);
  });

  test('getByName devuelve las campañas de la semilla', () => {
    assert.ok(repo.getByName('grupo-a'));
    assert.equal(repo.getByName('no-existe'), undefined);
  });
});

describe('Repositorio de eventos', () => {
  let db;
  let campaignRepo;
  let repo;
  let demoId;
  beforeEach(() => {
    db = openDatabase(':memory:');
    campaignRepo = createCampaignRepository(db);
    repo = createEventRepository(db);
    demoId = campaignRepo.getOrCreateId('demo');
  });
  afterEach(() => db.close());

  test('insert guarda el evento con fecha automática', () => {
    const id = repo.insert(demoId, 'page_view', 'completed');
    const row = db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    assert.equal(row.event_type, 'page_view');
    assert.equal(row.event_status, 'completed');
    assert.match(row.created_at, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  test('las consultas preparadas tratan la entrada como dato, no como SQL', () => {
    const evilId = campaignRepo.getOrCreateId("x'); DROP TABLE events; --".slice(0, 32));
    repo.insert(evilId, 'page_view', 'completed');
    assert.equal(repo.count(null), 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name='events'").get().n, 1);
  });

  test('countByType agrupa por tipo y filtra por campaña', () => {
    const a = campaignRepo.getOrCreateId('grupo-a');
    const b = campaignRepo.getOrCreateId('grupo-b');
    repo.insert(a, 'page_view', 'completed');
    repo.insert(a, 'page_view', 'completed');
    repo.insert(a, 'login_attempt', 'completed');
    repo.insert(b, 'page_view', 'completed');

    const all = Object.fromEntries(repo.countByType(null).map((r) => [r.event_type, r.count]));
    assert.deepEqual(all, { page_view: 3, login_attempt: 1 });
    assert.deepEqual(repo.countByType('grupo-b'), [{ event_type: 'page_view', count: 1 }]);
  });

  test('list pagina y count cuenta por campaña', () => {
    for (let i = 0; i < 5; i += 1) repo.insert(demoId, 'link_click', 'completed');
    const page = repo.list({ limit: 2, offset: 0, campaignName: 'demo' });
    assert.equal(page.length, 2);
    assert.ok(page[0].id > page[1].id);
    assert.equal(page[0].campaign_id, 'demo');
    assert.equal(repo.count('demo'), 5);
  });

  test('byCampaign resume visitas, intentos y reportes por campaña', () => {
    const a = campaignRepo.getOrCreateId('grupo-a');
    repo.insert(a, 'page_view', 'completed');
    repo.insert(a, 'login_attempt', 'completed');
    const rows = repo.byCampaign();
    const grupoA = rows.find((r) => r.campaign_id === 'grupo-a');
    assert.deepEqual(
      { v: grupoA.visits, a: grupoA.attempts, e: grupoA.events },
      { v: 1, a: 1, e: 2 }
    );
  });

  test('deleteAll vacía los eventos pero conserva los catálogos', () => {
    repo.insert(demoId, 'page_view', 'completed');
    assert.equal(repo.deleteAll(), 1);
    assert.equal(repo.count(null), 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM campaigns').get().n, 3);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM event_types').get().n, Object.keys(config.events.types).length);
  });
});
