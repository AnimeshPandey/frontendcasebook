export function others(numbers) {
  const out = new Array(numbers.length);
  let left = 1;
  for (let i = 0; i < numbers.length; i++) {
    out[i] = left;
    left *= numbers[i];
  }
  let right = 1;
  for (let i = numbers.length - 1; i >= 0; i--) {
    out[i] *= right;
    right *= numbers[i];
  }
  return out;
}
