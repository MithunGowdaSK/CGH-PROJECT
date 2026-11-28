import { formatTime, measure } from '../model/simulation.js';

const meta = [
  {
    key: 'speed',
    name: 'Solar wind speed',
    unit: 'km/s',
    icon: 'wind',
    precision: 0,
    color: '#efb66b',
    range: [403, 454],
  },
  {
    key: 'field',
    name: 'Magnetic field strength',
    unit: 'nT',
    icon: 'magnet',
    precision: 1,
    color: '#74c7f5',
    range: [4.6, 6.2],
  },
  {
    key: 'distance',
    name: 'Magnetopause distance',
    unit: 'R<sub>E</sub>',
    icon: 'distance',
    precision: 1,
    color: '#ac98ef',
    range: [9.85, 10.55],
  },
];
const byId = (id) => document.getElementById(id);

function createCards() {
  const grid = byId('metric-grid');
  return meta.map((m) => {
    const card = document.createElement('article');
    card.className = 'metric ' + m.key;
    card.innerHTML =
      '<div class="metric-label"><span class="metric-icon"><svg class="icon"><use href="#i-' +
      m.icon +
      '"/></svg></span><h3>' +
      m.name +
      '</h3></div>' +
      '<div class="metric-bottom"><span class="metric-value"></span><span class="metric-unit">' +
      m.unit +
      '</span></div>' +
      '<svg class="spark" preserveAspectRatio="none" viewBox="0 0 150 44" aria-hidden="true"><defs><linearGradient id="fill-' +
      m.key +
      '" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="' +
      m.color +
      '" stop-opacity=".16"/><stop offset="1" stop-color="' +
      m.color +
      '" stop-opacity="0"/></linearGradient></defs><path class="spark-baseline" d="M0 40H150"/><path class="area" fill="url(#fill-' +
      m.key +
      ')"/><path class="spark-trace"/><circle class="end" r="2.05" fill="' +
      m.color +
      '"/></svg>';
    grid.append(card);
    return {
      ...m,
      value: card.querySelector('.metric-value'),
      area: card.querySelector('.area'),
      line: card.querySelector('.spark-trace'),
      end: card.querySelector('.end'),
    };
  });
}

export function createDashboard(actions) {
  const cards = createCards();
  const play = byId('playback'),
    status = byId('run-status'),
    clock = byId('elapsed');
  const guide = byId('guide'),
    guideButton = byId('nav-guide'),
    simButton = byId('nav-simulation');
  const viewer = byId('viewer'),
    expand = byId('expand');
  const setIcon = (button, id) => button.querySelector('use').setAttribute('href', '#i-' + id);
  function reflectPlay(playing) {
    status.classList.toggle('paused', !playing);
    status.querySelector('span').textContent = playing ? 'Simulation running' : 'Simulation paused';
    play.querySelector('span').textContent = playing ? 'Pause' : 'Play';
    setIcon(play, playing ? 'pause' : 'play');
    const label = playing ? 'Pause simulation' : 'Play simulation';
    play.setAttribute('aria-label', label);
    play.title = label + ' (Space)';
  }
  function toggleExpanded(force) {
    const state = force ?? !viewer.classList.contains('expanded');
    viewer.classList.toggle('expanded', state);
    document.body.classList.toggle('expanded-page', state);
    for (const region of document.querySelectorAll('.site-header,.heading-row,.telemetry'))
      region.inert = state;
    expand.setAttribute('aria-pressed', String(state));
    const name = state ? 'Exit expanded view' : 'Expand viewport';
    expand.setAttribute('aria-label', name);
    expand.title = name;
    setIcon(expand, state ? 'contract' : 'expand');
    if (!state) expand.focus({ preventScroll: true });
  }
  play.addEventListener('click', () => reflectPlay(actions.togglePlay()));
  byId('rate').addEventListener('change', (e) => actions.setRate(Number(e.target.value)));
  byId('mode').addEventListener('change', (e) => {
    actions.setMode(e.target.value);
    byId('legend-field').hidden = e.target.value === 'wind';
    byId('legend-wind').hidden = e.target.value === 'field';
  });
  byId('reset').addEventListener('click', actions.reset);
  expand.addEventListener('click', () => toggleExpanded());
  function guideActive(active) {
    guideButton.classList.toggle('is-active', active);
    simButton.classList.toggle('is-active', !active);
  }
  guideButton.addEventListener('click', () => {
    guide.showModal();
    guideActive(true);
  });
  simButton.addEventListener('click', () => {
    if (guide.open) guide.close();
    byId('simulator').scrollIntoView({ block: 'start' });
  });
  byId('close-guide').addEventListener('click', () => guide.close());
  guide.addEventListener('close', () => {
    guideActive(false);
    guideButton.focus({ preventScroll: true });
  });
  guide.addEventListener('click', (e) => {
    if (e.target !== guide) return;
    const r = guide.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      guide.close();
  });
  document.addEventListener('keydown', (e) => {
    if (guide.open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && viewer.classList.contains('expanded')) {
      toggleExpanded(false);
      return;
    }
    if (e.target.closest('input,select,textarea,button,a,summary') || e.repeat) return;
    if (e.code === 'Space') {
      e.preventDefault();
      reflectPlay(actions.togglePlay());
    }
    if (e.key.toLowerCase() === 'r') actions.reset();
  });
  let lastSecond = -1,
    lastBucket = -1;
  function render(time, force = false) {
    if (Math.floor(time) !== lastSecond || force) {
      clock.textContent = formatTime(time);
      lastSecond = Math.floor(time);
    }
    const bucket = Math.floor(time * 3);
    if (bucket === lastBucket && !force) return;
    lastBucket = bucket;
    const current = measure(time);
    const history = Array.from({ length: 52 }, (_, i) => measure(time - (51 - i) * 1.7));
    for (const card of cards) {
      card.value.textContent = current[card.key].toFixed(card.precision);
      let lastY = 0;
      const d = history
        .map((v, i) => {
          const norm = (v[card.key] - card.range[0]) / (card.range[1] - card.range[0]);
          lastY = 39 - 34 * Math.min(1, Math.max(0, norm));
          return (i === 0 ? 'M' : 'L') + (1 + (147 * i) / 51).toFixed(2) + ' ' + lastY.toFixed(2);
        })
        .join(' ');
      card.line.setAttribute('d', d);
      card.area.setAttribute('d', d + ' L148 43 H1 Z');
      card.end.setAttribute('cx', '148');
      card.end.setAttribute('cy', lastY.toFixed(2));
    }
  }
  render(0, true);
  return { render, reflectPlay };
}
