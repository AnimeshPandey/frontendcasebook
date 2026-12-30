export function withDeadline(task, ms) {
  const controller = new AbortController();
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Timed out')), ms));
  return Promise.race([task(controller.signal), timeout]);
}
