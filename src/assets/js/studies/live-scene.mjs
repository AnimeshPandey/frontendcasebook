import { run, apply, message, inPage, unseen, answered, minutesBehind, stamp, ROWS } from './live-sim.mjs';

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const WRONG = { mine: 'her question is lost', place: 'thrown to the bottom', freeze: 'the page stutters', stale: 'shown old messages' };

const row = (s, i) => {
  const { who, text, kind } = message(s, i);
  const li = el('li', `live__row live__row--${kind}`);
  li.append(el('span', 'live__time', stamp(i)), el('strong', '', kind === 'teacher' ? `${who}, teacher` : who), ` ${text}`);
  return li;
};

const mode = (s) => {
  if (s.behind !== null) return `Playing ${minutesBehind(s)} minutes behind`;
  if (s.skipped) return `${s.skipped.toLocaleString('en')} went by while you were away`;
  if (s.held !== null) return 'Held where you were';
  return s.reading ? 'Scrolled up' : 'Following live';
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint(from = state.log.length - 1) {
    const rows = $('[data-rows]');
    rows.replaceChildren(...Array.from({ length: ROWS }, (_, n) => row(state, state.top + n)));
    rows.scrollTop = state.reading ? 0 : rows.scrollHeight;
    const pin = $('[data-pin]');
    pin.hidden = !(state.mine && state.q !== null);
    const said = (who, i) => {
      const line = el('span', '');
      line.append(el('strong', '', who), ` ${message(state, i).text}`);
      return line;
    };
    pin.replaceChildren(...pin.hidden ? [] : [said('Your question', state.q), ...answered(state) ? [said('Theo', state.a)] : []]);
    $('[data-mode]').textContent = mode(state);
    const latest = $('[data-act="latest"]');
    latest.hidden = !(state.reading || state.behind !== null);
    latest.textContent = unseen(state) ? `↓ ${unseen(state).toLocaleString('en')} new` : '↓ Latest';
    $('[data-rows-count]').textContent = inPage(state).toLocaleString('en');
    $('[data-wrong]').textContent = state.wrong.map((w) => WRONG[w]).join(', ') || 'Nothing';
    $('[data-wrong]').closest('.holds').classList.toggle('is-dead', state.wrong.length > 0);
    const news = state.log.slice(Math.max(0, from)).map((e) => e.text).join('. ');
    const heard = $('[data-say]');
    // A repeated sentence is only read again if the text changes.
    heard.textContent = news && heard.textContent === news ? `${news}\u00a0` : news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const input of scene.querySelectorAll('[data-toggle]')) input.checked = state[input.dataset.toggle];
    $('[data-act="ask"]').disabled = state.q !== null;
    $('[data-act="read"]').disabled = state.reading;
  }

  const act = (action) => {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const before = state.log.length;
    state = apply(state, action);
    paint(before);
    if (action === 'restart') $('[data-say]').textContent = 'Started again';
    if (focused?.disabled || focused?.hidden) $('[data-act="flood"]').focus();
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
