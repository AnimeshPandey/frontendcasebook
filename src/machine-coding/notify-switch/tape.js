// The fake server. It applies a save on its own timer, so a page that stops listening changes nothing.
const server = (globalThis.__server = { on: false });
let count = 0;
const save = (ms, fails) => ({
  when(request) {
    if (request.method !== 'POST' || request.path !== '/notify') return false;
    if (!fails) setTimeout(() => { server.on = Boolean(request.body?.on); }, ms);
    count += 1;
    return true;
  },
  after: ms,
  times: 1,
  ...(fails ? { status: 503, body: 'Try again later' } : { body: { ok: true } }),
});

export default {
  net: [save(900), save(200), save(300, true), ...Array.from({ length: 20 }, () => save(200))],
};
