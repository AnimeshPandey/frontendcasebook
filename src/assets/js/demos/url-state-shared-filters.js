import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const QUERY = 'trail running shoes';
const OLD_LINK = '?q=shoes&cat=sneakers&min=-20&max=999999&rating=abc&sort=%3Cscript%3E&brand=acme&brand=acme';
const CATS = ['all', 'shoes', 'jackets', 'socks'];
const SORTS = ['relevance', 'price', 'rating'];
const BRANDS = ['acme', 'northpeak'];
const DEFAULTS = { q: '', cat: 'all', brand: [], min: 0, max: 500, rating: 0, sort: 'relevance' };
const PRODUCTS = [
  ['Trail running shoes', 'shoes', 'acme', 89, 4.6], ['Road running shoes', 'shoes', 'acme', 120, 4.2],
  ['Hiking shoes', 'shoes', 'acme', 140, 4.8], ['Court shoes', 'shoes', 'northpeak', 75, 3.9],
  ['Rain jacket', 'jackets', 'acme', 99, 4.4], ['Fleece jacket', 'jackets', 'northpeak', 65, 4.1],
  ['Running socks', 'socks', 'acme', 12, 4.0], ['Wool socks', 'socks', 'northpeak', 18, 4.7],
];

const clamp = (v, lo, hi, d) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);

export function fromSearch(search) {
  const p = new URLSearchParams(search);
  const num = (k) => (p.has(k) ? Number(p.get(k)) : NaN);
  const min = clamp(num('min'), 0, 500, DEFAULTS.min);
  return {
    q: (p.get('q') || '').slice(0, 100),
    cat: CATS.includes(p.get('cat')) ? p.get('cat') : DEFAULTS.cat,
    brand: [...new Set(p.getAll('brand').filter((b) => BRANDS.includes(b)))].sort(),
    min,
    max: Math.max(min, clamp(num('max'), 0, 500, DEFAULTS.max)),
    rating: clamp(num('rating'), 0, 5, DEFAULTS.rating),
    sort: SORTS.includes(p.get('sort')) ? p.get('sort') : DEFAULTS.sort,
  };
}

export function toSearch(f) {
  const p = new URLSearchParams();
  for (const k of Object.keys(DEFAULTS)) {
    if (k === 'brand') [...f.brand].sort().forEach((b) => p.append('brand', b));
    else if (f[k] !== DEFAULTS[k]) p.set(k, f[k]);
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

export function naiveParse(search) {
  return Object.fromEntries(new URLSearchParams(search));
}

export function results(f) {
  const brands = [].concat(f.brand || []);
  return PRODUCTS.filter(([name, cat, brand, price, rating]) =>
    name.toLowerCase().includes(String(f.q || '').toLowerCase())
    && (f.cat === 'all' || f.cat === cat)
    && (!brands.length || brands.includes(brand))
    && price >= f.min && price <= f.max
    && rating >= f.rating);
}

export function typeQuery(text, replaceWhileTyping) {
  const stack = ['/home', '/search'];
  for (let i = 1; i <= text.length; i++) {
    const entry = `/search?q=${encodeURIComponent(text.slice(0, i)).replace(/%20/g, '+')}`;
    if (replaceWhileTyping && i > 1) stack[stack.length - 1] = entry;
    else stack.push(entry);
  }
  return stack;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A shop's search page keeps its filters in the URL. ${fixed ? 'Typing pushes one history entry, then replaces it on each keystroke. Opening a link parses every value as untrusted input and falls back to the default when a value is unknown or out of range.' : 'Typing pushes a history entry on every keystroke. Opening a link reads the values as they are.'}</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Type “${QUERY}”</button>
      <button type="button" data-open style="${BTN}">Open an old shared link</button>
    </div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  const out = vp.querySelector('[data-out]');
  let timer;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    clearInterval(timer);
    const stack = typeQuery(QUERY, fixed);
    const draw = (n) => {
      const s = typeQuery(QUERY.slice(0, n), fixed);
      const tail = s.slice(-3).map((e) => `<li><code style="overflow-wrap:anywhere;">${esc(e)}</code></li>`).join('');
      out.innerHTML = `<p style="margin:0;">History entries: <strong style="font-variant-numeric:tabular-nums;">${s.length}</strong>. Last three:</p><ol role="list" style="margin:4px 0 0;padding-left:1.25rem;font-size:12px;">${tail}</ol>`;
    };
    const done = () => {
      draw(QUERY.length);
      const backs = stack.length - 1;
      out.insertAdjacentHTML('beforeend', fixed
        ? `<p style="margin:6px 0 0;"><strong style="color:${OK};">${backs} presses of Back return to the home page.</strong> One for the search page with the query, one for the search page as it was before typing.</p>`
        : `<p style="margin:6px 0 0;"><strong style="color:${BAD};">${backs} presses of Back return to the home page.</strong> Each press removes one letter from the query.</p>`);
    };
    if (PRM) return done();
    let n = 0;
    timer = setInterval(() => { n++; if (n >= QUERY.length) { clearInterval(timer); done(); } else draw(n); }, 45);
  });
  vp.querySelector('[data-open]').addEventListener('click', () => {
    clearInterval(timer);
    const parsed = fixed ? fromSearch(OLD_LINK) : naiveParse(OLD_LINK);
    const shown = fixed ? parsed : { ...parsed, min: Number(parsed.min), max: Number(parsed.max), rating: Number(parsed.rating) };
    const found = results(shown);
    out.innerHTML = `<p style="margin:0;">Link: <code style="overflow-wrap:anywhere;">${esc(OLD_LINK)}</code></p>
      <p style="margin:4px 0 0;">Filters read: <code style="overflow-wrap:anywhere;">${esc(JSON.stringify(parsed))}</code></p>
      ${fixed
        ? `<p style="margin:6px 0 0;"><strong style="color:${OK};">${found.length} results:</strong> ${found.map((r) => r[0]).join(', ')}. The renamed category, the bad prices, rating and sort fall back to defaults, the duplicate brand is dropped, and the page rewrites the address to <code>${esc(toSearch(parsed))}</code>.</p>`
        : `<p style="margin:6px 0 0;"><strong style="color:${BAD};">${found.length} results.</strong> The category <code>sneakers</code> was renamed months ago, a rating of <code>abc</code> becomes <code>NaN</code> and fails every comparison, and the sort is a script tag that only escaping keeps off the page.</p>`}`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
