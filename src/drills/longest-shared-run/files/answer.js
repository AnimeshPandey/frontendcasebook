export function sharedRun(first, second) {
  const a = [...first];
  const b = [...second];
  let row = new Array(b.length + 1).fill(0);
  let best = 0;
  let end = 0;
  for (let i = 0; i < a.length; i++) {
    const next = [0];
    for (let j = 0; j < b.length; j++) {
      next.push(a[i] === b[j] ? row[j] + 1 : 0);
      if (next[j + 1] > best) {
        best = next[j + 1];
        end = i + 1;
      }
    }
    row = next;
  }
  return a.slice(end - best, end).join('');
}
