// env.clock() is this device's time in ms, which may be wrong.
// env.send(report) resolves when the service has it, and rejects with no signal.
// A report needs a pos, plus whatever else merge() wants to read.
// env.store.get() and env.store.set(value) survive the app being closed.
// merge() runs on the service. held is { pos, watchedAt } or null, now is the
// service's own time, and it returns the { pos, watchedAt } to keep.
function createResume(env) {
  let sentAt = -Infinity;
  async function flush() {
    const latest = env.store.get();
    if (!latest) return;
    sentAt = env.clock();
    try {
      await env.send({ pos: latest.pos, age: env.clock() - latest.at });
      if (env.store.get()?.at === latest.at) env.store.set(null);
    } catch {}
  }
  // A place kept from last time goes out as soon as the app opens.
  flush();
  return {
    async onTimeUpdate(pos) {
      env.store.set({ pos, at: env.clock() });
      if (env.clock() - sentAt >= 10000) await flush();
    },
    onHidden: flush,
    onOnline: flush,
    merge(held, report, now) {
      const watchedAt = now - Math.max(0, report.age);
      return held && held.watchedAt > watchedAt ? held : { pos: report.pos, watchedAt };
    },
  };
}
