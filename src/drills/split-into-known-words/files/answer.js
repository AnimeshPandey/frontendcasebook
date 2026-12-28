export function canSplit(text, words) {
  const good = [true];
  for (let end = 1; end <= text.length; end++) {
    good[end] = words.some((word) => word.length > 0 && word.length <= end && good[end - word.length] && text.startsWith(word, end - word.length));
  }
  return good[text.length];
}
