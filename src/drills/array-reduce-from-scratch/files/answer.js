export function reduce(array, step, ...initial) {
  const length = array.length;
  let i = 0;
  let total = initial[0];
  if (initial.length === 0) {
    while (i < length && !(i in array)) i++;
    if (i === length) throw new TypeError('Reduce of empty array with no initial value');
    total = array[i++];
  }
  for (; i < length; i++) {
    if (i in array) total = step(total, array[i], i, array);
  }
  return total;
}
