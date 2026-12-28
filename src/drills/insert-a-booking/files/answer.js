export function insert(busy, added) {
  let [start, end] = added;
  const before = [];
  const after = [];
  for (const range of busy) {
    if (range[1] < start) before.push(range);
    else if (range[0] > end) after.push(range);
    else {
      start = Math.min(start, range[0]);
      end = Math.max(end, range[1]);
    }
  }
  return [...before, [start, end], ...after];
}
