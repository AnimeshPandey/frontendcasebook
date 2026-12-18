function sectionEnd(html, from) {
  const tag = /<\/?section\b[^>]*>/g;
  tag.lastIndex = from;
  let depth = 0;
  for (let m; (m = tag.exec(html)); ) {
    depth += m[0][1] === '/' ? -1 : 1;
    if (depth === 0) return tag.lastIndex;
  }
  return -1;
}

function demoFirst(html) {
  const start = html.search(/<section\b[^>]*data-chapter="demo"[^>]*>/);
  if (start < 0) return null;
  const end = sectionEnd(html, start);
  if (end < 0) return null;
  const chapter = html.slice(start, end);
  const open = chapter.match(/^<section[^>]*>/)[0];
  const inner = chapter.slice(open.length, chapter.lastIndexOf('</section>'));
  const demoStart = inner.search(/<section\b[^>]*class="case-demo"/);
  if (demoStart < 0) return null;
  const demo = inner.slice(demoStart, sectionEnd(inner, demoStart));
  const h2 = (inner.match(/<h2\b[\s\S]*?<\/h2>/) || [''])[0];
  const notes = inner.replace(demo, () => '').replace(h2, () => '').trim();
  return { open, h2, demo, notes, rest: html.slice(0, start) + html.slice(end) };
}

module.exports = { demoFirst };
