export function hint(doc, { kind, url, as, type }) {
  if (kind === 'preload' && !as) throw new TypeError('preload needs as');
  const address = new URL(url, doc.baseURI);
  const href = kind === 'preconnect' ? address.origin : address.href;
  const old = [...doc.head.querySelectorAll('link')].find((link) => link.rel === kind && link.getAttribute('href') === href);
  if (old) return old;
  const link = doc.createElement('link');
  link.rel = kind;
  link.setAttribute('href', href);
  if (kind === 'preload') {
    link.as = as;
    if (as === 'font') link.crossOrigin = 'anonymous';
  }
  if (type) link.type = type;
  doc.head.append(link);
  return link;
}
