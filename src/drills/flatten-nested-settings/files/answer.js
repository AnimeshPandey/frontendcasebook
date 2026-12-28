const isPlain = (value) => value !== null && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value));

export function flatten(settings) {
  const out = [];
  const walk = (value, path) => {
    const keys = isPlain(value) ? Object.keys(value) : [];
    if (path.length && keys.length === 0) out.push([path.join('.'), value]);
    else for (const key of keys) walk(value[key], [...path, key]);
  };
  walk(settings, []);
  return Object.fromEntries(out);
}
