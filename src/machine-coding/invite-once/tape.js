// The fake server. It creates on its own timer, and remembers the keys it has accepted.
const server = (globalThis.__server = { created: [] });
const keys = new Set();
const invite = (ms, lost) => ({
  when(request) {
    if (request.method !== 'POST' || request.path !== '/invites') return false;
    setTimeout(() => {
      if (request.key && keys.has(request.key)) return;
      if (request.key) keys.add(request.key);
      server.created.push(request.body?.email);
    }, ms);
    return true;
  },
  after: ms,
  times: 1,
  ...(lost ? { status: 504, body: 'The reply was lost' } : { body: { ok: true } }),
});

export default {
  net: [invite(800, true), ...Array.from({ length: 20 }, () => invite(300))],
};
