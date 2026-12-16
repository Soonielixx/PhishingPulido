/**
 * Connectly – página educativa (education.html).
 *
 *  - Registra education_view al cargar.
 *  - Personaliza el encabezado según el origen (?from=attempt | report | help).
 *  - Gestiona el cuestionario "¿Legítimo o sospechoso?" y registra quiz_completed.
 */
'use strict';

/** Textos del encabezado según cómo llegó el participante. */
const HERO_VARIANTS = {
  attempt: {
    className: 'edu-hero--attempt',
    badge: 'Simulación completada',
    title: 'Caíste en la simulación… y eso está bien: aquí se aprende',
    text: 'Pulsaste «Entrar» en una página de acceso a la que llegaste por un enlace. Ningún dato salió de tu equipo. Veamos qué señales había para que la próxima vez lo detectes.',
  },
  report: {
    className: 'edu-hero--report',
    badge: '¡Bien hecho!',
    title: 'Detectaste la página sospechosa',
    text: 'Reportar fue la decisión correcta. Repasa las señales y comparte lo aprendido con tus compañeros.',
  },
  help: {
    className: '',
    badge: 'Guía de seguridad',
    title: 'Pedir ayuda antes de escribir tus datos es un gran hábito',
    text: 'Estas son las comprobaciones que conviene hacer siempre ante una página de inicio de sesión.',
  },
};

/** Casos del cuestionario (todos ficticios; dominios .example reservados). */
const QUIZ = [
  {
    scenario: 'Un mensaje directo dice: «Tu cuenta será eliminada en 1 hora. Verifícala en connectly-security.example/login».',
    answer: 'phish',
    explanation: 'Urgencia extrema y un dominio distinto al oficial (connectly-security.example ≠ connectly.example).',
  },
  {
    scenario: 'Abres la app oficial desde tu teléfono y te pide activar la verificación en dos pasos en Ajustes.',
    answer: 'legit',
    explanation: 'Llegaste por tu propio camino (la app oficial) y la acción mejora tu seguridad sin pedir datos por mensaje.',
  },
  {
    scenario: 'Un correo de «Soporte» te pide responder con tu contraseña para «confirmar que eres el titular».',
    answer: 'phish',
    explanation: 'Ningún servicio legítimo te pedirá tu contraseña por correo o mensaje.',
  },
  {
    scenario: 'Escribes connectly.example en la barra del navegador y tu gestor de contraseñas ofrece autocompletar.',
    answer: 'legit',
    explanation: 'Escribiste tú la dirección y el gestor reconoce el dominio: dos buenas señales.',
  },
  {
    scenario: 'Un amigo te envía «¿Eres tú en este video? 😱» con un enlace acortado que pide iniciar sesión para verlo.',
    answer: 'phish',
    explanation: 'Curiosidad + enlace acortado + inicio de sesión. Es probable que la cuenta de tu amigo haya sido robada.',
  },
  {
    scenario: 'La página de acceso tiene candado HTTPS, pero la dirección es https://connectly.example.premios-gratis.xyz.',
    answer: 'phish',
    explanation: 'El candado solo indica cifrado. El dominio real es premios-gratis.xyz.',
  },
];

document.addEventListener('DOMContentLoaded', () => {
  const { track } = window.Connectly;

  track('education_view', { once: true });
  personalizeHero();
  initQuiz(track);
});

/** Ajusta el encabezado según el parámetro ?from= (usa textContent: sin riesgo de XSS). */
function personalizeHero() {
  const from = new URLSearchParams(window.location.search).get('from');
  const variant = Object.hasOwn(HERO_VARIANTS, from) ? HERO_VARIANTS[from] : null;
  if (!variant) return;

  const hero = document.getElementById('edu-hero');
  if (variant.className) hero.classList.add(variant.className);
  document.getElementById('hero-badge').textContent = variant.badge;
  document.getElementById('hero-title').textContent = variant.title;
  document.getElementById('hero-text').textContent = variant.text;
}

/** Lógica del cuestionario. */
function initQuiz(track) {
  const el = {
    card: document.getElementById('quiz-card'),
    scenario: document.getElementById('quiz-scenario'),
    counter: document.getElementById('quiz-counter'),
    bar: document.getElementById('quiz-bar'),
    feedback: document.getElementById('quiz-feedback'),
    next: document.getElementById('quiz-next'),
    result: document.getElementById('quiz-result'),
    score: document.getElementById('quiz-score'),
    message: document.getElementById('quiz-message'),
    restart: document.getElementById('quiz-restart'),
    options: [...document.querySelectorAll('[data-answer]')],
  };

  const state = { index: 0, correct: 0 };

  function render() {
    const item = QUIZ[state.index];
    el.scenario.textContent = item.scenario;
    el.counter.textContent = `Caso ${state.index + 1} de ${QUIZ.length}`;
    el.bar.style.width = `${(state.index / QUIZ.length) * 100}%`;
    el.feedback.hidden = true;
    el.next.hidden = true;
    for (const button of el.options) {
      button.disabled = false;
      button.classList.remove('is-correct', 'is-wrong');
    }
  }

  function answer(choice, button) {
    const item = QUIZ[state.index];
    const isCorrect = choice === item.answer;
    if (isCorrect) state.correct += 1;

    for (const option of el.options) {
      option.disabled = true;
      if (option.dataset.answer === item.answer) option.classList.add('is-correct');
    }
    if (!isCorrect) button.classList.add('is-wrong');

    el.feedback.textContent = `${isCorrect ? '✔ Correcto.' : '✘ No exactamente.'} ${item.explanation}`;
    el.feedback.hidden = false;
    el.next.textContent = state.index === QUIZ.length - 1 ? 'Ver resultado' : 'Siguiente';
    el.next.hidden = false;
    el.next.focus();
  }

  function finish() {
    el.card.hidden = true;
    el.result.hidden = false;
    el.bar.style.width = '100%';
    el.counter.textContent = 'Cuestionario completado';
    el.score.textContent = `${state.correct} / ${QUIZ.length}`;

    const ratio = state.correct / QUIZ.length;
    el.message.textContent =
      ratio === 1
        ? '¡Excelente! Reconoces muy bien las señales de phishing.'
        : ratio >= 0.6
          ? 'Buen trabajo. Repasa la sección de dominios para afinar aún más.'
          : 'Repasa las secciones anteriores y vuelve a intentarlo: la práctica marca la diferencia.';

    track('quiz_completed', { once: true });
  }

  for (const button of el.options) {
    button.addEventListener('click', () => answer(button.dataset.answer, button));
  }

  el.next.addEventListener('click', () => {
    state.index += 1;
    if (state.index >= QUIZ.length) finish();
    else render();
  });

  el.restart.addEventListener('click', () => {
    state.index = 0;
    state.correct = 0;
    el.result.hidden = true;
    el.card.hidden = false;
    render();
  });

  render();
}
