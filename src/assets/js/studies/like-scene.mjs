import { run, apply, shown, busy, number } from './like-sim.mjs';

const WRONG = { stale: 'an old tap won', flip: 'a resend flipped it back', ghost: 'a change that never arrived', drift: 'a flip started from the wrong side', count: 'they are counted twice', unliked: 'a double tap unliked it' };
const STATE = { way: 'on the way', arrived: 'arrived', lost: 'lost', twice: 'arrived twice' };

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const row = (name, what, bad) => {
  const li = el('li', `wire__row${bad ? ' wire__row--bad' : ''}`);
  li.append(el('strong', '', name), el('span', '', what));
  return li;
};

const name = (r) => (r.want === 'flip' ? 'Flip it' : r.want ? 'Like' : 'Unlike');

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function requests() {
    const rows = state.reqs.slice(-6).map((r) => row(name(r), STATE[r.state], r.state === 'lost' || r.state === 'twice'));
    const last = state.reqs.at(-1);
    if (state.queue && busy(state) && last.liked !== state.liked) rows.push(row('Next', 'waits for the reply', false));
    if (!rows.length) rows.push(row('Nothing sent yet', '', false));
    $('[data-wire]').replaceChildren(...rows);
  }

  function paint(from = state.log.length - 1) {
    $('[data-heart]').setAttribute('aria-pressed', String(state.liked));
    $('[data-likes]').textContent = `${number(shown(state))} likes`;
    $('[data-note]').textContent = state.note;
    requests();
    $('[data-server]').textContent = state.server ? 'Yes' : 'No';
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
      input.disabled = busy(state);
    }
    $('[data-act="wait"]').disabled = !busy(state);
    $('[data-act="reload"]').disabled = busy(state);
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
