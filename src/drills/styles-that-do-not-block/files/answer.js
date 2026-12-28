const loading = new WeakMap();

export function loadStyle(doc, href) {
  if (!loading.has(doc)) loading.set(doc, new Map());
  const known = loading.get(doc);
  if (!known.has(href)) {
    known.set(href, new Promise((resolve, reject) => {
      const link = doc.createElement('link');
      link.rel = 'stylesheet';
      link.media = 'print';
      link.onload = () => {
        link.media = 'all';
        resolve(link);
      };
      link.onerror = () => {
        link.remove();
        known.delete(href);
        reject(new Error(`Could not load ${href}`));
      };
      link.href = href;
      doc.head.append(link);
    }));
  }
  return known.get(href);
}
