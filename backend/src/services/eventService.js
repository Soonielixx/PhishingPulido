/**
 * Lógica de negocio de eventos: validación y registro.
 *
 * La validación es estricta: el cuerpo debe ser un objeto plano con, como mucho,
 * las claves `event_type`, `campaign_id` y `event_status`. Cualquier otra
 * propiedad (por ejemplo "password" o "username") provoca el rechazo de la
 * petición completa: nada se guarda.
 *
 * El `campaign_id` que llega es un NOMBRE de campaña (texto). El servicio lo
 * resuelve a su id interno mediante el repositorio de campañas (creándola si no
 * existe), de modo que la tabla events mantiene la clave foránea.
 */
'use strict';

const config = require('../config');

const { types, statuses, defaultStatus, allowedKeys, defaultCampaign, campaignPattern } = config.events;

/** Error de validación con código HTTP asociado. */
class ValidationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'ValidationError';
    this.status = status;
  }
}

/** true si `value` es un objeto literal (no array, no null, no instancia de clase). */
function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Valida y normaliza un identificador de campaña. Devuelve null si no es válido. */
function normalizeCampaign(value) {
  if (typeof value !== 'string') return null;
  const campaign = value.trim().toLowerCase();
  return campaignPattern.test(campaign) ? campaign : null;
}

/**
 * Valida el cuerpo de POST /api/events.
 * @returns {{ eventType: string, campaignId: string, eventStatus: string }}
 * @throws {ValidationError}
 */
function validateEventPayload(body) {
  if (!isPlainObject(body)) {
    throw new ValidationError('El cuerpo debe ser un objeto JSON.');
  }

  const extra = Object.keys(body).filter((key) => !allowedKeys.includes(key));
  if (extra.length > 0) {
    // No se devuelven los nombres ni los valores recibidos: solo cuántos sobran.
    throw new ValidationError(
      `Se recibieron ${extra.length} propiedad(es) no permitida(s). Solo se aceptan: ${allowedKeys.join(', ')}.`
    );
  }

  const { event_type: eventType, campaign_id: rawCampaign, event_status: rawStatus } = body;

  if (typeof eventType !== 'string' || !Object.hasOwn(types, eventType)) {
    throw new ValidationError('event_type no permitido.');
  }

  let campaignId = defaultCampaign;
  if (rawCampaign !== undefined) {
    campaignId = normalizeCampaign(rawCampaign);
    if (!campaignId) {
      throw new ValidationError(
        'campaign_id inválido: usa minúsculas, dígitos y guiones (máx. 32 caracteres).'
      );
    }
  }

  let eventStatus = defaultStatus;
  if (rawStatus !== undefined) {
    if (typeof rawStatus !== 'string' || !statuses.includes(rawStatus)) {
      throw new ValidationError(`event_status inválido. Valores permitidos: ${statuses.join(', ')}.`);
    }
    eventStatus = rawStatus;
  }

  return { eventType, campaignId, eventStatus };
}

/**
 * Crea el servicio de eventos ligado a los repositorios.
 * @param {object} deps
 * @param {ReturnType<import('../database/eventRepository').createEventRepository>} deps.eventRepository
 * @param {ReturnType<import('../database/campaignRepository').createCampaignRepository>} deps.campaignRepository
 */
function createEventService({ eventRepository, campaignRepository }) {
  return {
    /** Valida y registra un evento. Devuelve el evento guardado (sin datos personales). */
    record(body) {
      const { eventType, campaignId, eventStatus } = validateEventPayload(body);
      const campaignRowId = campaignRepository.getOrCreateId(campaignId);
      const id = eventRepository.insert(campaignRowId, eventType, eventStatus);
      return { id, event_type: eventType, campaign_id: campaignId, event_status: eventStatus };
    },

    /**
     * Listado paginado y anónimo de eventos (para GET /api/events).
     * @param {{ limit: number, offset: number, campaignName: string|null }} query
     */
    list({ limit, offset, campaignName }) {
      const rows = eventRepository.list({ limit, offset, campaignName });
      const total = eventRepository.count(campaignName);
      return {
        campaign: campaignName || 'all',
        total,
        limit,
        offset,
        count: rows.length,
        events: rows.map((row) => ({
          id: row.id,
          event_type: row.event_type,
          label: types[row.event_type] || row.event_type,
          event_status: row.event_status,
          campaign_id: row.campaign_id,
          created_at: row.created_at,
        })),
      };
    },
  };
}

module.exports = {
  createEventService,
  validateEventPayload,
  normalizeCampaign,
  isPlainObject,
  ValidationError,
};
