export function isAnagram(a, b) {
  const letters = (text) => [...text.normalize('NFC').toLowerCase().replaceAll('ς', 'σ')].filter((c) => /\p{L}/u.test(c)).sort().join('');
  return letters(a) === letters(b);
}
