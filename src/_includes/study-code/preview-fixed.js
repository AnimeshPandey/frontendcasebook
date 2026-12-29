function createHead(page) {
  const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const url = new URL(page.url);
  const title = page.private ? "A private order at Bela's" : page.title;
  const meta = [
    ['og:type', 'website'],
    ['og:url', url.origin + url.pathname],
    ['og:title', title],
    ['og:description', page.private ? 'Sign in to see your order.' : page.description],
  ];
  if (!page.private) meta.push(['og:image', `${url.origin}${page.image.path}?v=${page.image.hash}`]);
  return [`<title>${esc(title)}</title>`, ...meta.map(([name, value]) => `<meta property="${name}" content="${esc(value)}">`)].join('\n');
}
