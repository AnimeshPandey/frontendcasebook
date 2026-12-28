import { run, apply, post, upcoming, skipped } from './feed-sim.mjs';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  const off = () => new Set(state.marked.map((id) => post(id).topic));

  function card(id, i) {
    const { title, topic } = post(id);
    const marked = state.marked.includes(id);
    const unwanted = !marked && state.marked.length > 0 && i > state.shown.indexOf(state.marked[0]) && off().has(topic);
    const li = el('li', `msg post${marked ? ' post--marked' : ''}${unwanted ? ' post--bad' : ''}`);
    li.append(el('span', 'post__topic', `#${id} ${topic}`), el('span', '', title));
    if (marked) li.append(el('span', 'post__note', 'Not interested'));
    if (unwanted) li.append(el('span', 'post__note', 'Shown after he said no'));
    return li;
  }

  function fill(list, ids, empty) {
    const rows = ids.map((id) => {
      const { title, topic } = post(id);
      const held = state.check && off().has(topic);
      return el('li', held ? 'tree__node is-held' : 'tree__node is-on', `#${id} ${topic}: ${title}`);
    });
    list.replaceChildren(...(rows.length ? rows : [el('li', 'msg__empty', empty)]));
  }

  function paint() {
    const feed = $('[data-feed]');
    feed.replaceChildren(...state.shown.map(card));
    feed.scrollTop = feed.scrollHeight;
    fill($('[data-queue]'), state.got.filter((id) => !state.shown.includes(id)), 'Nothing waiting');
    fill($('[data-flight]'), state.flight || [], 'Nothing');
    const missed = skipped(state);
    $('[data-skipped]').hidden = !missed.length;
    $('[data-skipped]').textContent = `Never fetched: ${missed.map((id) => `#${id} ${post(id).title}`).join(', ')}`;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.map((t) => el('li', 'lane', t)));
    lane.scrollTop = lane.scrollHeight;
    $('[data-act="next"]').disabled = !upcoming(state).length;
    $('[data-act="arrive"]').disabled = !state.flight;
    $('[data-act="hide"]').disabled = state.marked.includes(state.shown.at(-1));
    $('[data-act="undo"]').disabled = !state.marked.length;
    for (const name of ['clear', 'check', 'cursor']) $(`[data-toggle="${name}"]`).checked = state[name];
  }

  const act = (a) => { state = apply(state, a); paint(); };
  scene.addEventListener('change', (e) => {
    const t = e.target.dataset.toggle;
    if (t) act(`${t}:${e.target.checked ? 'on' : 'off'}`);
  });
  scene.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (a) act(a.dataset.act);
  });
  paint();

  return {
    show(actions) {
      state = run(actions);
      paint();
    },
  };
}
