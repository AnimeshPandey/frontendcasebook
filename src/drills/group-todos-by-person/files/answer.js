export function groupByUser(todos) {
  const groups = new Map();
  for (const { userId, title, done } of todos) {
    let group = groups.get(userId);
    if (!group) groups.set(userId, (group = { userId, titles: [], open: 0 }));
    group.titles.push(title);
    if (!done) group.open++;
  }
  return [...groups.values()];
}
