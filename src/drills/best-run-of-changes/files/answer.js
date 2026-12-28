export function bestRun(changes) {
  let best = null;
  let sum = 0;
  let from = 0;
  for (let i = 0; i < changes.length; i++) {
    if (sum < 0) {
      sum = 0;
      from = i;
    }
    sum += changes[i];
    if (!best || sum > best.sum) best = { sum, from, to: i };
  }
  return best;
}
