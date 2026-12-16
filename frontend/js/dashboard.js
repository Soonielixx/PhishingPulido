/**
 * Connectly – Dashboard administrativo (dashboard.html).
 *
 * Consulta GET /api/stats, pinta indicadores, tablas y gráficas (Chart.js local)
 * y se actualiza cada 10 s. Todo el contenido dinámico se inserta con
 * textContent / createElement (nunca innerHTML) para evitar XSS.
 */
'use strict';

const REFRESH_MS = 10_000;

/** Color fijo por tipo de evento (mismo orden en todas las gráficas). */
const EVENT_COLORS = {
  page_view: '#4f46e5',
  form_interaction: '#8b5cf6',
  login_attempt: '#f59e0b',
  link_click: '#64748b',
  help_click: '#0ea5e9',
  report_click: '#10b981',
  education_view: '#0ea5a4',
  quiz_completed: '#ec4899',
};

const numberFormat = new Intl.NumberFormat('es-MX');
const timeFormat = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});
const dayFormat = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', timeZone: 'UTC' });

const state = {
  campaign: 'all',
  timer: null,
  charts: {},
  loading: false,
};

document.addEventListener('DOMContentLoaded', () => {
  const select = document.getElementById('campaign-select');
  const autoRefresh = document.getElementById('auto-refresh');

  if (typeof window.Chart !== 'function') {
    setStatus('No se pudo cargar Chart.js. Ejecuta "npm install" y reinicia el servidor.', true);
  } else {
    configureChartDefaults();
    createCharts();
  }

  select.addEventListener('change', () => {
    state.campaign = select.value;
    load();
  });

  document.getElementById('refresh-btn').addEventListener('click', load);

  autoRefresh.addEventListener('change', () => {
    if (autoRefresh.checked) startTimer();
    else stopTimer();
  });

  // Pausa la actualización automática si la pestaña no está visible.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopTimer();
    else if (autoRefresh.checked) {
      load();
      startTimer();
    }
  });

  load();
  startTimer();
});

function startTimer() {
  stopTimer();
  state.timer = setInterval(load, REFRESH_MS);
}

function stopTimer() {
  clearInterval(state.timer);
  state.timer = null;
}

