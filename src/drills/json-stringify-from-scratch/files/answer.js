export function stringify(value) {
  const path = new Set();
  const write = (item, key) => {
    if (item !== null && ['object', 'function', 'bigint'].includes(typeof item) && typeof item.toJSON === 'function') item = item.toJSON(key);
    if (item instanceof Number) item = Number(item);
    else if (item instanceof String) item = String(item);
    else if (item instanceof Boolean || item instanceof BigInt) item = item.valueOf();
    if (item === null) return 'null';
    if (typeof item === 'string') return JSON.stringify(item);
    if (typeof item === 'number') return Number.isFinite(item) ? String(item) : 'null';
    if (typeof item === 'boolean') return String(item);
    if (typeof item === 'bigint') throw new TypeError('BigInt value cannot be serialized');
    if (typeof item !== 'object') return undefined;
    if (path.has(item)) throw new TypeError('Cannot serialize a cycle');
    path.add(item);
    let out;
    if (Array.isArray(item)) {
      out = `[${Array.from(item, (v, i) => write(v, String(i)) ?? 'null').join(',')}]`;
    } else {
      const parts = [];
      for (const k of Object.keys(item)) {
        const text = write(item[k], k);
        if (text !== undefined) parts.push(`${JSON.stringify(k)}:${text}`);
      }
      out = `{${parts.join(',')}}`;
    }
    path.delete(item);
    return out;
  };
  return write(value, '');
}
