export const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';
const TIMEOUT = 20000;
const BLOCKED = new Set([401, 403, 405, 406, 429, 451, 503, 999]);

async function request(url, method) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const res = await fetch(url, { method, redirect: 'manual', signal: ctrl.signal, headers: { 'user-agent': UA, accept: 'text/html,*/*;q=0.8', 'accept-language': 'en' } });
    const body = method === 'GET' && res.status === 200 ? (await res.text()).slice(0, 400000) : '';
    return { status: res.status, location: res.headers.get('location'), body };
  } finally {
    clearTimeout(timer);
  }
}

export async function follow(url) {
  let current = url;
  for (let hop = 0; hop < 8; hop++) {
    let res;
    try {
      res = await request(current, 'GET');
    } catch (err) {
      return { status: 0, finalUrl: current, error: err.cause?.code || err.name };
    }
    if (res.status >= 300 && res.status < 400 && res.location) {
      current = new URL(res.location, current).href;
      continue;
    }
    return { status: res.status, finalUrl: current, body: res.body };
  }
  return { status: 0, finalUrl: current, error: 'TOO_MANY_REDIRECTS' };
}

const norm = (u) => { const x = new URL(u); return `${x.hostname.replace(/^www\./, '')}${x.pathname.replace(/\/+$/, '')}`; };
const words = (u) => new Set(new URL(u).pathname.toLowerCase().replace(/\.html?$/, '').split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !/^\d+$/.test(t)));
const SOFT_404 = /page not found|not found|\b404\b|doesn.t exist/i;
const title = (body) => (body.match(/<title[^>]*>([^<]*)/i) || [])[1] || '';

function keepsArticle(from, to) {
  if (/(^|\.)youtu\.be$/.test(new URL(from).hostname)) return to.includes(new URL(from).pathname.slice(1));
  if (/(^|\/)(sign-?in|login|auth)(\/|$)/i.test(new URL(to).pathname)) return false;
  const a = words(from);
  const b = words(to);
  if (!a.size) return true;
  return [...a].filter((t) => b.has(t)).length / a.size >= 0.5;
}

export function classify(url, r) {
  if (r.status === 0) return /ENOTFOUND|EAI_AGAIN|ECONNREFUSED|CERT|ERR_TLS/.test(r.error || '') ? 'dead' : 'unreachable';
  const from = new URL(url);
  const to = new URL(r.finalUrl);
  if (r.status === 404 || r.status === 410) return 'dead';
  if (to.pathname === '/' && from.pathname.length > 1) return 'dead';
  if (BLOCKED.has(r.status) || r.status >= 500) return 'blocked';
  if (r.status !== 200) return 'unreachable';
  if (SOFT_404.test(title(r.body || ''))) return 'dead';
  if (/member-only story/i.test(r.body || '')) return 'paywalled';
  if (/(^|\.)doi\.org$/.test(from.hostname) || from.pathname === '/' || /\/latest(\/|$)/.test(from.pathname)) return 'ok';
  if (to.hostname === from.hostname && to.pathname.startsWith(`${from.pathname.replace(/\/$/, '')}/`)) return 'ok';
  if (norm(url) === norm(r.finalUrl)) return 'ok';
  if (!keepsArticle(url, r.finalUrl)) return 'dead';
  return /(^|\.)youtu\.be$/.test(from.hostname) ? 'ok' : 'moved';
}

export function linkStatus(previous, verdict, hasArchive) {
  if (verdict === 'dead') return hasArchive ? 'archived' : 'dead';
  // A timeout is no sign a page already gone has come back.
  if (verdict === 'unreachable') return previous === 'archived' && hasArchive ? 'archived' : 'unreachable';
  // Nor is a refusal.
  if (verdict === 'blocked' && (previous === 'dead' || (previous === 'archived' && hasArchive))) return previous;
  return null;
}
