export function byStyle(root, property, value) {
  return [...root.querySelectorAll('*')].filter((el) => getComputedStyle(el).getPropertyValue(property) === value);
}
