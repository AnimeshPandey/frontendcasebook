// The fake server. It notes when each request came, and the most that were ever waiting at once.
// A request the page has given up on is no longer waiting.
const server = (globalThis.__server = { requests: [], most: 0, asked: [], failedAt: null, done: 0 });
const waiting = () => server.requests.filter((r) => !r.aborted && !r.answered).length;
const reply = (ms, fails) => ({
  when(request) {
    if (request.method !== 'GET' || request.path !== '/jobs/7') return false;
    server.requests.push(request);
    server.most = Math.max(server.most, waiting());
    server.asked.push(performance.now());
    return true;
  },
  after: ms,
  times: 1,
  ...(fails
    ? { status: 503, body: (request) => { request.answered = true; server.failedAt = performance.now(); return 'Busy'; } }
    : { body: (request) => { request.answered = true; server.done = Math.min(server.done + 1, 5); return { done: server.done, total: 5 }; } }),
});

export default {
  net: [reply(200), reply(2500), reply(2500), reply(200, true), ...Array.from({ length: 40 }, () => reply(200))],
};
