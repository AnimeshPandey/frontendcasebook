import { run, apply, linkWorks } from './deeplink-sim.mjs';

const el = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const VIEWS = {
  chat: ['Messages', 'Chat with Sam', [['gig__bubble', 'Come to this with me?'], ['gig__bubble gig__bubble--link', 'gigs.example/gig/42']]],
  web: ['Browser', 'gigs.example', [['gig__title', 'Low Tide, live'], ['', 'Friday, 8 pm. Gig 42.']]],
  store: ['App store', 'Gigs', [['gig__title', 'Gigs'], ['', 'Tickets for small venues.']]],
  signin: ['Gigs', 'Sign in', [['gig__title', 'Sign in to carry on'], ['', 'Your tickets are with your account.']]],
  home: ['Gigs', 'Home', [['gig__title', 'This week'], ['gig__row', 'Comedy night'], ['gig__row', 'Jazz at the Loft'], ['gig__row', 'Open mic']]],
  gig: ['Gigs', 'Gig 42', [['gig__title', 'Low Tide, live'], ['', 'Friday, 8 pm.'], ['gig__row', '2 tickets left']]],
};

export function mount(scene) {
  const $ = (s) => scene.querySelector(s);
  let state = run([]);

  function paint() {
    const focused = scene.contains(document.activeElement) ? document.activeElement : null;
    const { screen, waiting, signedIn, installed, moved } = state;
    const [app, title, lines] = VIEWS[screen];
    $('[data-app]').textContent = app;
    $('[data-screen]').textContent = title;
    $('[data-body]').replaceChildren(...lines.map(([cls, text]) => el('p', cls, text)));
    for (const b of scene.querySelectorAll('[data-on]')) {
      const on = b.dataset.on;
      b.hidden = on === 'away' ? screen === 'chat' : on !== screen || (on === 'web' && installed);
    }
    $('[data-act="signout"]').disabled = screen !== 'chat' || !signedIn;
    $('[data-act="moved"]').disabled = screen !== 'chat' || moved;
    $('[data-act="remove"]').disabled = screen !== 'chat' || !installed;
    $('[data-waiting]').textContent = waiting ? 'Gig 42' : 'Nothing';
    $('[data-linked]').textContent = !installed ? 'No app' : linkWorks(state) ? 'Yes' : 'No';
    $('[data-waiting]').closest('.holds').classList.toggle('is-dead', screen === 'home' || (screen === 'web' && installed));
    const news = state.log.at(-1)?.text ?? '';
    if ($('[data-say]').textContent !== news) $('[data-say]').textContent = news;
    const lane = $('[data-lane]');
    lane.replaceChildren(...state.log.slice(-20).map((e) => el('li', `lane lane--${e.kind}`, e.text)));
    lane.scrollTop = lane.scrollHeight;
    for (const box of scene.querySelectorAll('[data-toggle]')) box.checked = state[box.dataset.toggle];
    // The pressed control may just have gone.
    if (focused?.closest('[hidden]') || focused?.disabled) scene.querySelector('.feed__act button:not([hidden])')?.focus();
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
