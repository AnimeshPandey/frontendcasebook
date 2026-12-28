// env is the browser and the shop's server, in one so the checks can drive both.
// permission() is 'default', 'granted' or 'denied'; requestPermission() resolves to one.
// current() and subscribe() resolve to a subscription { endpoint }; current() may give null.
// save(sub) and remove(endpoint) change what the shop holds.
// optedOut() resolves true when they turned messages off inside the shop.
// push(endpoint, { ttl }) sends one message and resolves to { status }.
function createNotifier(env) {
  const register = async () => env.save((await env.current()) ?? (await env.subscribe()));
  return {
    async onVisit() {
      if (env.permission() === 'granted' && !(await env.optedOut())) await register();
    },
    async onTell() {
      let answer = env.permission();
      if (answer === 'default') answer = await env.requestPermission();
      if (answer !== 'granted') return answer === 'denied' ? 'blocked' : 'dismissed';
      await register();
      return 'subscribed';
    },
    async send(endpoint) {
      const { status } = await env.push(endpoint, { ttl: 86400 });
      if (status === 404 || status === 410) await env.remove(endpoint);
    },
  };
}
