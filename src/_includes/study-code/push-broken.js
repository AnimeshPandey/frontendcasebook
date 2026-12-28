// env is the browser and the shop's server, in one so the checks can drive both.
// permission() is 'default', 'granted' or 'denied'; requestPermission() resolves to one.
// current() and subscribe() resolve to a subscription { endpoint }; current() may give null.
// save(sub) and remove(endpoint) change what the shop holds.
// optedOut() resolves true when they turned messages off inside the shop.
// push(endpoint, { ttl }) sends one message and resolves to { status }.
function createNotifier(env) {
  return {
    async onVisit() {
      await env.requestPermission();
    },
    async onTell() {
      const answer = await env.requestPermission();
      if (answer !== 'granted') return 'dismissed';
      await env.save(await env.subscribe());
      return 'subscribed';
    },
    async send(endpoint) {
      await env.push(endpoint, { ttl: 0 });
    },
  };
}