/** Descarga las estadísticas y actualiza toda la vista. */
async function load() {
  if (state.loading) return;
  state.loading = true;

  try {
    const query = state.campaign === 'all' ? '' : `?campaign=${encodeURIComponent(state.campaign)}`;
    const response = await fetch(`/api/stats${query}`, { cache: 'no-store', credentials: 'omit' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const stats = await response.json();

    renderCampaigns(stats.campaigns);
    renderKpis(stats);
    renderTypeTable(stats.by_type, stats.totals.events);
    renderCampaignTable(stats.by_campaign);
    renderRecent(stats.recent);
    updateCharts(stats);

    const when = new Date(stats.generated_at).toLocaleTimeString('es-MX');
    setStatus(
      stats.totals.events === 0
        ? `Sin eventos todavía. Abre la simulación para empezar · Actualizado ${when}`
        : `${numberFormat.format(stats.totals.events)} eventos · Actualizado ${when}`
    );
  } catch (err) {
    setStatus(`No se pudieron obtener las estadísticas (${err.message}). ¿Está el servidor en marcha?`, true);
  } finally {
    state.loading = false;
  }
}

function setStatus(message, isError = false) {
  const status = document.getElementById('status');
  status.textContent = message;
  status.classList.toggle('is-error', isError);
}

/** Rellena el selector de campañas conservando la selección actual. */
function renderCampaigns(campaigns) {
  const select = document.getElementById('campaign-select');
  const wanted = ['all', ...campaigns.map((c) => c.campaign_id)];
  const current = [...select.options].map((o) => o.value);
  if (wanted.length === current.length && wanted.every((v, i) => v === current[i])) return;

  const selected = select.value;
  select.replaceChildren(new Option('Todas', 'all'));
  for (const { campaign_id: id, count } of campaigns) {
    select.append(new Option(`${id} (${numberFormat.format(count)})`, id));
  }
  // Si la campaña elegida aún existe, se mantiene.
  select.value = wanted.includes(selected) ? selected : 'all';
}

function renderKpis({ totals, rates }) {
  for (const element of document.querySelectorAll('[data-kpi]')) {
    setAnimatedText(element, numberFormat.format(totals[element.dataset.kpi] ?? 0));
  }
  for (const element of document.querySelectorAll('[data-rate]')) {
    setAnimatedText(element, `${rates[element.dataset.rate] ?? 0} %`);
  }
  for (const element of document.querySelectorAll('[data-meter]')) {
    element.style.width = `${rates[element.dataset.meter] ?? 0}%`;
  }
}

/** Cambia el texto y aplica una animación breve solo si el valor cambió. */
function setAnimatedText(element, text) {
  if (element.textContent === text) return;
  element.textContent = text;
  element.classList.remove('is-updated');
  void element.offsetWidth; // Reinicia la animación CSS.
  element.classList.add('is-updated');
}

function renderTypeTable(byType, total) {
  const body = document.getElementById('type-table');
  const rows = [...byType].sort((a, b) => b.count - a.count);

  body.replaceChildren(
    ...rows.map(({ event_type: type, label, count }) => {
      const dot = document.createElement('span');
      dot.className = 'event-dot';
      dot.style.background = EVENT_COLORS[type] || '#94a3b8';

      const share = total ? ((count / total) * 100).toFixed(1) : '0.0';
      return tableRow([[dot, label], numberFormat.format(count), `${share} %`], [null, 'num', 'num']);
    })
  );
}

/** Etiqueta legible para el estado del evento. */
const STATUS_LABEL = { started: 'Iniciado', completed: 'Completado', simulated: 'Simulado' };

function renderRecent(recent) {
  const body = document.getElementById('recent-table');
  if (recent.length === 0) {
    body.replaceChildren(emptyRow(4));
    return;
  }

  body.replaceChildren(
    ...recent.map((event) => {
      const dot = document.createElement('span');
      dot.className = 'event-dot';
      dot.style.background = EVENT_COLORS[event.event_type] || '#94a3b8';
      return tableRow([
        [dot, event.label],
        STATUS_LABEL[event.event_status] || event.event_status,
        event.campaign_id,
        formatSqliteDate(event.created_at),
      ]);
    })
  );
}

function renderCampaignTable(byCampaign) {
  const body = document.getElementById('campaign-table');
  if (!byCampaign || byCampaign.length === 0) {
    body.replaceChildren(emptyRow(6));
    return;
  }

  body.replaceChildren(
    ...byCampaign.map((c) =>
      tableRow(
        [
          c.campaign_id,
          numberFormat.format(c.events),
          numberFormat.format(c.visits),
          numberFormat.format(c.attempts),
          numberFormat.format(c.reports),
          `${c.attempt_rate} %`,
        ],
        [null, 'num', 'num', 'num', 'num', 'num']
      )
    )
  );
}

/** Fila "sin datos" que ocupa todas las columnas. */
function emptyRow(colSpan) {
  const cell = document.createElement('td');
  cell.colSpan = colSpan;
  cell.className = 'empty';
  cell.textContent = 'Todavía no hay actividad.';
  const row = document.createElement('tr');
  row.append(cell);
  return row;
}

/**
 * Crea una fila <tr>. Cada celda puede ser texto o un array [nodo, texto].
 * @param {Array<string | [Node, string]>} cells
 * @param {Array<string|null>} [classes]
 */
function tableRow(cells, classes = []) {
  const row = document.createElement('tr');
  cells.forEach((content, index) => {
    const cell = document.createElement('td');
    if (classes[index]) cell.className = classes[index];
    if (Array.isArray(content)) cell.append(content[0], document.createTextNode(content[1]));
    else cell.textContent = content;
    row.append(cell);
  });
  return row;
}

/** SQLite guarda "YYYY-MM-DD HH:MM:SS" en UTC; se muestra en hora local. */
function formatSqliteDate(value) {
  const date = new Date(`${String(value).replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? String(value) : timeFormat.format(date);
}

/* ------------------------------------------------------------------ */
/* Gráficas                                                            */
/* ------------------------------------------------------------------ */

function configureChartDefaults() {
  const { Chart } = window;
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.font.size = 12;
  Chart.defaults.color = '#6b7280';
  Chart.defaults.borderColor = '#eef0f3';
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.boxWidth = 8;
  Chart.defaults.maintainAspectRatio = false;
}

function createCharts() {
  const { Chart } = window;

  state.charts.distribution = new Chart(document.getElementById('chart-distribution'), {
    type: 'doughnut',
    data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderWidth: 2, borderColor: '#fff' }] },
    options: {
      cutout: '62%',
      plugins: { legend: { position: 'right' } },
    },
  });

  state.charts.funnel = new Chart(document.getElementById('chart-funnel'), {
    type: 'bar',
    data: {
      labels: ['Visitas', 'Tocaron el formulario', 'Pulsaron «Entrar»', 'Reportaron'],
      datasets: [
        {
          data: [0, 0, 0, 0],
          backgroundColor: ['#4f46e5', '#8b5cf6', '#f59e0b', '#10b981'],
          borderRadius: 8,
          maxBarThickness: 44,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      plugins: { legend: { display: false } },
      scales: {
        x: { beginAtZero: true, ticks: { precision: 0 } },
        y: { grid: { display: false } },
      },
    },
  });

  const line = (label, color) => ({
    label,
    data: [],
    borderColor: color,
    backgroundColor: `${color}22`,
    fill: true,
    tension: 0.35,
    pointRadius: 3,
    pointHoverRadius: 5,
  });

  state.charts.daily = new Chart(document.getElementById('chart-daily'), {
    type: 'line',
    data: {
      labels: [],
      datasets: [line('Visitas', '#4f46e5'), line('Intentos', '#f59e0b'), line('Reportes', '#10b981')],
    },
    options: {
      interaction: { mode: 'index', intersect: false },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 } },
        x: { grid: { display: false } },
      },
    },
  });
}

function updateCharts(stats) {
  const { distribution, funnel, daily } = state.charts;
  if (!distribution) return;

  // Distribución: solo tipos con datos (o todos a cero si no hay eventos).
  const withData = stats.by_type.filter((t) => t.count > 0);
  const source = withData.length ? withData : stats.by_type;
  distribution.data.labels = source.map((t) => t.label);
  distribution.data.datasets[0].data = source.map((t) => t.count);
  distribution.data.datasets[0].backgroundColor = source.map((t) => EVENT_COLORS[t.event_type] || '#94a3b8');
  distribution.update();

  const { visits, form_interactions: formInteractions, attempts, reports } = stats.totals;
  funnel.data.datasets[0].data = [visits, formInteractions, attempts, reports];
  funnel.update();

  daily.data.labels = stats.by_day.map((d) => dayFormat.format(new Date(`${d.date}T00:00:00Z`)));
  daily.data.datasets[0].data = stats.by_day.map((d) => d.visits);
  daily.data.datasets[1].data = stats.by_day.map((d) => d.attempts);
  daily.data.datasets[2].data = stats.by_day.map((d) => d.reports);
  daily.update();
}
