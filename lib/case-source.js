// A case's source as HTML, for build code and checks that read it as text.
const fs = require('fs');
const path = require('path');
const nunjucks = require('nunjucks');
const markdown = require('markdown-it');
const c = require('./components');

const DIR = path.join(__dirname, '../src/cases');
const caseFile = (slug) => ['index.njk', 'case.md'].map((f) => path.join(DIR, slug, f)).find((f) => fs.existsSync(f));

function tag(name, fn, paired) {
  return {
    tags: [name],
    parse(parser, nodes) {
      const tok = parser.nextToken();
      const args = parser.parseSignature(null, true);
      parser.advanceAfterBlockEnd(tok.value);
      if (!paired) return new nodes.CallExtension(this, 'run', args);
      const body = parser.parseUntilBlocks(`end${name}`);
      parser.advanceAfterBlockEnd();
      return new nodes.CallExtension(this, 'run', args, [body]);
    },
    run(context, ...a) {
      return new nunjucks.runtime.SafeString(paired ? fn.call(context.ctx, a.pop()(), ...a) : fn.call(context.ctx, ...a));
    },
  };
}

let env;
function shortcodes() {
  if (env) return env;
  env = new nunjucks.Environment(null, { autoescape: false });
  for (const n of ['chapter', 'tone', 'code', 'compare', 'panel', 'figure', 'strip', 'takeaways']) env.addExtension(n, tag(n, c[n], true));
  env.addExtension('pin', tag('pin', (body, src) => c.pin(body.trim(), src), true));
  env.addExtension('demo', tag('demo', function (body, a) { return c.demo(body, a, this.slug).replace(/\n\s*\n/g, '\n'); }, true));
  env.addExtension('check', tag('check', c.check, false));
  return env;
}

// Fenced code in a case takes the code-block style.
function codeFences(lib) {
  const fence = lib.renderer.rules.fence;
  lib.renderer.rules.fence = (...a) => fence(...a).replace(/^<pre( class="|>)/, (_, x) => (x === '>' ? '<pre class="case-code">' : '<pre class="case-code '));
  return lib;
}

const md = codeFences(markdown({ html: true }));

function caseHtml(slug) {
  const file = caseFile(slug);
  if (!file) return null;
  const src = fs.readFileSync(file, 'utf8');
  return file.endsWith('.njk') ? c.expand(src, slug) : renderMd(src);
}

function renderMd(src) {
  const [, front = '', body] = src.match(/^(---[\s\S]*?---\s*)?([\s\S]*)$/);
  const slug = front.match(/^slug: *(\S+)/m)?.[1];
  return front + md.render(shortcodes().renderString(body, { slug }));
}

module.exports = { caseFile, caseHtml, renderMd, codeFences };
