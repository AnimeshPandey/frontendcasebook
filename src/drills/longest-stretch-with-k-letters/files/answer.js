export function longest(input, k) {
  const text = [...input];
  const counts = new Map();
  let left = 0;
  let from = 0;
  let to = 0;
  for (let right = 0; right < text.length; right++) {
    counts.set(text[right], (counts.get(text[right]) ?? 0) + 1);
    while (counts.size > k) {
      const c = text[left++];
      if (counts.get(c) === 1) counts.delete(c);
      else counts.set(c, counts.get(c) - 1);
    }
    if (right + 1 - left > to - from) {
      from = left;
      to = right + 1;
    }
  }
  return text.slice(from, to).join('');
}
