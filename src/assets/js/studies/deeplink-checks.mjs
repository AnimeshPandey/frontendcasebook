export const load = (code) => new Function(`${code}\nreturn createRouter;`)();

// A stand-in app that records what the router asks it to do.
function world(create, signedIn = true) {
  let saved = null;
  const w = { signedIn, shown: [], browser: [] };
  const router = create({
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
  });
  w.router = router;
  w.signIn = () => {
    w.signedIn = true;
    router.onSignedIn();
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
      return !!body((signedIn) => world(create, signedIn));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('A link to a gig opens that gig', (make) => {
    const w = make();
    w.router.onLink(gig(42));
    if (w.last() !== 'gig:42') return false;
    w.router.onLink(`${gig(7)}?utm_source=chat`);
    return w.last() === 'gig:7' && !w.browser.length;
  }),
  check('Signed out, it asks for sign-in and then opens the gig', (make) => {
    const w = make(false);
    w.router.onLink(gig(42));
    if (w.shown.join() !== 'signin') return false;
    w.signIn();
    return w.last() === 'gig:42';
  }),
  check('A waiting link is used once, and the newest one wins', (make) => {
    const w = make(false);
    w.router.onLink(gig(1));
    w.router.onLink(gig(2));
    w.signIn();
    if (w.last() !== 'gig:2') return false;
    w.signedIn = false;
    w.signIn();
    return w.last() === 'home';
  }),
  check('Our other pages go to the browser', (make) => {
    const w = make();
    w.router.onLink('https://gigs.example/help');
    w.router.onLink(`${gig(5)}/refund`);
    w.router.onLink('https://gigs.example/gig/next');
    return w.browser.length === 3 && w.browser[0] === 'https://gigs.example/help' && !w.shown.length;
  }),
  check('Links that only look like ours are ignored', (make) => {
    const w = make();
    for (const url of [
      'https://gigs.example.evil.test/gig/1',
      'https://evil.test/gigs.example/gig/1',
      'https://evil.test/?u=https://gigs.example/gig/1',
      'https://notgigs.example/gig/1',
      'not a link',
    ]) w.router.onLink(url);
    return !w.shown.length && !w.browser.length;
  }),
  check('After an install, the referrer says where to go', (make) => {
    const w = make(false);
    w.router.onFirstRun(referrer(gig(9)));
    if (w.shown.join() !== 'signin') return false;
    w.signIn();
    return w.last() === 'gig:9';
  }),
  check('An install with no link, or a strange one, starts as normal', (make) => {
    for (const given of ['', 'utm_source=google-play&utm_medium=organic', referrer('https://evil.test/gig/3'), 'link=%']) {
      const w = make(false);
      w.router.onFirstRun(given);
      if (w.shown.join() !== 'signin' || w.browser.length) return false;
      w.signIn();
      if (w.last() !== 'home') return false;
    }
    return true;
  }),
];
