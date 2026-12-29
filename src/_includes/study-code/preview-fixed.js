function createHead(page) {
  const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const url = new URL(page.url);
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$)/.test(key)) url.searchParams.delete(key);
  url.hash = '';
  const title = page.private ? 'A private order' : page.title;
  const meta = [
    ['og:type', 'website'],
    ['og:site_name', "Bela's"],
    ['og:url', url.href],
    ['og:title', title],
    ['og:description', page.private ? 'Sign in to see your order.' : page.description],
  ];
  if (!page.private) meta.push(['og:image', url.origin + page.image.path.replace(/(\.\w+)$/, `.${page.image.hash}$1`)]);
  return [`<title>${esc(title)}</title>`, ...meta.map(([name, value]) => `<meta property="${name}" content="${esc(value)}">`)].join('\n');
}
