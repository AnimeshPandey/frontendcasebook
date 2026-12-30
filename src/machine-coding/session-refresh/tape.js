// The fake server. It keeps one session, and treats two refreshes at once as theft.
const server = (globalThis.__server = { valid: false, refreshes: 0, running: false, revoked: false });
const VALUES = { orders: '128', revenue: '4,210', visitors: '9,377', errors: '3' };

export default {
  net: [
    {
      when(request) {
        const name = /^\/panels\/(\w+)$/.exec(request.path)?.[1];
        if (request.method !== 'GET' || !(name in VALUES)) return false;
        const valid = server.valid;
        this.status = valid ? 200 : 401;
        this.after = valid ? 150 : name === 'errors' ? 1600 : 100;
        this.body = valid ? { value: VALUES[name] } : 'Session expired';
        return true;
      },
    },
    {
      when(request) {
        if (request.method !== 'POST' || request.path !== '/session/refresh') return false;
        server.refreshes += 1;
        if (server.running) server.revoked = true;
        server.running = true;
        const works = !server.revoked && server.refreshes === 1;
        this.status = works ? 200 : 401;
        this.after = 300;
        this.body = () => {
          server.running = false;
          if (!works) return 'Sign in again';
          // A second refresh in the meantime ends the session, whatever this reply says.
          if (!server.revoked) {
            server.valid = true;
            setTimeout(() => { server.valid = false; }, 5000);
          }
          return { ok: true };
        };
        return true;
      },
    },
  ],
};
