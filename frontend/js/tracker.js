/**
 * Connectly – módulo de registro de eventos (compartido por todas las páginas).
 *
 * Solo envía DOS datos al servidor local: el tipo de evento y la campaña.
 * Nunca lee ni envía valores de campos, cookies, ni datos del navegador.
 */
'use strict';

(function exposeTracker(global) {
  const CAMPAIGN_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;
  const DEFAULT_CAMPAIGN = 'demo';
  const sentOnce = new Set();

  /** Campaña indicada en la URL (?campaign=grupo-a) o "demo" si falta o no es válida. */
  function getCampaign() {
    const raw = new URLSearchParams(global.location.search).get('campaign');
    const value = raw ? raw.trim().toLowerCase() : '';
    return CAMPAIGN_PATTERN.test(value) ? value : DEFAULT_CAMPAIGN;
  }

  /**
   * Registra un evento en POST /api/events.
   * @param {string} eventType  Uno de los tipos de la lista blanca del servidor.
   * @param {{ once?: boolean, status?: 'started'|'completed'|'simulated' }} [options]
   *        once: enviar como máximo una vez por carga de página.
   *        status: estado de la interacción (por defecto lo decide el servidor: "completed").
   * @returns {Promise<boolean>} true si el servidor lo aceptó.
   */
  async function track(eventType, options = {}) {
    if (options.once) {
      if (sentOnce.has(eventType)) return false;
      sentOnce.add(eventType);
    }

    const payload = { event_type: eventType, campaign_id: getCampaign() };
    if (options.status) payload.event_status = options.status;

    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'omit',
        keepalive: true,
      });
      return response.ok;
    } catch {
      // En el laboratorio, un fallo de registro no debe romper la experiencia.
      return false;
    }
  }

  /** Añade la campaña actual a una URL relativa del sitio, más parámetros extra. */
  function withCampaign(path, extraParams = {}) {
    const url = new URL(path, global.location.origin);
    url.searchParams.set('campaign', getCampaign());
    for (const [key, value] of Object.entries(extraParams)) url.searchParams.set(key, value);
    return `${url.pathname}${url.search}`;
  }

  /** Muestra un aviso breve en la parte inferior de la pantalla. */
  function toast(message, duration = 3200) {
    let element = document.querySelector('.toast');
    if (!element) {
      element = document.createElement('div');
      element.className = 'toast';
      element.setAttribute('role', 'status');
      element.setAttribute('aria-live', 'polite');
      document.body.append(element);
    }
    element.textContent = message;
    element.classList.add('is-visible');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => element.classList.remove('is-visible'), duration);
  }

  global.Connectly = Object.freeze({ track, getCampaign, withCampaign, toast, CAMPAIGN_PATTERN });
})(window);
