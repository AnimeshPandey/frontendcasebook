export function runLimited(tasks, limit) {
  return Promise.all(tasks.map((task) => task()));
}
