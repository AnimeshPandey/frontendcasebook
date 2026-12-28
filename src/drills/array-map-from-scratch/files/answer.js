export function map(array, fn, thisArg) {
  const out = new Array(array.length);
  for (let i = 0; i < array.length; i++) {
    if (i in array) out[i] = fn.call(thisArg, array[i], i, array);
  }
  return out;
}
