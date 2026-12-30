// The fake server. It keeps a note and its version, and a colleague who saves once, just before you do.
const server = (globalThis.__server = { text: '', version: 1, interrupted: false });
let outcome;

export default {
  net: [
    ...Array.from({ length: 30 }, (_, at) => ({
      when(request) {
        if (request.method !== 'POST' || request.path !== '/note') return false;
        const { text, version } = request.body ?? {};
        if (!server.interrupted && String(text).includes('budget')) {
          server.interrupted = true;
          server.version += 1;
          server.text = 'Budget agreed for March.';
        }
        const stale = version !== server.version;
        if (!stale) {
          server.version += 1;
          server.text = text;
        }
        outcome = stale ? { text: server.text, version: server.version } : { version: server.version };
        this.status = stale ? 409 : 200;
        this.body = outcome;
        return true;
      },
      after: at === 0 ? 3000 : 400,
      times: 1,
    })),
  ],
};
