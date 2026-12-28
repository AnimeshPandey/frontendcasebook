export function reduce(array, step, ...initial) {
  let i = 0;
  let total = initial[0];
  if (initial.length === 0) {
    while (i < array.length && !(i in array)) i++;
    if (i === array.length) throw new TypeError('Reduce of empty array with no initial value');
    total = array[i++];
  }
  for (; i < array.length; i++) {
    if (i in array) total = step(total, array[i], i, array);
  }
  return total;
}
