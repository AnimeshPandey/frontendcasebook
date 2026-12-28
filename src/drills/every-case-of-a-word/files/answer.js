export function cases(text) {
  let out = [''];
  for (const ch of text) {
    const choices = /[a-z]/i.test(ch) ? [ch.toLowerCase(), ch.toUpperCase()] : [ch];
    out = out.flatMap((start) => choices.map((c) => start + c));
  }
  return out;
}
