// createRouter(env) decides what the app does with a link to gigs.example.
// env.signedIn() says whether somebody is signed in, env.show(screen, params)
// opens 'home', 'signin' or 'gig', env.openInBrowser(url) leaves the app, and
// env.save(url), env.saved() and env.clear() keep one link for later.
// onFirstRun gets the referrer your website put on the Play Store link, such
// as "link=https%3A%2F%2F...". Google Play can deliver it late.
function createRouter(env) {
  let linked = false;

  function ours(url) {
    try {
      const link = new URL(url);
      return link.protocol === 'https:' && link.hostname === 'gigs.example' ? link : null;
    } catch {
      return null;
    }
  }

  function go(url) {
    const gig = ours(url)?.pathname.match(/^\/gig\/(\d+)$/);
    if (!gig) return false;
    if (env.signedIn()) env.show('gig', { id: gig[1] });
    else {
      env.save(url);
      env.show('signin');
    }
    return true;
  }

  return {
    onLink(url) {
      if (ours(url)) linked = true;
      if (!go(url) && ours(url)) env.openInBrowser(url);
    },
    onSignedIn() {
      const url = env.saved();
      env.clear();
      if (!url || !go(url)) env.show('home');
    },
    onFirstRun(referrer) {
      if (linked) return;
      const url = new URLSearchParams(referrer).get('link');
      if (!url || !go(url)) env.show(env.signedIn() ? 'home' : 'signin');
    },
  };
}
