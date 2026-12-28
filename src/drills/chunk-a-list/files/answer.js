export function chunk(list, size) {
  if (!Number.isInteger(size) || size < 1) throw new RangeError('size must be a positive whole number');
  const out = [];
  for (let start = 0; start < list.length; start += size) out.push(list.slice(start, start + size));
  return out;
}
