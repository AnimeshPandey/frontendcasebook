export const load = (code) => new Function(`${code}\nreturn createRouter;`)();

// A stand-in app that records what the router asks it to do.
function world(create, signedIn = true) {
  let saved = null;
  const w = { signedIn, shown: [], browser: [] };
  const env = {
    signedIn: () => w.signedIn,
    show: (screen, params) => w.shown.push(params?.id ? `${screen}:${params.id}` : screen),
    openInBrowser: (url) => w.browser.push(url),
    save: (url) => {
      saved = url;
    },
    saved: () => saved,
    clear: () => {
      saved = null;
    },
  };
  let router = create(env);
  w.link = (url) => router.onLink(url);
  w.firstRun = (given) => router.onFirstRun(given);
  w.restart = () => {
    router = create(env);
  };
  w.signIn = () => {
    w.signedIn = true;
    return router.onSignedIn();
  };
  w.last = () => w.shown.at(-1);
  return w;
}

const gig = (id) => `https://gigs.example/gig/${id}`;
const referrer = (url) => `utm_source=share&link=${encodeURIComponent(url)}`;

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!(await body((signedIn) => world(create, signedIn)));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('A link to a gig opens that gig', async (make) => {
    const w = make();
    await w.link(gig(42));
    if (w.last() !== 'gig:42') return false;
    await w.link(`${gig(7)}?utm_source=chat`);
    return w.last() === 'gig:7' && !w.browser.length;
  }),
  check('Signed out, it asks for sign-in and then opens the gig, even after a restart', async (make) => {
    const w = make(false);
    await w.link(gig(42));
    if (w.shown.join() !== 'signin') return false;
    w.restart();
    await w.signIn();
    return w.last() === 'gig:42';
  }),
  check('A waiting link is used once, and the newest one wins', async (make) => {
    const w = make(false);
    await w.link(gig(1));
    await w.link(gig(2));
    await w.signIn();
    if (w.last() !== 'gig:2') return false;
    w.signedIn = false;
    await w.signIn();
    return w.last() === 'home';
  }),
  check('Our other pages go to the browser', async (make) => {
    for (const signedIn of [true, false]) {
      const w = make(signedIn);
      await w.link('https://gigs.example/help');
      await w.link(`${gig(5)}/refund`);
      await w.link('https://gigs.example/gig/next');
      if (w.browser.length !== 3 || w.browser[0] !== 'https://gigs.example/help' || w.shown.length) return false;
    }
    return true;
  }),
  check('Links that only look like ours open no screen', async (make) => {
    const w = make();
    await w.link('http://gigs.example/gig/1');
    await w.link('gigs://gigs.example/gig/1');
    if (w.shown.length) return false;
    const before = w.browser.length;
    for (const url of [
      'https://gigs.example.evil.test/gig/1',
      'https://evil.gigs.example/gig/1',
      'https://evil.test/gigs.example/gig/1',
      'https://evil.test/?u=https://gigs.example/gig/1',
      'https://notgigs.example/gig/1',
      'not a link',
    ]) await w.link(url);
    return !w.shown.length && w.browser.length === before;
  }),
  check('After an install, the referrer says where to go', async (make) => {
    const w = make(false);
    await w.firstRun(referrer(gig(9)));
    if (w.shown.join() !== 'signin') return false;
    await w.signIn();
    return w.last() === 'gig:9';
  }),
  check('A link she has just tapped beats a referrer that arrives late', async (make) => {
    const out = make(false);
    await out.link(gig(2));
    await out.firstRun(referrer(gig(1)));
    await out.signIn();
    if (out.last() !== 'gig:2') return false;
    const w = make();
    await w.link(gig(2));
    await w.firstRun('utm_source=google-play&utm_medium=organic');
    await w.firstRun(referrer(gig(1)));
    return w.shown.join() === 'gig:2';
  }),
  check('An install with no link, or a strange one, starts as normal', async (make) => {
    for (const given of ['', 'utm_source=google-play&utm_medium=organic', referrer('https://evil.test/gig/3'), 'link=%']) {
      const w = make(false);
      await w.firstRun(given);
      if (w.shown.join() !== 'signin' || w.browser.length) return false;
      await w.signIn();
      if (w.last() !== 'home') return false;
      const known = make();
      await known.firstRun(given);
      if (known.shown.join() !== 'home') return false;
    }
    return true;
  }),
];
