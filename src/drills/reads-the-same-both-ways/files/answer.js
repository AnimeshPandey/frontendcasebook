export function isPalindrome(text) {
  const kept = [...text.normalize('NFC').toUpperCase().replace(/[^\p{L}\p{N}]/gu, '')];
  return kept.every((c, i) => c === kept[kept.length - 1 - i]);
}
