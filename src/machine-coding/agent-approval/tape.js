// The fake server: a run with two steps that need a yes. The second is changed while you read it.
const server = (globalThis.__server = { done: [], events: [], steps: {} });
const say = (text) => server.events.push({ type: 'text', text });
const ask = (call, revision, action) => {
  server.steps[call] = { call, revision, action, open: true };
  server.events.push({ type: 'approval', call, revision, action });
};

say('Reading your inbox.');
ask('c1', 1, 'Send "March invoice" to pat@example.com');

function second() {
  ask('c2', 1, 'Delete 3 old newsletters');
  // A repeat of the request, as a reconnect would give.
  server.events.push({ type: 'approval', call: 'c2', revision: 1, action: 'Delete 3 old newsletters' });
  setTimeout(server.change, 4000);
}

// The assistant changes its mind about the second step, once. A test can make it happen early.
server.change = () => {
  const step = server.steps.c2;
  if (step?.open && step.revision === 1) ask('c2', 2, 'Delete 48 newsletters, including unread ones');
};

export default {
  net: [
    {
      when(request) {
        const after = Number(/^\/run\?after=(\d+)$/.exec(request.path)?.[1] ?? NaN);
        if (request.method !== 'GET' || Number.isNaN(after)) return false;
        this.after = 1000;
        this.body = () => ({ events: server.events.slice(after), last: server.events.length });
        return true;
      },
    },
    {
      when(request) {
        if (request.method !== 'POST' || request.path !== '/run/decision') return false;
        const { call, revision, approved } = request.body ?? {};
        const step = server.steps[call];
        const stale = !step || !step.open || step.revision !== revision;
        this.after = 300;
        this.status = stale ? 409 : 200;
        this.body = stale ? { call, revision: step?.revision, action: step?.action } : { ok: true };
        if (!stale) {
          step.open = false;
          if (approved) server.done.push(step.action);
          say(approved ? 'Done.' : 'Left it alone.');
          if (call === 'c1') second();
        }
        return true;
      },
    },
  ],
};
