export function nextTwo(numbers) {
  const n = numbers.length;
  return numbers.map((_, i) => numbers[(i + 1) % n] * numbers[(i + 2) % n]);
}
