export function prune(data, keep) {
  const entries = [];
  for (const [key, value] of Object.entries(data)) {
    const index = Array.isArray(data) ? Number(key) : key;
    if (value !== null && typeof value === 'object') {
      const child = prune(value, keep);
      if (Object.keys(child).length) entries.push([key, child]);
    } else if (keep(value, index)) entries.push([key, value]);
  }
  return Array.isArray(data) ? entries.map(([, value]) => value) : Object.fromEntries(entries);
}
