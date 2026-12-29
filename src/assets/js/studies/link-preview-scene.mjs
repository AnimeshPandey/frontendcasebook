import { run, apply, read, wrong, PHOTOS, PRICES } from './preview-sim.mjs';

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

function card(m) {
  const li = el('li', 'msg msg--mine preview__msg');
  if (m.photo) {
    const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    art.setAttribute('class', 'preview__pic');
    art.setAttribute('viewBox', '0 0 64 40');
    art.setAttribute('role', 'img');
    art.setAttribute('aria-label', `Photo of a ${m.photo}`);
    art.innerHTML = `<use href="#bake-${m.photo}"></use>`;
    li.append(art);
  }
  li.append(el('strong', '', m.title));
  li.append(el('span', 'preview__address', 'bela.example/order'));
  return li;
}

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    const chat = $('[data-chat]');
    chat.replaceChildren(...(state.sent.length ? state.sent.map(card) : [el('li', 'msg__empty', 'Nothing sent yet')]));
    chat.scrollTop = chat.scrollHeight;
    const page = read(state);
    $('[data-price]').textContent = PRICES[state.price];
    $('[data-photo]').textContent = PHOTOS[state.photo];
    $('[data-tags]').textContent = page.bare ? 'No, a script adds them' : 'Yes';
    $('[data-address]').textContent = page.image ?? 'None';
    $('[data-cache]').textContent = state.cache ? state.cache.title : 'Nothing';
    $('[data-price]').closest('.holds').classList.toggle('is-dead', wrong(state));
    const news = state.log.at(-1)?.text ?? '';
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const input of scene.querySelectorAll('[data-toggle]')) input.checked = state[input.dataset.toggle];
    $('[data-act="price"]').disabled = state.price === 1;
    $('[data-act="photo"]').disabled = state.photo === 1;
    $('[data-act="lock"]').disabled = state.locked;
  }

  const act = (action) => {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    state = apply(state, action);
    paint();
    if (focused?.disabled) $('[data-act="share"]').focus();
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
