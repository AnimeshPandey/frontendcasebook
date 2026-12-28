// env.clock() is this device's time in ms, which may be wrong.
// env.send(report) resolves when the service has it, and rejects with no signal.
// A report needs a pos, plus whatever else merge() wants to read.
// env.store.get() and env.store.set(value) survive the app being closed.
// merge() runs on the service. held is { pos, watchedAt } or null, now is the
// service's own time, and it returns the { pos, watchedAt } to keep.
function createResume(env) {
  return {
    async onTimeUpdate(pos) {
      await env.send({ pos }).catch(() => {});
    },
    async onHidden() {},
    async onOnline() {},
    merge(held, report, now) {
      return { pos: report.pos, watchedAt: now };
    },
  };
}
