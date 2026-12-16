/**
 * Pruebas de inicialización del servidor y de la lógica de servicios.
 */
'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { request } = require('./helpers');
const { start } = require('../src/server');
const config = require('../src/config');
const { validateEventPayload, isPlainObject, ValidationError } = require('../src/services/eventService');
const { percent, lastDays } = require('../src/services/statsService');

describe('Inicialización del servidor', () => {
  test('arranca, escucha SOLO en 127.0.0.1 y crea la tabla', async () => {
    const instance = await start({ port: 0, dbFile: ':memory:', quiet: true });
    try {
      const address = instance.server.address();
      assert.equal(address.address, '127.0.0.1');
      assert.equal(address.family, 'IPv4');

      const table = instance.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='events'").get();
      assert.equal(table.name, 'events');

      const res = await request({ port: address.port, path: '/api/health' });
      assert.equal(res.status, 200);
    } finally {
      await instance.close();
    }
    assert.equal(instance.db.open, false, 'la BD debe cerrarse al detener el servidor');
  });

  test('el host está fijado en la configuración y no se puede cambiar', () => {
    assert.equal(config.server.host, '127.0.0.1');
    assert.ok(Object.isFrozen(config) && Object.isFrozen(config.server));
  });

  test('informa claramente si el puerto está ocupado', async () => {
    const first = await start({ port: 0, dbFile: ':memory:', quiet: true });
    try {
      const { port } = first.server.address();
      await assert.rejects(start({ port, dbFile: ':memory:', quiet: true }), /ya está en uso/);
    } finally {
      await first.close();
    }
  });
});

describe('Validación de eventos (servicio)', () => {
  test('isPlainObject distingue objetos literales', () => {
    assert.ok(isPlainObject({}));
    assert.ok(isPlainObject(Object.create(null)));
    for (const value of [null, [], 'x', 1, new Date()]) assert.ok(!isPlainObject(value));
  });

  test('validateEventPayload devuelve datos normalizados', () => {
    assert.deepEqual(validateEventPayload({ event_type: 'page_view' }), {
      eventType: 'page_view',
      campaignId: 'demo',
      eventStatus: 'completed',
    });
  });

  test('validateEventPayload conserva un event_status válido', () => {
    assert.equal(validateEventPayload({ event_type: 'form_interaction', event_status: 'started' }).eventStatus, 'started');
  });

  test('validateEventPayload lanza ValidationError con propiedades extra', () => {
    assert.throws(() => validateEventPayload({ event_type: 'page_view', email: 'a@b.c' }), ValidationError);
  });

  test('no acepta propiedades heredadas de Object como tipo', () => {
    for (const type of ['toString', 'constructor', 'hasOwnProperty']) {
      assert.throws(() => validateEventPayload({ event_type: type }), ValidationError);
    }
  });
});

describe('Cálculos estadísticos', () => {
  test('percent redondea a un decimal y acota a 100', () => {
    assert.equal(percent(1, 3), 33.3);
    assert.equal(percent(5, 0), 0);
    assert.equal(percent(7, 5), 100);
  });

  test('lastDays genera días consecutivos terminando hoy', () => {
    const days = lastDays(3, new Date('2026-03-01T12:00:00Z'));
    assert.deepEqual(days, ['2026-02-27', '2026-02-28', '2026-03-01']);
  });
});
