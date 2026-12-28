export function pair(numbers, target) {
  const at = new Map();
  for (let j = 0; j < numbers.length; j++) {
    const i = at.get(target - numbers[j]);
    if (i !== undefined) return [i, j];
    if (!at.has(numbers[j])) at.set(numbers[j], j);
  }
  return null;
}
