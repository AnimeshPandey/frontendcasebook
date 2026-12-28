// load(id, seconds) fetches up to that many seconds of a 15 second clip, keeps
// what it already has, and returns { cancel() }.
// show(id, { saveData }) is called each time a clip comes on screen.
function createFeed(load) {
  const open = new Map();
  return {
    show(id, { saveData = false } = {}) {
      const want = new Map([[id, 15]]);
      if (!saveData) want.set(id + 1, 3).set(id + 2, 3);
      for (const [clip, job] of open) {
        if (want.has(clip)) continue;
        job.request.cancel();
        open.delete(clip);
      }
      for (const [clip, seconds] of want) {
        const job = open.get(clip);
        if (job && job.seconds >= seconds) continue;
        job?.request.cancel();
        open.set(clip, { seconds, request: load(clip, seconds) });
      }
    },
  };
}
