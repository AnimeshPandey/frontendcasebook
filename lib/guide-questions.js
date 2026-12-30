/* The interview questions of a guide, read from the page Eleventy built for it, so that
 * the practice page asks exactly what the guide says and links to the same anchors. */
const { addHeadingIds } = require('./article-headings');

const absolute = (html, url) =>
  html.replace(/\b(href|src)="([^"]*)"/g, (m, attr, value) => {
    if (/^([a-z][a-z0-9+.-]*:|\/)/i.test(value)) return m;
    const to = new URL(value, `https://x.invalid${url}`);
    return `${attr}="${to.pathname}${to.search}${to.hash}"`;
  });

function questionsIn(html, url) {
  const page = addHeadingIds(html);
  const section = /<h2 id="interview-questions">[\s\S]*?<\/h2>([\s\S]*?)(?=<h2 |$)/.exec(page);
  if (!section) return [];
  const parts = section[1].split(/<h3 id="([^"]+)">([\s\S]*?)<\/h3>/);
  const out = [];
  for (let i = 1; i < parts.length; i += 3) {
    const [anchor, heading, body] = parts.slice(i, i + 3);
    const level = /\s*\((junior|mid|senior|staff)\)\s*$/.exec(heading);
    const details = /<details>\s*<summary>[\s\S]*?<\/summary>([\s\S]*)<\/details>/.exec(body);
    if (!level || !details) throw new Error(`${url}#${anchor}: a question needs a level and an answer in <details>`);
    out.push({ anchor, question: heading.slice(0, level.index), level: level[1], answer: absolute(details[1].trim(), url) });
  }
  return out;
}

/* One entry for each guide that has questions, in the order the guides are listed. */
function byGuide(guides) {
  return (guides || [])
    .map((g) => ({
      id: `${g.data.area}/${g.page.fileSlug}`,
      area: g.data.area,
      title: g.data.title,
      url: g.url,
      questions: questionsIn(g.content ?? g.templateContent, g.url),
    }))
    .filter((g) => g.questions.length);
}

module.exports = { questionsIn, byGuide };
