export function allowed(records, banned) {
  return records.filter((record) => !banned.some(([key, value]) => Object.hasOwn(record, key) && record[key] === value));
}
