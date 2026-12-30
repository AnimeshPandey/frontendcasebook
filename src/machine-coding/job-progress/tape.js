// The fake server. It keeps count of the requests still waiting, and when each one came.
const server = (globalThis.__server = { waiting: 0, most: 0, asked: [], failedAt: null, done: 0 });
const reply = (ms, fails) => ({
  when(request) {
    if (request.method !== 'GET' || request.path !== '/jobs/7') return false;
    server.waiting += 1;
    server.most = Math.max(server.most, server.waiting);
    server.asked.push(performance.now());
    return true;
  },
  after: ms,
  times: 1,
  ...(fails
    ? { status: 503, body: () => { server.waiting -= 1; server.failedAt = performance.now(); return 'Busy'; } }
    : { body: () => { server.waiting -= 1; server.done = Math.min(server.done + 1, 5); return { done: server.done, total: 5 }; } }),
});

export default {
  net: [reply(200), reply(2500), reply(2500), reply(200, true), ...Array.from({ length: 40 }, () => reply(200))],
};
