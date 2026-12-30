import { run, apply, can } from './price-sim.mjs';

const WRONG = { busy: 'redrawn far too often', stale: 'old price called live', joined: 'missing minutes drawn over', double: 'trades counted twice', heavy: 'memory only grows' };

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const row = (label, value) => {
  const li = el('li', 'wire__row');
  li.append(el('strong', '', label), el('span', '', value));
  return li;
};

const count = (n) => n.toLocaleString('en-US');

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function line(points) {
    const low = Math.min(...points);
    const high = Math.max(...points);
    const x = (i) => (6 + (i * 288) / (points.length - 1)).toFixed(1);
    const y = (p) => (114 - ((p - low) * 108) / (high - low || 1)).toFixed(1);
    $('[data-line]').setAttribute('points', points.map((p, i) => `${x(i)},${y(p)}`).join(' '));
    // A zero-length stroke stays round however the chart is stretched.
    $('[data-dot]').setAttribute('d', `M${x(points.length - 1)} ${y(points.at(-1))}h0`);
    $('[data-range]').textContent = `Low ${low}, high ${high}`;
  }

  function paint(from = state.log.length - 1) {
    $('[data-price]').textContent = state.price;
    $('[data-status]').textContent = state.status;
    $('[data-volume]').textContent = `${count(state.volume)} shares today`;
    line(state.points);
    $('[data-wire]').replaceChildren(row('Trades received', count(state.arrived)), row('Times drawn', count(state.drawn)), row('Trades kept', count(state.held)));
    $('[data-wrong]').textContent = state.wrong.map((w) => WRONG[w]).join(', ') || 'Nothing';
    $('[data-wrong]').closest('.holds').classList.toggle('is-dead', state.wrong.length > 0);
    const news = state.log.slice(Math.max(0, from)).map((e) => e.text).join('. ');
    const heard = $('[data-say]');
    // A repeated sentence is only read again if the text changes.
    heard.textContent = news && heard.textContent === news ? `${news}\u00a0` : news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const input of scene.querySelectorAll('[data-toggle]')) {
      input.checked = state[input.dataset.toggle];
      input.disabled = state.done.length > 0;
    }
    for (const [a, able] of Object.entries(can(state))) scene.querySelector(`[data-act="${a}"]`).disabled = !able;
  }

  const act = (action) => {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const before = state.log.length;
    state = apply(state, action);
    paint(before);
    if (action === 'restart') $('[data-say]').textContent = 'Started again';
    if (focused?.disabled) $('[data-act="restart"]').focus();
  };

  scene.addEventListener('change', (e) => {
    const t = e.target.dataset.toggle;
    if (t) act(`${t}:${e.target.checked ? 'on' : 'off'}`);
  });
  scene.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a) act(a);
  });
  paint();

  return {
    show(actions) {
      state = run(actions);
      paint();
    },
  };
}
