/**
 * Connectly – lógica de la pantalla de simulación (simulation.html).
 *
 * Eventos que registra (todos anónimos):
 *   page_view         al cargar la página (1 vez)
 *   form_interaction  al enfocar/pulsar un campo de demostración (1 vez por carga)
 *   login_attempt     al pulsar "Entrar" (1 vez por carga)
 *   help_click        al abrir la ayuda
 *   report_click      al reportar la página
 *   link_click        al pulsar enlaces de registro o pie de página
 *
 * IMPORTANTE: este archivo nunca accede a la propiedad `value` de ningún campo.
 */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const { track, withCampaign, toast } = window.Connectly;

  const dialogs = {
    help: document.getElementById('dialog-help'),
    reveal: document.getElementById('dialog-reveal'),
    report: document.getElementById('dialog-report'),
  };
  const hint = document.getElementById('field-hint');

  // Los enlaces a la página educativa conservan la campaña y el origen.
  document.getElementById('reveal-learn').href = withCampaign('/education.html', { from: 'attempt' });
  document.getElementById('report-learn').href = withCampaign('/education.html', { from: 'report' });
  document.getElementById('help-learn').href = withCampaign('/education.html', { from: 'help' });
  document.getElementById('link-security').href = withCampaign('/education.html');

  // 1. Visita
  track('page_view', { once: true });

  // 2. Campos de demostración: solo se detecta la interacción, nunca el contenido.
  for (const field of document.querySelectorAll('[data-demo-field]')) {
    const onInteract = () => {
      hint.hidden = false;
      // Solo cambia el aspecto del botón principal; no se lee ningún valor.
      document.body.classList.add('has-interacted');
      // "started": la interacción con el formulario comenzó pero no se completó el envío.
      track('form_interaction', { once: true, status: 'started' });
    };
    field.addEventListener('focus', onInteract);
    field.addEventListener('pointerdown', onInteract);
    // Bloqueo adicional: aunque un navegador ignorase "readonly", se impide escribir o pegar.
    field.addEventListener('beforeinput', (event) => event.preventDefault());
    field.addEventListener('paste', (event) => event.preventDefault());
    field.addEventListener('drop', (event) => event.preventDefault());
  }

  // 3. Intento de acceso → revelación educativa.
  document.getElementById('btn-login').addEventListener('click', () => {
    track('login_attempt', { once: true });
    openDialog(dialogs.reveal);
  });

  // 4. Ayuda
  document.getElementById('btn-help').addEventListener('click', () => {
    track('help_click');
    openDialog(dialogs.help);
  });

  // 5. Reporte de página
  document.getElementById('btn-report').addEventListener('click', () => {
    track('report_click', { once: true });
    openDialog(dialogs.report);
  });

  // 6. Enlace de registro (no existe registro real).
  document.getElementById('link-signup').addEventListener('click', (event) => {
    event.preventDefault();
    track('link_click');
    toast('El registro no está disponible: Connectly es una red social ficticia.');
  });

  // 7. Enlaces del pie de página.
  for (const link of document.querySelectorAll('[data-track-link]')) {
    link.addEventListener('click', (event) => {
      track('link_click');
      if (link.hasAttribute('data-fake-link')) {
        event.preventDefault();
        toast('Página no disponible en el laboratorio.');
      }
    });
  }

  // 8. Botones de cierre de diálogos.
  for (const button of document.querySelectorAll('[data-close]')) {
    button.addEventListener('click', () => button.closest('dialog').close());
  }

  // Cerrar al pulsar fuera del contenido del diálogo (ayuda y reporte).
  for (const dialog of [dialogs.help, dialogs.report]) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  }

  /** Abre un diálogo modal cerrando antes cualquier otro abierto. */
  function openDialog(dialog) {
    for (const other of Object.values(dialogs)) {
      if (other !== dialog && other.open) other.close();
    }
    if (!dialog.open) dialog.showModal();
  }
});
