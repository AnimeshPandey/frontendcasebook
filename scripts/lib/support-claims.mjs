import { readFile } from 'node:fs/promises';

export const MENTION = /Baseline (newly |widely )?(available )?(since|in) [A-Z][a-z]+ [0-9]{4}|Baseline (widely|newly) available|\b(Chrome|Firefox|Safari|Edge) [0-9]{2,3}(\.[0-9])?\b/g;
const BROWSERS = { chrome: 'Chrome', firefox: 'Firefox', safari: 'Safari', edge: 'Edge' };

export const plain = (text) => text.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const longDate = (d) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

export function statusFor(claim, data) {
  if (claim.feature) return data.features[claim.feature]?.status || null;
  for (const f of Object.values(data.features)) if (f.status?.by_compat_key?.[claim.key]) return f.status.by_compat_key[claim.key];
  return null;
}

export function checkClaim(claim, data) {
  const s = statusFor(claim, data);
  const name = claim.feature || claim.key;
  if (!s) return { verdict: 'changed', notes: [`\`${name}\` is no longer in web-features.`] };
  const changed = [];
  const refresh = [];
  for (const [b, want] of Object.entries(claim.support || {})) {
    const have = s.support?.[b] ?? null;
    if (want === null && have) changed.push(`${BROWSERS[b]} supports it now, from ${have}.`);
    else if (want !== null && have !== want) changed.push(have ? `web-features gives ${BROWSERS[b]} ${have}, not ${want}.` : `web-features no longer lists ${BROWSERS[b]} support.`);
  }
  if (claim.baseline) {
    const [level, month] = claim.baseline.split(' ');
    const date = level === 'high' ? s.baseline_high_date : s.baseline_low_date;
    if (!s.baseline || (level === 'high' && s.baseline !== 'high')) changed.push(`It is not Baseline ${level === 'high' ? 'widely' : 'newly'} available now.`);
    else if (!date?.startsWith(month)) changed.push(`web-features dates it ${longDate(date)}, not ${month}.`);
    else if (level === 'low' && s.baseline === 'high') refresh.push(`Still true, and it has been Baseline widely available since ${longDate(s.baseline_high_date)}.`);
  }
  if (changed.length) return { verdict: 'changed', notes: changed };
  return { verdict: refresh.length ? 'refresh' : 'ok', notes: refresh };
}

export async function webFeatures(file) {
  if (file) return { version: 'local file', data: JSON.parse(await readFile(file, 'utf8')) };
  const { version } = await (await fetch('https://registry.npmjs.org/web-features/latest')).json();
  const res = await fetch(`https://unpkg.com/web-features@${version}/data.json`);
  if (!res.ok) throw new Error(`web-features ${version}: HTTP ${res.status}`);
  return { version, data: await res.json() };
}
