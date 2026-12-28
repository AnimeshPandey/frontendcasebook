export function map(array, fn, thisArg) {
  const length = array.length;
  const out = new Array(length);
  for (let i = 0; i < length; i++) {
    if (i in array) out[i] = fn.call(thisArg, array[i], i, array);
  }
  return out;
}
