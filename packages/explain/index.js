import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { basename } from 'node:path';
import { explain as lighthouse } from './lib/lighthouse.mjs';
import { explain as axe } from './lib/axe.mjs';
import { explainHar, TEXT as HAR } from './lib/har.mjs';
import { explainHeaders } from './lib/headers.mjs';
import { explainBundle, modelOf, overBudget, DEFAULT_KB, TEXT as BUNDLE } from './lib/bundle.mjs';
import { matcher, chainOf, short, FORBID_TEXT, EAGER_TEXT } from './guard.js';
import { explainTrace, TEXT as TRACE } from './lib/trace.mjs';
import { createLog } from './lib/logs.mjs';
import { prepare, lookup } from './lib/errors.mjs';

const CASES = JSON.parse(readFileSync(new URL('./lib/cases.json', import.meta.url), 'utf8'));
const ATLAS = prepare({ groups: CASES.errors });
export const caseUrl = (slug) => (slug ? `https://frontendcasebook.com/${slug}/` : null);
const plain = (s = '') => s.replace(/\s*\[Learn more[^\]]*\]\([^)]+\)\.?/gi, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/`/g, '').trim();
const label = (x) => (/^\d+$/.test(x.name) ? `Chunk ${x.name}` : x.name ?? x.origin ?? x.url ?? x.path ?? x.short);
const names = (items = []) => items.slice(0, 5).map(label).filter(Boolean);
const finding = (tool, id, text, { slug, ...extra } = {}) => ({ tool, id, level: 'fix', ...text, ...extra, case: caseUrl(CASES[tool]?.[id] ?? slug) });

export function kindOf(text) {
  let j;
  try { j = JSON.parse(text); } catch { return /^HTTP\/[\d.]+ \d{3}/m.test(text.slice(0, 2000)) ? 'headers' : 'logs'; }
  if (j?.lighthouseVersion) return 'lighthouse';
  if (j?.log?.entries) return 'har';
  if ((Array.isArray(j) ? j[0] : j)?.testEngine?.name === 'axe-core') return 'axe';
  if (Array.isArray(j) ? j[0]?.ph !== undefined : Array.isArray(j?.traceEvents)) return 'trace';
  if (j && typeof j === 'object' && ((j.inputs && j.outputs) || (j.nodeParts && j.nodeMetas) || j.modules || j.chunks || j.children)) return 'bundle';
  return 'logs';
}

const READ = {
  lighthouse(text) {
    const r = lighthouse(JSON.parse(text));
    const findings = r.categories.flatMap((c) => c.findings.map((f) => finding('lighthouse', f.id, { title: f.title, why: plain(f.description) }, { detail: f.displayValue || undefined, docs: f.docs })));
    return { summary: `Lighthouse ${r.version}, ${r.formFactor}, ${r.url}: ${r.categories.map((c) => `${c.title} ${Math.round((c.score ?? 0) * 100)}`).join(', ')}`, findings };
  },
  axe(text) {
    const r = axe(JSON.parse(text));
    const findings = r.violations.map((v) => finding('axe', v.id, { title: v.help, why: plain(v.description) }, { detail: `${v.count} ${v.count === 1 ? 'element' : 'elements'}, ${v.impact}`, docs: v.helpUrl }));
    return { summary: `${r.engine}, ${r.pages.length} ${r.pages.length === 1 ? 'page' : 'pages'}`, findings };
  },
  har(text) {
    const r = explainHar(JSON.parse(text));
    const findings = r.findings.map((f) => finding('har', f.id, { title: HAR[f.id][0], why: HAR[f.id][1] }, { level: f.id === 'sensitive' ? 'note' : 'fix', detail: `${f.count} ${f.count === 1 ? 'request' : 'requests'}`, items: f.examples.slice(0, 5).map((x) => `${x.method} ${x.status} ${x.url}`) }));
    return { summary: `HAR, ${r.requests} requests`, findings };
  },
  headers(text) {
    const r = explainHeaders(text);
    return { summary: `Headers, status ${r.status ?? 'unknown'}`, findings: r.findings.map((f) => finding('headers', f.id, { title: plain(f.title), why: plain(f.why), fix: plain(f.fix) }, { level: f.level })) };
  },
  bundle(text, { budget = DEFAULT_KB, forbid = [], eagerKb } = {}) {
    const r = explainBundle(text);
    const big = overBudget(r.chunks, budget);
    const list = [...(big.length ? [{ id: 'big-chunk', items: big }] : []), ...r.findings.filter((f) => f.id !== 'big-chunk')];
    const findings = list.map((f) => finding('bundle', f.id, BUNDLE[f.id](f, budget), { items: names(f.items) }));
    return { summary: `${r.tool}, ${r.chunkCount} chunks, ${r.moduleCount} modules`, findings: [...guard(text, r, forbid, eagerKb), ...findings] };
  },
  trace(text) {
    const r = explainTrace(JSON.parse(text));
    return { summary: `Chrome trace, ${Math.round(r.span)} ms`, findings: r.findings.map((f) => finding('trace', f.id, TRACE[f.id](f.id === 'lcp' ? f.items : f, r))) };
  },
  logs(text) {
    const log = createLog({ signatures: CASES.signatures });
    for (const line of text.split(/\r?\n/)) if (line) log.add(line);
    const r = log.result();
    const groups = r.groups.map((g) => {
      const first = (g.samples[0]?.text ?? '').split('\n')[0];
      const hit = g.slug ? null : identify(first);
      return { g, first, hit, slug: g.slug || hit?.slug };
    }).filter((x) => x.slug || x.g.level === 'error').slice(0, 20);
    return {
      summary: `Logs, ${r.lines} lines, ${r.groups.length} distinct messages`,
      findings: groups.map(({ g, first, hit, slug }) => ({
        tool: 'logs', id: slug || 'error', level: slug ? 'fix' : 'note', title: first.slice(0, 160),
        why: `Seen ${g.count} ${g.count === 1 ? 'time' : 'times'} (${g.level}).${hit ? ` ${hit.engine} wording; ${hit.also.map((a) => `${a.browser} says "${a.text}"`).join(', ')}.` : ''}`,
        ...(hit && { engine: hit.engine, also: hit.also }),
        case: caseUrl(slug),
      })),
    };
  },
};

function guard(text, r, forbid, eagerKb) {
  const out = [];
  if (forbid.length) {
    const { m } = modelOf(text);
    const match = matcher(forbid);
    const hits = new Map();
    for (const x of m.modules.values()) {
      const p = !x.removed && x.chunks.size && match(x.path);
      if (p) hits.set(p, [...(hits.get(p) ?? []), x]);
    }
    for (const [p, mods] of hits) {
      const chain = chainOf(mods[0].path, (id) => [...(m.modules.get(id)?.importers ?? [])]).map(short).join(' → ');
      out.push(finding('bundle', 'forbidden', FORBID_TEXT(p, mods.length), { fails: true, slug: 'bundle-analyzer-chunk', items: [`Imported through: ${chain}`, ...mods.slice(0, 4).map((x) => short(x.path))] }));
    }
  }
  if (eagerKb) {
    const initial = r.chunks.filter((c) => c.initial);
    const gz = initial.length > 0 && initial.every((c) => c.gzip != null);
    const kb = Math.round(initial.reduce((n, c) => n + (gz ? c.gzip : c.bytes), 0) / 1024);
    if (kb > eagerKb) out.push(finding('bundle', 'eager-budget', EAGER_TEXT(kb, eagerKb, gz), { fails: true, slug: 'bundle-budget-ci-gate', items: names(initial) }));
  }
  return out;
}

export function identify(message) {
  const r = lookup(message, ATLAS).results.find((x) => x.tier === 'message');
  if (!r) return null;
  const seen = new Set([r.browser]);
  const also = CASES.errors.filter((g) => g.slug === r.slug).flatMap((g) => g.messages)
    .filter((m) => !seen.has(m.browser) && seen.add(m.browser)).map(({ browser, text }) => ({ browser, text: text.replaceAll('{}', '…') }));
  return { slug: r.slug, case: caseUrl(r.slug), engine: r.browser, template: r.template, source: r.source, sourceUrl: r.sourceUrl, also };
}

// ponytail: files are read whole; stream logs through openAsBlob if multi-GB files matter
export function explainText(text, { name = 'input', kind = kindOf(text), ...opts } = {}) {
  return { file: name, kind, ...READ[kind](text, opts) };
}

export function explainFile(path, opts) {
  const buf = readFileSync(path);
  const text = (buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf) : buf).toString('utf8');
  return explainText(text, { name: basename(path), ...opts });
}

export async function explainUrl(url, opts) {
  const res = await fetch(url, { method: 'HEAD', redirect: 'manual' });
  const lines = [`HTTP/1.1 ${res.status} ${res.statusText}`, ...[...res.headers].map(([k, v]) => `${k}: ${v}`)];
  return explainText(lines.join('\n'), { name: url, kind: 'headers', ...opts });
}
