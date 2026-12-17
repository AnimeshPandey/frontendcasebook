function slugify(html) {
  return html
    .replace(/<[^>]+>/g, '')
    .toLowerCase()
    .replace(/&[a-z0-9#]+;/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function addHeadingIds(html) {
  const seen = {};
  for (const [, id] of String(html).matchAll(/\sid="([^"]+)"/g)) seen[id] = 1;
  return String(html).replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_, level, inner) => {
    let id = slugify(inner) || 'section';
    seen[id] = (seen[id] || 0) + 1;
    if (seen[id] > 1) id += `-${seen[id]}`;
    return `<h${level} id="${id}">${inner}</h${level}>`;
  });
}

function toc(html, only) {
  const out = [];
  String(html).replace(/<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g, (_, level, id, inner) => {
    if (!only || Number(level) === only) out.push({ level: Number(level), id, text: inner.replace(/<[^>]+>/g, '') });
  });
  return out;
}

function readingMinutes(html) {
  const words = (String(html).replace(/<[^>]*>/g, ' ').match(/\S+/g) || []).length;
  return Math.max(1, Math.ceil(words / 200));
}

module.exports = { addHeadingIds, toc, readingMinutes };
