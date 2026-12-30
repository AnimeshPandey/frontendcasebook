export function withDeadline(task, ms) {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new DOMException('Timed out', 'TimeoutError');
      reject(error);
      controller.abort(error);
    }, ms);
  });
  const run = new Promise((resolve) => resolve(task(controller.signal)));
  return Promise.race([run, timeout]).finally(() => clearTimeout(timer));
}
