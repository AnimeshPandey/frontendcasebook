export function longestPalindromeLength(text) {
  const back = [...text].reverse().join('');
  let row = new Array(back.length + 1).fill(0);
  for (let i = 0; i < text.length; i++) {
    const next = [0];
    for (let j = 0; j < back.length; j++) {
      next.push(text[i] === back[j] ? row[j] + 1 : Math.max(row[j + 1], next[j]));
    }
    row = next;
  }
  return row.at(-1);
}
