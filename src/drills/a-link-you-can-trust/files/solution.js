export function safeHref(value, base) {
  if (value.startsWith('javascript:')) return null;
  return value;
}
