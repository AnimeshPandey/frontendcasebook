// Case page components. Argument values are HTML written by the author, so they are not escaped.
// Bodies sit between blank lines so Markdown inside them is parsed in case.md.

const chapter = (body, id, title) => `<section class="case-chapter" data-chapter="${id}">
  <h2>${title}</h2>

${body.trim()}

</section>`;

const tone = (body, level) => `<div class="tone-${level}">\n\n${body.trim()}\n\n</div>`;

const code = (body, size) => `<pre class="case-code${size === 'compact' ? ' case-code--compact' : ''}"><code>${body.replace(/^\n|\n$/g, '')}</code></pre>`;

const compare = (body) => `<div class="case-compare">${body}</div>`;

const panel = (body, label, note) => `<div class="case-compare__panel">
  <p class="case-compare__label">${label}</p>

${body.trim()}
${note ? `\n  <p class="case-compare__note">${note}</p>\n` : ''}
</div>`;

const figure = (body, caption) => `<figure>${caption ? `\n  <figcaption>${caption}</figcaption>` : ''}\n${body.replace(/^\n|\s+$/g, '')}\n</figure>`;

const strip = (body, label) => `<div class="case-ui-strip">
  <p class="case-ui-strip__label">${label}</p>
${body.replace(/^\n|\s+$/g, '')}
</div>`;

const takeaways = (body) => `<div class="case-takeaway">
  <h3>Key takeaways</h3>
  <ul>${body.replace(/\s+$/, '')}
  </ul>
</div>`;

const check = ({ kind, level, label, q, options, correct, why, hint }) => `<div class="case-check" data-check="${kind}"${level ? ` data-level="${level}"` : ''}>
  <p class="case-check__kind">${label || kind[0].toUpperCase() + kind.slice(1)}</p>
  <p class="case-check__q">${q}</p>
  <div class="case-check__options">
${options.map((o, i) => `    <button class="case-check__opt"${i === correct ? ' data-correct' : ''}>${o}</button>`).join('\n')}
  </div>${hint ? `\n  <p class="case-check__hint">${hint}</p>` : ''}
  <p class="case-check__why">${why}</p>
</div>`;

const pin = (text, src) => `<aside class="case-pin">
  <p class="case-check__kind">Pin this</p>
  <p class="case-pin__text">${text}</p>
  <p class="case-pin__src">${src}</p>
</aside>`;

// The demo shell every case shares; body adds to (or, without broken/fixed, replaces) the toggle controls.
function demo(body, a, slug) {
  const inner = (a.broken ? toggleOf(a) : '') + (body.trim() ? `\n${body.replace(/^\n|\s+$/g, '')}` : '');
  return `<section class="case-demo"
           aria-label="${a.title}"
           data-required="true"
           data-demo-type="${a.type}"
           data-demo-slug="${a.slug || slug}">

    <div class="case-demo__header">
      <span class="case-demo__title">${a.heading || 'Interactive demo'}</span>
    </div>

    <div class="case-demo__body">
      <noscript>
        <div class="case-demo__noscript">
          <p>${a.noscript}</p>
        </div>
      </noscript>

      <div class="case-demo__interactive" hidden>${inner}
      </div>
    </div>
  </section>`;
}

function toggleOf(a) {
  return `
        <div class="case-demo__controls" role="group" aria-label="Demo controls">
          <button type="button" class="case-demo__btn" data-demo-state="broken" aria-pressed="false">
            ${a.broken}
          </button>
          <button type="button" class="case-demo__btn" data-demo-state="fixed" aria-pressed="true">
            ${a.fixed}
          </button>
        </div>
        <p class="case-demo__state-label" aria-live="polite">${a.label}</p>
        <div class="case-demo__viewport${a.viewport ? ` ${a.viewport}` : ''}" id="demo-viewport"></div>`;
}

// Markdown would read the shell's indented lines after a blank line as code.
const flat = (html) => html.replace(/\n\s*\n/g, '\n');

// Renders {% demo %} back to HTML for code that reads case sources as text.
const expand = (src, slug) => src.replace(/\{% demo (\{.*\}) %\}([\s\S]*?)\{% enddemo %\}/g, (_, a, body) => demo(body, JSON.parse(a), slug));

function register(config) {
  config.addPairedShortcode('chapter', chapter);
  config.addPairedShortcode('tone', tone);
  config.addPairedShortcode('code', code);
  config.addPairedShortcode('compare', compare);
  config.addPairedShortcode('panel', panel);
  config.addPairedShortcode('figure', figure);
  config.addPairedShortcode('strip', strip);
  config.addPairedShortcode('takeaways', takeaways);
  config.addPairedShortcode('pin', (body, src) => pin(body.trim(), src));
  config.addShortcode('check', check);
  config.addPairedShortcode('demo', function (body, a) {
    const html = demo(body, a, this.ctx?.slug || this.page.fileSlug);
    return this.page.inputPath.endsWith('.md') ? flat(html) : html;
  });
}

module.exports = { register, expand, chapter, tone, code, compare, panel, figure, strip, takeaways, check, pin, demo };
