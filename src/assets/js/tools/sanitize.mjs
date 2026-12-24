export const TRACKERS = {
  'googletagmanager.com': 'Google Tag Manager',
  'google-analytics.com': 'Google Analytics',
  'connect.facebook.net': 'the Meta Pixel',
  'facebook.com/tr': 'the Meta Pixel',
  'hotjar.com': 'Hotjar',
  'clarity.ms': 'Microsoft Clarity',
  'cdn.segment.com': 'Segment',
  'js.hs-scripts.com': 'HubSpot',
  'snap.licdn.com': 'the LinkedIn Insight Tag',
  'analytics.tiktok.com': 'the TikTok Pixel',
  'static.cloudflareinsights.com': 'Cloudflare Web Analytics',
  'plausible.io': 'Plausible',
  'mxpnl.com': 'Mixpanel',
};
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style']);
const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href']);
const esc = (s, attr) => s.replace(/&/g, '&amp;').replace(attr ? /"/g : /[<>]/g, (c) => ({ '"': '&quot;', '<': '&lt;', '>': '&gt;' })[c]);
const get = (n, k) => n.attrs.find(([a]) => a.toLowerCase() === k)?.[1];
const els = (n, out = []) => {
  if (n.type === 'element') {
    out.push(n);
    n.children.forEach((c) => els(c, out));
  }
  return out;
};
export const tracker = (url = '') => {
  const u = url.toLowerCase();
  return Object.entries(TRACKERS).find(([host]) => u.includes(host))?.[1];
};

export function serialize(n) {
  if (n.type === 'text') return n.raw ? n.data : esc(n.data);
  if (n.type === 'comment') return `<!--${n.data}-->`;
  const open = `<${n.name}${n.attrs.map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${esc(v, true)}"`)).join('')}>`;
  if (VOID.has(n.name)) return open;
  const kids = n.children.map((c) => (RAW.has(n.name) && c.type === 'text' ? c.data : serialize(c))).join('');
  return `${open}${kids}</${n.name}>`;
}

export function sanitize(root, opts = {}) {
  const { trackers = true, inline = true, external = false } = opts;
  const found = {};
  const add = (id, item) => (found[id] = found[id] || []).push(item);
  const walk = (n) => {
    n.children = n.children.filter((c) => {
      if (c.type !== 'element') return !(c.type === 'comment' && /google tag manager|meta pixel|facebook pixel|hotjar/i.test(c.data));
      const src = get(c, 'src') || '';
      const who = tracker(src) || (c.name === 'script' && tracker(c.children.map((k) => k.data).join('')));
      if (trackers && who && ['script', 'iframe', 'img', 'noscript'].includes(c.name)) return add('tracker', who), false;
      if (trackers && c.name === 'noscript' && els(c).some((k) => tracker(get(k, 'src')))) return add('tracker', tracker(els(c).map((k) => get(k, 'src')).find(tracker))), false;
      if (trackers && c.name === 'img' && get(c, 'width') === '1' && get(c, 'height') === '1') return add('tracker', 'a 1 by 1 pixel image'), false;
      if (c.name === 'script' && !src && inline && !/^application\/(ld\+)?json$/i.test(get(c, 'type') || '')) return add('inline-script', 'inline script'), false;
      if (c.name === 'script' && src && external) return add('external-script', src), false;
      c.attrs = c.attrs.filter(([k, v]) => {
        if (inline && /^on/i.test(k)) return add('handler', `${k} on <${c.name}>`), false;
        if (URL_ATTRS.has(k.toLowerCase()) && /^\s*javascript:/i.test(v)) return add('javascript-url', `${k} on <${c.name}>`), false;
        return true;
      });
      walk(c);
      return true;
    });
  };
  walk(root);
  const all = els(root);
  const head = all.find((n) => n.name === 'head');
  const vp = all.find((n) => n.name === 'meta' && (get(n, 'name') || '').toLowerCase() === 'viewport');
  const GOOD = 'width=device-width, initial-scale=1';
  if (!vp) {
    head?.children.unshift({ type: 'element', name: 'meta', attrs: [['name', 'viewport'], ['content', GOOD]], children: [] });
    add('viewport-missing', GOOD);
  } else {
    const c = (get(vp, 'content') || '').toLowerCase();
    const max = Number((/maximum-scale\s*=\s*([\d.]+)/.exec(c) || [])[1]);
    if (/user-scalable\s*=\s*(no|0)\b/.test(c) || max < 5) {
      add('viewport-zoom', get(vp, 'content'));
      vp.attrs = vp.attrs.map(([k, v]) => [k, k.toLowerCase() === 'content' ? GOOD : v]);
    }
  }
  const html = all.find((n) => n.name === 'html');
  if (html && !(get(html, 'lang') || '').trim()) add('no-lang', 'html');
  const title = all.find((n) => n.name === 'title');
  if (!title || !title.children.some((c) => c.type === 'text' && c.data.trim())) add('no-title', 'title');
  for (const n of all) {
    if (n.name === 'img' && get(n, 'alt') == null && get(n, 'role') !== 'presentation') add('no-alt', get(n, 'src') || '<img>');
    if (n.name === 'link' && /stylesheet/i.test(get(n, 'rel') || '') && /fonts\.(googleapis|gstatic)\.com/.test(get(n, 'href') || '')) add('google-fonts', get(n, 'href'));
  }
  const labelled = new Set(all.filter((n) => n.name === 'label' && get(n, 'for')).map((n) => get(n, 'for')));
  const inLabel = new Set(all.filter((n) => n.name === 'label').flatMap((n) => els(n)));
  for (const n of all) {
    if (!['input', 'select', 'textarea'].includes(n.name)) continue;
    if (['hidden', 'submit', 'button', 'reset', 'image'].includes((get(n, 'type') || '').toLowerCase())) continue;
    if (inLabel.has(n) || labelled.has(get(n, 'id')) || get(n, 'aria-label')?.trim() || get(n, 'aria-labelledby') || get(n, 'title')?.trim()) continue;
    add('no-label', get(n, 'name') || get(n, 'placeholder') || `<${n.name}>`);
  }
  return found;
}
