export const load = (code) => new Function(`${code}\nreturn createNotifier;`)();

// A stand-in for the browser and the server, which records what the code did.
function shop(create, { permission = 'default', answer = 'granted', sub = null, status = 201, optedOut = false } = {}) {
  const did = { asked: 0, saved: [], removed: [], pushed: [] };
  let now = permission;
  let mine = sub && { endpoint: sub };
  const app = create({
    permission: () => now,
    async requestPermission() {
      did.asked += 1;
      if (now === 'default') now = answer;
      return now;
    },
    async current() {
      return mine;
    },
    async optedOut() {
      return optedOut;
    },
    async subscribe() {
      // A real subscribe() can raise the prompt itself.
      if (now === 'default') {
        did.asked += 1;
        now = answer;
      }
      if (now !== 'granted') throw new Error('NotAllowedError');
      mine ||= { endpoint: 'sub-1' };
      return mine;
    },
    async save(s) {
      did.saved.push(s?.endpoint);
    },
    async remove(endpoint) {
      did.removed.push(endpoint);
    },
    async push(endpoint, options) {
      did.pushed.push({ endpoint, ...options });
      return { status };
    },
  });
  const replace = (endpoint) => {
    mine = { endpoint };
  };
  return { app, did, replace };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!(await body((options) => shop(create, options)));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Opening the shop does not ask for permission', async (open) => {
    const { app, did } = open();
    await app.onVisit();
    return did.asked === 0 && did.saved.length === 0;
  }),
  check('A tap asks, then saves the subscription', async (open) => {
    const { app, did } = open();
    const result = await app.onTell();
    return result === 'subscribed' && did.asked === 1 && did.saved[0] === 'sub-1';
  }),
  check('A blocked visitor is told so, and a closed prompt is not called blocked', async (open) => {
    const before = open({ permission: 'denied' });
    const now = open({ answer: 'denied' });
    const closed = open({ answer: 'default' });
    return (await before.app.onTell()) === 'blocked' && before.did.saved.length === 0
      && (await now.app.onTell()) === 'blocked' && now.did.saved.length === 0
      && (await closed.app.onTell()) === 'dismissed' && closed.did.saved.length === 0;
  }),
  check('Each visit saves the current subscription, unless they turned messages off', async (open) => {
    const replaced = open({ permission: 'granted', sub: 'sub-2' });
    const lost = open({ permission: 'granted' });
    const off = open({ permission: 'granted', optedOut: true });
    const blocked = open({ permission: 'denied' });
    await replaced.app.onVisit();
    replaced.replace('sub-3');
    await replaced.app.onVisit();
    await lost.app.onVisit();
    await off.app.onVisit();
    await blocked.app.onVisit();
    return replaced.did.saved.join() === 'sub-2,sub-3' && lost.did.saved[0] === 'sub-1'
      && off.did.saved.length + blocked.did.saved.length === 0 && replaced.did.asked + lost.did.asked === 0;
  }),
  check('A dead subscription is removed, and a send that only failed is not', async (open) => {
    for (const status of [404, 410, 201, 400, 403, 413, 429, 500]) {
      const { app, did } = open({ status });
      await app.send('sub-9');
      if (!did.pushed.length) return false;
      const gone = status === 404 || status === 410;
      if (did.removed.join() !== (gone ? 'sub-9' : '')) return false;
    }
    return true;
  }),
  check('A message is kept from an hour to four weeks, in seconds', async (open) => {
    const { app, did } = open();
    await app.send('sub-9');
    const { ttl } = did.pushed[0];
    return Number.isInteger(ttl) && ttl >= 3600 && ttl <= 28 * 86400;
  }),
];
