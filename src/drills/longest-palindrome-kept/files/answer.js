export function longestPalindromeLength(text) {
  const chars = [...text];
  const back = [...chars].reverse();
  let row = new Array(back.length + 1).fill(0);
  for (let i = 0; i < chars.length; i++) {
    const next = [0];
    for (let j = 0; j < back.length; j++) {
      next.push(chars[i] === back[j] ? row[j] + 1 : Math.max(row[j + 1], next[j]));
    }
    row = next;
  }
  return row.at(-1);
}
