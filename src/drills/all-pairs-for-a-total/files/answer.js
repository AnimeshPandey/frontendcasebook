export function pairs(numbers, target) {
  const count = new Map();
  for (const n of numbers) count.set(n, (count.get(n) ?? 0) + 1);
  const out = [];
  for (const [a, times] of count) {
    const b = target - a;
    if (a < b && count.has(b)) out.push([a, b]);
    else if (a === b && times > 1) out.push([a, b]);
  }
  return out.sort((x, y) => x[0] - y[0]);
}
