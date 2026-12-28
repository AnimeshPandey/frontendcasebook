import { run, apply, path, children } from './chat-sim.mjs';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function arrow(label, symbol, target) {
    const b = el('button', 'msg__arrow', symbol);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    if (target) b.dataset.act = `version:${target.id}`;
    else b.disabled = true;
    return b;
  }

  function message(m) {
    const li = el('li', m.role === 'user' ? 'msg msg--mine' : 'msg');
    li.append(el('span', '', m.text));
    const all = children(state, m.parent).filter((k) => k.role === m.role);
    if (m.role === 'user' && all.length > 1) {
      const i = all.findIndex((k) => k.id === m.id);
      const pick = el('span', 'msg__versions');
      pick.append(arrow('Previous version', '‹', all[i - 1]), el('span', '', `${i + 1} of ${all.length}`), arrow('Next version', '›', all[i + 1]));
      li.append(pick);
    }
    return li;
  }

  function branch(parent, on) {
    return children(state, parent).map((m) => {
      const li = el('li', '');
      li.append(el('span', on.has(m.id) ? 'tree__node is-on' : 'tree__node', m.text));
      const below = branch(m.id, on);
      if (below.length) {
        const ul = el('ul', '');
        ul.append(...below);
        li.append(ul);
      }
      return li;
    });
  }

  function paint(last = '') {
    const shown = path(state);
    const chat = $('[data-chat]');
    chat.replaceChildren(...shown.map(message));
    const due = state.waiting.some((w) => !state.attach || shown.some((m) => m.id === w.to));
    if (due) chat.append(el('li', 'msg msg--waiting', 'Writing…'));
    if (!chat.children.length) chat.append(el('li', 'msg__empty', 'No messages yet'));
    // A switched message stays in view; anything new scrolls to the end.
    const turned = last.startsWith('version:') && chat.querySelector('.msg__versions')?.closest('li');
    chat.scrollTop = turned ? turned.offsetTop : chat.scrollHeight;
    const tree = $('[data-tree]');
    tree.replaceChildren(...branch(0, new Set(shown.map((m) => m.id))));
    if (!tree.children.length) tree.append(el('li', 'msg__empty', 'Nothing yet'));
    tree.scrollTop = tree.scrollHeight;
    $('[data-lane]').replaceChildren(...state.sent.map((t) => el('li', 'lane', t)));
    $('[data-act="ask:lisbon"]').disabled = state.waiting.length > 0 || shown.length > 0;
    $('[data-act="ask:food"]').disabled = state.waiting.length > 0 || !shown.length;
    $('[data-act="edit:kyoto"]').disabled = !shown.length || shown[0].text.includes('Kyoto');
    $('[data-act="reply"]').disabled = !state.waiting.length;
    $('[data-toggle="keep"]').checked = state.keep;
    $('[data-toggle="path"]').checked = state.pathOnly;
    $('[data-toggle="attach"]').checked = state.attach;
  }

  const act = (a) => { state = apply(state, a); paint(a); };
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
      paint(actions.at(-1));
    },
  };
}
