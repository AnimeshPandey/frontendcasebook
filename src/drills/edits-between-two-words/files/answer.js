export function edits(before, after) {
  const from = [...before];
  const to = [...after];
  let row = new Array(to.length + 1).fill(0);
  for (let i = 0; i < from.length; i++) {
    const next = [0];
    for (let j = 0; j < to.length; j++) {
      next.push(from[i] === to[j] ? row[j] + 1 : Math.max(row[j + 1], next[j]));
    }
    row = next;
  }
  const kept = row.at(-1);
  return { deletions: from.length - kept, insertions: to.length - kept };
}
