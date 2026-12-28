export function filter(array, keep, thisArg) {
  const out = [];
  const length = array.length;
  for (let i = 0; i < length; i++) {
    if (!(i in array)) continue;
    const value = array[i];
    if (keep.call(thisArg, value, i, array)) out.push(value);
  }
  return out;
}
