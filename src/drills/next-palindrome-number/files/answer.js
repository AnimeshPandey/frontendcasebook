export function nextPalindrome(n) {
  const digits = String(n + 1);
  const half = Math.ceil(digits.length / 2);
  const mirror = (left) => Number(left + [...left.slice(0, digits.length - half)].reverse().join(''));
  const left = digits.slice(0, half);
  const first = mirror(left);
  return first >= n + 1 ? first : mirror(String(Number(left) + 1));
}
