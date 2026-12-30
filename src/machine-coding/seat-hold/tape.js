// The fake server. Its clock is three minutes ahead of the device, and it remembers when a hold ends.
const AHEAD = 180_000;
const server = (globalThis.__server = { expiresAt: 0, bought: 0 });
const now = () => Date.now() + AHEAD;

export default {
  net: [
    {
      when: 'POST /hold',
      after: 200,
      body: () => {
        server.expiresAt = now() + 120_000;
        return { now: now(), expiresAt: server.expiresAt };
      },
    },
    {
      when(request) {
        if (request.method !== 'POST' || request.path !== '/hold/confirm') return false;
        const gone = server.gone || now() > server.expiresAt;
        this.after = 500;
        this.status = gone ? 409 : 200;
        this.body = gone ? 'The hold has gone' : { ok: true };
        if (!gone) server.bought += 1;
        return true;
      },
    },
  ],
};
