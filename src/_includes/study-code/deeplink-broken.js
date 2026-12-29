// createRouter(env) decides what the app does with a link to gigs.example.
// env.signedIn() says whether somebody is signed in, env.show(screen, params)
// opens 'home', 'signin' or 'gig', env.openInBrowser(url) leaves the app, and
// env.save(url), env.saved() and env.clear() keep one link for later.
// onFirstRun gets the referrer your website put on the Play Store link, such
// as "link=https%3A%2F%2F...". Google Play can deliver it late.
function createRouter(env) {
  return {
    onLink(url) {
      env.show('home');
    },
    onSignedIn() {
      env.show('home');
    },
    onFirstRun(referrer) {
      env.show('signin');
    },
  };
}
