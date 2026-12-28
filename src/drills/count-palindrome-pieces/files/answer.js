export function countPalindromes(text) {
  let count = 0;
  for (let centre = 0; centre < 2 * text.length - 1; centre++) {
    let left = Math.floor(centre / 2);
    let right = Math.ceil(centre / 2);
    while (left >= 0 && right < text.length && text[left] === text[right]) {
      count++;
      left--;
      right++;
    }
  }
  return count;
}
