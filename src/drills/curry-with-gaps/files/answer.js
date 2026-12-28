export const _ = Symbol('gap');

export function curry(fn, count = fn.length) {
  const collect = (held) => function (...args) {
    let next = 0;
    const merged = held.map((value) => (value === _ && next < args.length ? args[next++] : value));
    merged.push(...args.slice(next));
    const ready = merged.length >= count && !merged.slice(0, count).includes(_);
    return ready ? fn.apply(this, merged) : collect(merged);
  };
  return collect([]);
}
