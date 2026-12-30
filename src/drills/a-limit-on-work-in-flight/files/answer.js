export function runLimited(tasks, limit) {
  if (!(limit >= 1)) return Promise.reject(new RangeError('limit must be 1 or more'));
  const results = new Array(tasks.length);
  let next = 0;
  let stopped = false;
  async function worker() {
    while (!stopped && next < tasks.length) {
      const i = next++;
      try {
        results[i] = await tasks[i]();
      } catch (error) {
        stopped = true;
        throw error;
      }
    }
  }
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, worker);
  return Promise.all(workers).then(() => results);
}
