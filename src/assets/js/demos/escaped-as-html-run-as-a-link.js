import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// The book's model, chapter 22, comparison [3/3]: 6 attack strings in 5 output contexts.
export const PAYLOADS = [
  `<img src=x onerror=alert(1)>`,
  `" onmouseover="alert(1)`,
  `x onmouseover=alert(1)`,
  `javascript:alert(1)`,
  `</script><script>alert(1)</script>`,
  `"; alert(1); //`,
];

const decodeEntities = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

// True when the output starts markup, leaves its attribute or string, or runs as a URL.
export const CONTEXTS = [
  { name: 'text', where: '<p>VALUE</p>', breaks: (o) => /<[a-z/!?]/i.test(o) },
  { name: 'attr', where: '<a title="VALUE">', breaks: (o) => o.includes('"') },
  { name: 'unquoted', where: '<a title=VALUE>', breaks: (o) => /[\s>]/.test(o) },
  { name: 'href', where: '<a href="VALUE">', breaks: (o) => o.includes('"') || /^\s*javascript:/i.test(decodeEntities(o)) },
  { name: 'script', where: '<script>var q = "VALUE";</script>', breaks: (o) => /<\/script/i.test(o) || /(^|[^\\])"/.test(o) },
];

const html = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function encodeFor(s, c) {
  if (c === 'unquoted') return s.replace(/[^a-z0-9]/gi, (ch) => `&#x${ch.charCodeAt(0).toString(16)};`);
  if (c === 'script') return JSON.stringify(s).slice(1, -1).replace(/</g, '\\u003c');
  if (c === 'href' && /^\s*[a-z][a-z0-9+.-]*:/i.test(s) && !/^\s*(https?|mailto):/i.test(s)) return 'about:blank';
  return html(s);
}

export const ESCAPERS = [
  { how: 'no escaping', esc: (s) => s },
  { how: 'escape < > & only', esc: (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') },
  { how: 'full HTML escaping everywhere', esc: (s) => html(s) },
  { how: 'an encoder for each context', esc: encodeFor },
];

export function breakouts(esc) {
  return CONTEXTS.map((c) => PAYLOADS.filter((p) => c.breaks(esc(p, c.name))).length);
}

export const sum = (counts) => counts.reduce((a, b) => a + b, 0);
export const PLACEMENTS = PAYLOADS.length * CONTEXTS.length;

export const PLACES = {
  text: { label: 'Display name, as text', short: 'display name' },
  attr: { label: 'Bio, in a quoted title', short: 'bio' },
  unquoted: { label: 'Location, in an old title with no quotes', short: 'location title' },
  href: { label: 'Website, as the link address', short: 'website link' },
  script: { label: 'Handle, in the page script', short: 'handle' },
};
const EXAMPLE = { text: 0, attr: 1, unquoted: 2, href: 3, script: 5 };

export function profile(esc) {
  return CONTEXTS.map((c) => {
    const rows = PAYLOADS.map((attack) => {
      const out = esc(attack, c.name);
      return { attack, page: c.where.replace('VALUE', () => out), out: c.breaks(out) };
    });
    return { name: c.name, where: c.where, rows, broke: rows.filter((r) => r.out).length, example: rows[EXAMPLE[c.name]] };
  });
}

const t = (s) => html(String(s));

function note(name, fixed) {
  const quoted = breakouts(ESCAPERS[2].esc)[1];
  if (name === 'text') return 'The &lt; arrives as &amp;lt;, so no tag starts.';
  if (name === 'attr') return 'The quote arrives as &amp;quot;, which cannot end a quoted value.';
  if (name === 'unquoted') return fixed
    ? `Every symbol is an entity, so no space is left to end the value. Quoting the attribute works too: the bio title is quoted, and plain escaping lets ${quoted} of 6 out there.`
    : 'With no quotes, a space ends the value, and onmouseover becomes an attribute of its own.';
  if (name === 'href') return fixed
    ? 'Its scheme is not http, https or mailto, so the link goes to about:blank.'
    : 'javascript:alert(1) has no character for HTML escaping to change. A click runs it.';
  return fixed
    ? 'JSON puts a backslash before the quote and writes &lt; as \\u003c, so no &lt;/script&gt; can close the block.'
    : 'Nothing gets out, but a script never decodes entities: the handle would hold &amp;quot; as six characters.';
}

function row(p, fixed) {
  const e = p.example;
  const all = p.rows.map((r) => `<li class="dk-p-4-0 dk-border-t"><code class="dk-block dk-mono dk-break">${t(r.page)}</code>${r.out ? status('got out', 'bad') : status('stayed in', 'ok')}</li>`).join('');
  return `<li class="dk-p-8-0 dk-border-t">
    <strong class="dk-block dk-break">${PLACES[p.name].label}</strong>
    <code class="dk-block dk-mono dk-fs-12 dk-muted dk-break">${t(p.where)}</code>
    <span class="dk-block dk-mt-4">${p.broke ? status(`${p.broke} of 6 got out`, 'bad') : status('0 of 6 got out', 'ok')}</span>
    <span class="dk-block dk-mt-4 dk-fs-12 dk-muted dk-break">Attack: ${t(e.attack)}</span>
    <code class="dk-block dk-mono dk-fs-12 dk-break dk-mt-4">${t(e.page)}</code>
    <span class="dk-block dk-mt-4 dk-fs-12 dk-break">${note(p.name, fixed)}</span>
    <details class="dk-mt-4 dk-fs-12"><summary class="dk-pointer">All 6 strings</summary><ul class="dk-list-none dk-m-t4 dk-p-0">${all}</ul></details>
  </li>`;
}

function verdict(r, fixed) {
  const got = sum(r.map((p) => p.broke));
  if (fixed) return `${status(`${got} of ${PLACEMENTS} placements got out.`, 'ok')} Each place has its own encoder, and all six strings stay data in all five places.`;
  const where = r.filter((p) => p.broke).map((p) => `${p.broke} in the ${PLACES[p.name].short}`).join(' and ');
  const [none, angles] = ESCAPERS.slice(0, 2).map((e) => sum(breakouts(e.esc)));
  return `${status(`${got} of ${PLACEMENTS} placements got out: ${where}.`, 'bad')} Every value was escaped. With no escaping at all, ${none} of ${PLACEMENTS} got out, and escaping only &lt; &gt; &amp; let ${angles} out.`;
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Esme's six attack strings go into the five places a value lands on a member's profile page, ${PLACEMENTS} placements in all. ${fixed
      ? 'Each place has its own encoder: entities for the name and the quoted bio, every symbol as an entity in the location title, an allow-list of schemes for the website, and JSON in the script.'
      : 'Every value goes through escapeHtml(), which turns &amp; &lt; &gt; " and \' into entities, whatever the place.'}</p>
    <div class="dk-mt-8">${btn('Run the 6 attacks', 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <ul class="dk-list-none dk-m-t4 dk-p-0 dk-fs-13 dk-lh-15" data-rows></ul>`;
  const out = vp.querySelector('[data-out]');
  const list = vp.querySelector('[data-rows]');
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = profile(fixed ? ESCAPERS[3].esc : ESCAPERS[2].esc);
    list.innerHTML = r.map((p) => row(p, fixed)).join('');
    out.innerHTML = verdict(r, fixed);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
