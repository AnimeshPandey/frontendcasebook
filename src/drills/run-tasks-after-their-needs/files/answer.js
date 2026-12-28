export async function runAll(tasks) {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const order = [];
  const state = new Map();
  const visit = (id) => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'open') throw new Error(`cycle at ${id}`);
    if (!byId.has(id)) throw new Error(`unknown task ${id}`);
    state.set(id, 'open');
    byId.get(id).needs.forEach(visit);
    state.set(id, 'done');
    order.push(byId.get(id));
  };
  tasks.forEach((task) => visit(task.id));
  const running = new Map();
  for (const task of order) {
    running.set(task.id, Promise.all(task.needs.map((id) => running.get(id))).then((inputs) => task.run(...inputs)));
  }
  const results = await Promise.all(tasks.map((task) => running.get(task.id)));
  return new Map(tasks.map((task, i) => [task.id, results[i]]));
}
