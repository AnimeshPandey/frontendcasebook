export function safeHref(value, base) {
  let url;
  try {
    url = new URL(value, base);
  } catch {
    return null;
  }
  return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
}
