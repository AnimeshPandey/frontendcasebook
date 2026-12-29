import { run, apply, view, cell, count, names } from './map-sim.mjs';

const WRONG = { queue: 'passed tiles load first', blank: 'the map went blank', names: 'names print over each other', again: 'seen tiles fetched again', stuck: 'nothing asked again when the signal returns' };
const MARK = { sharp: '', soft: '', blank: '…', failed: '✕' };
const WORD = { sharp: 'sharp', soft: 'stretched', blank: 'blank', failed: 'failed' };
const AT = { 'Car park': [6, 8], 'Ridge path': [48, 30], 'Old mill': [10, 62], 'Mill pond': [16, 66], 'Mill lane': [8, 70], 'Far cairn': [40, 44] };

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function screen() {
    const tally = count(state);
    return Object.keys(WORD).filter((k) => tally[k]).map((k) => `${tally[k]} ${WORD[k]}`).join(', ');
  }

  function draw() {
    const tiles = view(state).map((key) => el('span', `trail__tile trail__tile--${cell(state, key)}`, MARK[cell(state, key)]));
    const labels = names(state).map((name) => {
      const label = el('span', 'trail__name', name);
      label.style.left = `${AT[name][0]}%`;
      label.style.top = `${AT[name][1]}%`;
      return label;
    });
    $('[data-map]').replaceChildren(...tiles, ...labels);
    $('[data-map]').setAttribute('aria-label', `Map at zoom ${state.z}. Tiles: ${screen()}. Names: ${names(state).join(', ') || 'none'}`);
  }

  function requests() {
    const now = view(state);
    const off = state.queue.filter((k) => !now.includes(k)).length;
    const rows = [['Waiting for tiles', `${state.queue.length}${off ? `, ${off} off screen` : ''}`, off > 0]];
    if (state.failed.length) rows.push(['Failed', String(state.failed.length), true]);
    $('[data-wire]').replaceChildren(...rows.map(([name, what, bad]) => {
      const li = el('li', `wire__row${bad ? ' wire__row--bad' : ''}`);
      li.append(el('strong', '', name), el('span', '', what));
      return li;
    }));
  }

  function paint(from = state.log.length - 1) {
    draw();
    requests();
    $('[data-screen]').textContent = screen();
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
      input.disabled = state.queue.length > 0;
    }
    const off = { back: state.x === 0 || state.z !== 14, zoom: state.z !== 14, wait: !state.queue.length, tunnel: !state.online, signal: state.online };
    for (const [a, disabled] of Object.entries(off)) scene.querySelector(`[data-act="${a}"]`).disabled = disabled;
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
