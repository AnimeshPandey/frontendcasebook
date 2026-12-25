import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// The book's model from chapter 106, unchanged, so the counts match its table.
export function mulberry32(seed = 42) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

const WORDS = 'revenue churn renewal contract region quarter budget forecast pipeline hiring launch pricing discount margin vendor audit policy incident outage roadmap'.split(' ');
const sourceText = (rng) =>
  Array.from({ length: 80 }, (_, i) => (i % 7 === 3 ? (rng.next() < 0.5 ? `${rng.int(2, 99)}%` : `${rng.int(10, 999)}`) : WORDS[rng.int(0, WORDS.length - 1)])).join(' ');

// Shares: exact, reformatted, paraphrased, wrong source, wrong number, invented, source not provided.
export const KINDS = [0.62, 0.1, 0.04, 0.08, 0.06, 0.05, 0.05];

export function answers(rng, n) {
  return Array.from({ length: n }, () => {
    const sources = Array.from({ length: 5 }, () => sourceText(rng));
    const sentences = Array.from({ length: rng.int(4, 8) }, () => {
      const s = rng.int(0, 4);
      const words = sources[s].split(' ');
      const start = rng.int(0, words.length - 12);
      const span = words.slice(start, start + rng.int(8, 12));
      const quote = span.join(' ');
      const number = span.find((w) => /\d/.test(w)) ?? '0';
      let roll = rng.next();
      let kind = 0;
      while (kind < KINDS.length - 1 && roll >= KINDS[kind]) roll -= KINDS[kind++];
      const stated = kind === 4 ? number.replace(/\d+/, (d) => String(Number(d) + 1)) : number;
      const cite =
        kind === 1 ? { source: s, quote: quote.toUpperCase().replace(/ /g, '  ') }
        : kind === 2 ? { source: s, quote: span.map((w, i) => (i === 1 ? 'about' : w)).join(' ') }
        : kind === 3 ? { source: (s + 1) % 5, quote }
        : kind === 5 ? { source: s, quote: [...span].reverse().join(' ') }
        : kind === 6 ? { source: 5 + rng.int(0, 4), quote }
        : { source: s, quote };
      return { text: `The ${span[0]} figure was ${stated} for this ${span.at(-1)}.`, citations: [cite], supported: kind <= 2 };
    });
    return { sources, sentences };
  });
}

export const normalise = (s) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
export const numbersIn = (s) => s.match(/\b\d+(?:\.\d+)?%?/g) ?? [];

export const VERIFY = ['trust every citation', 'the cited source was in the context', 'the quote appears exactly in the cited source', "the normalised quote is in the source and holds the sentence's numbers"];

export function passes(a, sentence, how) {
  return sentence.citations.some(({ source, quote }) => {
    const doc = a.sources[source];
    if (how === VERIFY[0]) return true;
    if (doc === undefined) return false;
    if (how === VERIFY[1]) return true;
    if (how === VERIFY[2]) return doc.includes(quote);
    const q = normalise(quote);
    return normalise(doc).includes(q) && numbersIn(sentence.text).every((n) => numbersIn(q).includes(n));
  });
}

export function verify(as, how) {
  let missed = 0;
  let falseAlarms = 0;
  let total = 0;
  for (const a of as)
    for (const s of a.sentences) {
      total++;
      const ok = passes(a, s, how);
      if (ok && !s.supported) missed++;
      if (!ok && s.supported) falseAlarms++;
    }
  return { missedPer1000: (missed / total) * 1_000, falseAlarmsPer1000: (falseAlarms / total) * 1_000, sentences: total };
}

let cached;
export const bookAnswers = () => (cached ??= answers(mulberry32(1063), 2_000));

// Zofia's answer: one sentence for six of the model's seven kinds of citation.
export const TITLES = ['Q3 renewals report', 'Pricing memo', 'FY27 plan'];
export const ZOFIA = {
  sources: [
    'Q3 renewals report. 41% of contracts due in Q3 were renewed. Churn rose to 9% in the EMEA region. The ‘Annual Plus’ discount ended on 30 September. Renewals in APAC were flat against Q2.',
    'Pricing memo. From 1 October, the Annual Plus discount is replaced by a 10% loyalty credit.',
  ],
  sentences: [
    { text: 'Renewals reached 42% of the contracts due in Q3.', citations: [{ source: 0, quote: '41% of contracts due in Q3 were renewed' }], supported: false, kind: 'a real quote, and the sentence changed its number' },
    { text: 'Churn rose to 9% in EMEA.', citations: [{ source: 0, quote: 'Churn rose to 9% in the EMEA region' }], supported: true, kind: 'quoted exactly' },
    { text: 'The Annual Plus discount ended on 30 September.', citations: [{ source: 0, quote: "the 'Annual Plus' discount ended on 30 September" }], supported: true, kind: 'quoted with straight quotes and a small t' },
    { text: 'It was replaced by a 10% loyalty credit.', citations: [{ source: 0, quote: 'the Annual Plus discount is replaced by a 10% loyalty credit' }], supported: false, kind: 'a real quote from the pricing memo, credited to the report' },
    { text: 'APAC renewals held steady.', citations: [{ source: 0, quote: 'Renewals in APAC were roughly flat' }], supported: true, kind: 'a paraphrase of the report' },
    { text: 'The renewal target for Q4 is 45%.', citations: [{ source: 2, quote: 'Q4 renewal target: 45%' }], supported: false, kind: 'cites a plan the model was never given' },
  ],
};

export function problem(a, sentence) {
  const { source, quote } = sentence.citations[0];
  const doc = a.sources[source];
  if (doc === undefined) return 'the model was never given this document';
  const q = normalise(quote);
  if (!normalise(doc).includes(q)) return 'the quote is not in this document';
  const missing = numbersIn(sentence.text).filter((x) => !numbersIn(q).includes(x));
  return missing.length ? `${missing.join(', ')} is not in the quote` : '';
}

