import { run, apply, can, pictures, alts, FILMS } from './art-sim.mjs';

const WRONG = { shared: 'someone else\u2019s picks', blank: 'no pictures', shift: 'Play moved', swap: 'the pictures changed', alt: 'the words did not fit' };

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

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint(from = state.log.length - 1) {
    const shown = pictures(state);
    const words = alts(state);
    $('[data-row]').replaceChildren(...(state.open ? FILMS : []).map((film, i) => {
      const li = el('li', 'kestrel__film');
      const art = el('span', `kestrel__art${state.loaded ? ' kestrel__art--in' : ''}`);
      art.setAttribute('role', 'img');
      art.setAttribute('aria-label', words[i]);
      // Without a kept size the box has no height until its picture lands.
      art.hidden = !state.loaded && !state.size;
      if (state.loaded) art.textContent = shown[i];
      li.append(art, el('span', 'kestrel__name', film.name));
      return li;
    }));
    const list = !state.open ? 'not asked' : state.picks === 'ravi' ? 'Ravi\u2019s, from the shared cache' : state.picks === 'none' ? 'no picks' : state.picks === 'stock' ? 'stock pictures' : state.private ? 'made for Noor' : 'from the shared cache';
    $('[data-wire]').replaceChildren(row('List of picks', list), row('Picture files', state.loaded ? 'same file for everyone, cached' : 'not fetched'));
    $('[data-status]').textContent = !state.open ? 'Closed' : state.loaded ? 'Ready' : 'Opening';
    $('[data-wrong]').textContent = state.wrong.map((w) => WRONG[w]).join(', ') || 'Nothing';
    $('[data-wrong]').closest('.holds').classList.toggle('is-dead', state.wrong.length > 0);
    $('[data-saved]').textContent = state.newer && state.keep ? 'Saved for next time' : 'Nothing yet';
    const news = state.log.slice(Math.max(0, from)).map((e) => e.text).join('. ');
    const heard = $('[data-say]');
    // A repeated sentence is only read again if the text changes.
    heard.textContent = news && heard.textContent === news ? `${news}\u00a0` : news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const input of scene.querySelectorAll('[data-toggle]')) {
      input.checked = state[input.dataset.toggle];
      input.disabled = state.open;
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
