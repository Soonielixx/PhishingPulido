/**
 * Connectly – portal del laboratorio (index.html).
 * Construye el enlace de la simulación con el identificador de campaña elegido.
 * (Este campo es de configuración del docente, no una credencial.)
 */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const { CAMPAIGN_PATTERN } = window.Connectly;
  const input = document.getElementById('campaign-input');
  const help = document.getElementById('campaign-help');
  const link = document.getElementById('start-simulation');
  const defaultHelp = help.textContent;

  function update() {
    const campaign = input.value.trim().toLowerCase();
    const valid = CAMPAIGN_PATTERN.test(campaign);

    help.textContent = valid ? defaultHelp : 'Identificador no válido: usa minúsculas, números y guiones.';
    help.classList.toggle('is-error', !valid);
    input.setAttribute('aria-invalid', String(!valid));

    link.href = `/simulation.html?campaign=${encodeURIComponent(valid ? campaign : 'demo')}`;
    link.toggleAttribute('aria-disabled', !valid);
  }

  input.addEventListener('input', update);
  link.addEventListener('click', (event) => {
    if (link.hasAttribute('aria-disabled')) {
      event.preventDefault();
      input.focus();
    }
  });
  update();
});