const n = (x) => x.toLocaleString('en-US');
const per = (x) => x.toFixed(1);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function sample(fixed) {
  const how = fixed ? VERIFY[3] : VERIFY[0];
  const rows = ZOFIA.sentences.map((s) => {
    const ok = passes(ZOFIA, s, how);
    const shown = fixed ? (ok ? 'Verified' : `Unverified, ${problem(ZOFIA, s)}`) : 'Cited';
    const tone = ok === s.supported ? 'ok' : ok ? 'bad' : 'warn';
    const title = TITLES[s.citations[0].source];
    return `<li class="dk-p-6-0 dk-border-t">${s.text}<br><span class="dk-fs-12">${title}: ${status(shown, tone)}</span><br><span class="dk-fs-12 dk-muted">Quote: “${s.citations[0].quote}”. ${s.supported ? 'Supports the sentence' : 'Does not support the sentence'}: ${s.kind}.</span></li>`;
  }).join('');
  const shown = ZOFIA.sentences.filter((s) => passes(ZOFIA, s, how));
  const wrong = shown.filter((s) => !s.supported).length;
  const flagged = ZOFIA.sentences.filter((s) => !passes(ZOFIA, s, how) && s.supported).length;
  const total = ZOFIA.sentences.length;
  const line = fixed
    ? `${status(`${shown.length} of ${total} sentences verified, ${total - shown.length} marked unverified.`, 'ok')} ${total - shown.length - flagged} of those are not supported by their quote, and ${flagged} is supported but paraphrased. The 42% is caught.`
    : `${status(`${shown.length} of ${total} sentences shown as cited, and ${wrong} of them are not supported by their quote.`, 'bad')} One is the 42% that went into the board pack.`;
  return { line, list: `<ul class="dk-list-none dk-m-t8 dk-p-0 dk-break">${rows}</ul>` };
}

function batch(fixed) {
  const r = verify(bookAnswers(), fixed ? VERIFY[3] : VERIFY[0]);
  const head = `${per(r.missedPer1000)} of every 1,000 sentences were shown as cited without support.`;
  return fixed
    ? `${status(head, 'ok')} ${per(r.falseAlarmsPer1000)} of every 1,000 were supported and still marked unverified: the paraphrased quotes. The run: 2,000 answers, ${n(r.sentences)} sentences.`
    : `${status(head, 'bad')} No supported sentence was flagged (${per(r.falseAlarmsPer1000)} per 1,000), because nothing was checked. The run: 2,000 answers, ${n(r.sentences)} sentences.`;
}

function compare(fixed) {
  const rs = VERIFY.map((how) => verify(bookAnswers(), how));
  const max = Math.max(...rs.flatMap((r) => [r.missedPer1000, r.falseAlarmsPer1000]));
  const bar = (v, cls) => `<div class="dk-h-8 dk-r-2 dk-bg-surface-2 dk-overflow-hidden dk-mt-2" aria-hidden="true"><div class="dk-h-8 ${cls} dk-bg-currentcolor" data-w="${(100 * v) / max}"></div></div>`;
  const items = VERIFY.map((how, i) => {
    const here = how === (fixed ? VERIFY[3] : VERIFY[0]);
    return `<li class="dk-p-6-0 dk-border-t"><span class="dk-block${here ? ' dk-fw-600' : ''}">${cap(how)}${here ? ' (this version)' : ''}</span>
      <span class="dk-block dk-fs-12 dk-mt-4">Shown as cited without support: ${per(rs[i].missedPer1000)} per 1,000</span>${bar(rs[i].missedPer1000, 'dk-bad')}
      <span class="dk-block dk-fs-12 dk-mt-4">Supported but flagged: ${per(rs[i].falseAlarmsPer1000)} per 1,000</span>${bar(rs[i].falseAlarmsPer1000, 'dk-warn')}</li>`;
  }).join('');
  return {
    line: `Compared the four checks on the same 2,000 answers. Matching the quote exactly still showed ${per(rs[2].missedPer1000)} per 1,000 as cited without support, and flagged ${per(rs[2].falseAlarmsPer1000)} supported ones.`,
    list: `<ul class="dk-list-none dk-m-t8 dk-p-0 dk-break">${items}</ul>
      <p class="dk-m-t8 dk-fs-12 dk-muted">The book's model: answers of 4 to 8 sentences with one cited quote each. 24% of citations do not support their sentence, and 14% support it but are reformatted or paraphrased.</p>`,
  };
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Zofia asks the company assistant how renewals went in Q3. ${fixed
      ? 'The answer panel checks each citation before it shows it: the model must have been given the document, the quote must be in it once case, spaces and curly quotes are evened out, and every number in the sentence must be in the quote.'
      : 'The answer panel shows every citation the model attached, next to its sentence, and opens nothing.'}</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn("Show Zofia's answer", 'data-run', true)}${btn('Check 2,000 answers', 'data-batch')}${btn('Compare the four checks', 'data-compare')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const detail = vp.querySelector('[data-detail]');
  const show = ({ line, list = '' }) => {
    out.innerHTML = line;
    detail.innerHTML = list;
    for (const el of detail.querySelectorAll('[data-w]')) el.style.width = `${el.dataset.w}%`;
  };
  vp.querySelector('[data-run]').addEventListener('click', () => show(sample(fixed)));
  vp.querySelector('[data-batch]').addEventListener('click', () => show({ line: batch(fixed) }));
  vp.querySelector('[data-compare]').addEventListener('click', () => show(compare(fixed)));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
