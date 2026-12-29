import { run, apply, cut, wrong, clock, DURATION, SHEET } from './seek-sim.mjs';

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const svg = (tag, attrs) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  return node;
};

const DISHES = ['Rinse', 'Onions', 'Sauce', 'Serve'];
const dish = (t) => DISHES[Math.floor(Math.min(t, DURATION - 1) / (DURATION / DISHES.length))];
const count = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
const spoken = (t) => `${count(Math.floor(t / 60), 'minute')} ${count(t % 60, 'second')}`;
const DRAGS = { sauce: ['move:130', 'move:200', 'move:270'], back: ['move:270', 'move:150'], end: ['move:470'] };
// The sauce sheet is slow on purpose, so a late arrival can be seen.
const delay = (id) => (id === 'c' ? 300 : id === 's2' ? 1700 : 800);

function frame(node, name, label) {
  node.dataset.dish = name ?? '';
  if (!name) return node.replaceChildren();
  const art = svg('svg', { class: 'seek__pic', viewBox: '0 0 64 40', 'aria-hidden': 'true' });
  art.append(svg('use', { href: `#dish-${name}` }));
  return node.replaceChildren(art, el('span', '', label));
}

// One sheet is 12 tiles: 10 s apart when sharp, 40 s apart in the small one.
function sheet(node, pic) {
  const step = pic?.blurry ? 40 : 10;
  const first = pic && !pic.blurry ? Math.floor(pic.t / SHEET) * SHEET : 0;
  node.replaceChildren(...Array.from({ length: 12 }, (_, i) => {
    const t = first + i * step;
    const cell = el('span', 'seek__cell');
    if (!pic) return cell;
    frame(cell, dish(t), clock(t));
    cell.classList.toggle('is-used', t === pic.t);
    cell.classList.toggle('is-blurry', pic.blurry);
    return cell;
  }));
}

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  const range = $('[data-seek]');
  let state = run([]);
  const waiting = new Map();

  function paint() {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const { at, pic, screen, sheets } = state;
    const stale = !sheets && state.pending.some((p) => p.t === (at ?? state.playhead));
    frame($('[data-screen]'), dish(screen), `${dish(screen)}, ${clock(screen)}${stale ? ', loading…' : ''}`);
    range.value = at ?? state.playhead;
    range.setAttribute('aria-valuetext', spoken(Number(range.value)));
    const box = $('[data-preview]');
    box.hidden = at === null;
    box.style.setProperty('--at', (at ?? 0) / DURATION);
    box.classList.toggle('is-clamped', state.clamp);
    const thumb = $('[data-thumb]');
    thumb.hidden = !sheets;
    frame(thumb, pic && dish(pic.t), pic && clock(pic.t));
    thumb.classList.toggle('is-blurry', !!pic?.blurry);
    sheet($('[data-sheet]'), pic);
    let from = 'No sheet';
    if (pic) from = pic.blurry ? 'The small sheet' : `Sheet ${Math.floor(pic.t / SHEET) + 1} of 4`;
    $('[data-from]').textContent = from;
    $('[data-time]').textContent = clock(at ?? 0);
    $('[data-at]').textContent = at === null ? 'Not touching' : `${dish(at)}, ${clock(at)}`;
    let of = 'Nothing';
    if (at !== null) of = sheets ? (pic ? `${dish(pic.t)}, ${clock(pic.t)}${pic.blurry ? ', blurry' : ''}` : 'Nothing yet') : 'No small pictures';
    $('[data-of]').textContent = of;
    $('[data-video]').textContent = state.video;
    $('[data-sheets]').textContent = state.have.filter((id) => !id.startsWith('v')).length;
    $('[data-at]').closest('.holds').classList.toggle('is-dead', wrong(state) || cut(state));
    const news = state.log.at(-1)?.text ?? '';
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const input of scene.querySelectorAll('[data-toggle]')) input.checked = state[input.dataset.toggle];
    $('[data-release]').disabled = at === null;
    // The pressed control may just have gone.
    if (focused?.disabled) $('[data-act="sauce"]').focus();
  }

  function stop() {
    waiting.forEach(clearTimeout);
    waiting.clear();
  }

  function act(action) {
    if (action === 'restart' || /:(on|off)$/.test(action)) stop();
    state = apply(state, action);
    for (const { id } of state.pending) {
      if (waiting.has(id)) continue;
      waiting.set(id, setTimeout(() => {
        waiting.delete(id);
        act(`arrive:${id}`);
      }, delay(id)));
    }
    paint();
  }

  range.addEventListener('input', () => act(`move:${range.value}`));
  // No change event fires when the thumb ends where it began.
  range.addEventListener('pointerup', () => act('release'));
  range.addEventListener('pointercancel', () => act('close'));
  // Keys fire only change; after pointerup this does nothing.
  range.addEventListener('change', () => act('release:keep'));
  range.addEventListener('blur', () => act('close'));
  scene.addEventListener('change', (e) => {
    const t = e.target.dataset.toggle;
    if (t) act(`${t}:${e.target.checked ? 'on' : 'off'}`);
  });
  scene.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a) (DRAGS[a] ?? [a]).forEach(act);
  });
  paint();

  return {
    show(actions) {
      stop();
      state = run(actions);
      paint();
    },
  };
}
