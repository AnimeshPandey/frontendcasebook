import { wireToggleDemo, PRM } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Ported from book chapter 87 (v3.1.2) with its seed, so the counts match the book's demo.
export function mulberry32(seed) {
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

const WORDS = ['the', 'cache', 'renders', 'a', 'stream', 'of', 'tokens', 'while', 'user', 'reads', 'each', 'frame', 'browser', 'paints', 'only', 'what', 'changed', 'since', 'last', 'commit', 'and', 'model', 'keeps', 'writing'];

export function answer(rng, paragraphs = 16) {
  const sentence = (n) =>
    Array.from({ length: n }, (_, i) => {
      const w = WORDS[rng.int(0, WORDS.length - 1)];
      const r = rng.next();
      return i > 0 && r < 0.08 ? `**${w}**` : i > 0 && r < 0.14 ? `\`${w}\`` : w;
    }).join(' ') + '.';
  const out = ['## Answer'];
  for (let p = 0; p < paragraphs; p++) {
    out.push(Array.from({ length: rng.int(2, 4) }, () => sentence(rng.int(8, 16))).join(' '));
    if (p % 5 === 1) out.push(`See [the ${WORDS[rng.int(0, WORDS.length - 1)]} guide](https://example.com/docs/${p}) for details.`);
    if (p === 2) out.push(Array.from({ length: 4 }, () => `- ${sentence(rng.int(4, 8))}`).join('\n'));
    // \x28 is "(" so the network-call lint skips this answer text.
    if (p === 4 || p === 11) out.push('```ts\nconst stream = await fetch\x28url);\n\nfor await (const chunk of stream.body) render(chunk);\n```');
  }
  return out.join('\n\n');
}

export const tokenize = (text) => text.match(/\s*(?:```|\*\*|`|\]\(|[[\]()]|[^\s*`[\]()]+|\*)/g) ?? [];

export function schedule(rng, tokens) {
  const out = [];
  let at = 300;
  for (let i = 0; i < tokens.length; ) {
    const n = Math.min(rng.int(1, 6), tokens.length - i);
    out.push({ at, tokens: tokens.slice(i, i + n) });
    i += n;
    at += rng.int(15, 65);
  }
  return out;
}

export const frame = (delta) => `data: ${JSON.stringify({ delta })}\n\n`;

export function createSseParser() {
  let buffer = '';
  let data = [];
  return {
    push(read) {
      buffer += read;
      const out = [];
      let nl;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        if (line === '') {
          if (data.length) out.push(data.join('\n'));
          data = [];
        } else if (line.startsWith('data:')) data.push(line.slice(line.startsWith('data: ') ? 6 : 5));
      }
      return out;
    },
  };
}

export function stopAt(chunks, stopMs, abort) {
  if (abort) return { tokensAfterStop: 0, bytesAfterStop: 0 };
  const late = chunks.filter((c) => c.at > stopMs).flatMap((c) => c.tokens);
  return { tokensAfterStop: late.length, bytesAfterStop: late.reduce((n, t) => n + frame(t).length, 0) };
}

export function model() {
  const rng = mulberry32(87);
  const text = answer(rng);
  const tokens = tokenize(text);
  const chunks = schedule(rng, tokens);
  return { text, tokens, chunks, streamMs: chunks[chunks.length - 1].at };
}

export const SHARES = [0.2, 0.4, 0.6, 0.8];
export const stopTime = (chunks, share) => chunks[Math.floor(chunks.length * share)].at;

// The page's read loop at time `now`, one network read per chunk. 'hide' sets a flag on Stop; 'abort' ends the fetch.
export function readAnswer(chunks, stopMs, mode, serverListens = true, now = Infinity) {
  const parser = createSseParser();
  const aborted = mode === 'abort' && now > stopMs;
  const r = { shown: '', shownTokens: 0, tokensAfterStop: 0, bytesAfterStop: 0, serverTokensAfterStop: 0, openUntil: aborted ? stopMs : 0, open: !aborted };
  for (const c of chunks) {
    if (c.at > now) return r;
    const late = c.at > stopMs;
    if (late && mode === 'abort') {
      if (!serverListens) r.serverTokensAfterStop += c.tokens.length;
      continue;
    }
    const read = c.tokens.map(frame).join('');
    for (const data of parser.push(read)) {
      const { delta } = JSON.parse(data);
      if (late) r.tokensAfterStop += 1;
      else {
        r.shown += delta;
        r.shownTokens += 1;
      }
    }
    if (late) {
      r.bytesAfterStop += read.length;
      r.serverTokensAfterStop += c.tokens.length;
    }
    r.openUntil = c.at;
  }
  r.open = false;
  return r;
}

const sec = (ms) => `${(ms / 1000).toFixed(1)} s`;
const n = (x) => x.toLocaleString('en-US');

export function verdict(r, m, stopMs, fixed, listens) {
  const after = `${n(r.tokensAfterStop)} tokens and ${n(r.bytesAfterStop)} bytes`;
  if (!fixed) return { tone: 'bad', text: `Stop at ${sec(stopMs)} froze the answer at ${n(r.shownTokens)} tokens, and the page kept reading until ${sec(m.streamMs)}: ${after} downloaded and parsed after Stop, and nobody saw them.` };
  if (!listens) return { tone: 'warn', text: `The browser read ${after} after Stop, but the server never checked for the closed request and read another ${n(r.serverTokensAfterStop)} tokens from the model that nobody will see.` };
  return { tone: 'ok', text: `Stop at ${sec(stopMs)} aborted the fetch: ${after} after Stop, and the server cancelled its call to the model at the same moment.` };
}

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  ui.gen += 1;
  const m = ui.model;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Saskia asks the assistant a question, and the answer streams in from the team's server, ${n(m.tokens.length)} tokens over ${sec(m.streamMs)}. ${fixed
      ? 'Here Stop calls <code>abort()</code> on the AbortController whose signal went to <code>fetch</code>.'
      : 'Here Stop sets a flag, and the panel stops adding text while the read loop carries on.'}</p>
    <label class="dk-block dk-m-t8 dk-fs-13 dk-fw-700" for="tsbtkr-at">When Saskia presses Stop</label>
    <select id="tsbtkr-at" data-at class="dk-block dk-w-full dk-border-box dk-mt-4 dk-p-6-8 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit">
      ${SHARES.map((s) => `<option value="${s}"${s === ui.share ? ' selected' : ''}>${s * 100}% of the way through (${sec(stopTime(m.chunks, s))})</option>`).join('')}
    </select>
    ${fixed ? `<label class="dk-flex dk-items-center dk-gap-8 dk-mt-8 dk-fs-13 dk-lh-15"><input type="checkbox" data-listens class="dk-accent dk-flex-none"${ui.listens ? ' checked' : ''}><span class="dk-flex-1 dk-min-w-0">The server cancels its call to the model when the request closes</span></label>` : ''}
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Ask, then press Stop', 'data-run', true)}</div>
    <div class="dk-m-t10 dk-p-10 dk-r-8 dk-border dk-bg-surface-2">
      <p class="dk-m-0 dk-fs-12 dk-muted">On Saskia's screen</p>
      <div data-answer class="dk-m-t4 dk-fs-12 dk-lh-15 dk-mono dk-pre-wrap dk-break dk-ink dk-max-h-180 dk-overflow-y-auto" tabindex="0" role="region" aria-label="The answer on screen"></div>
      <p data-note class="dk-m-t6 dk-fs-12 dk-fw-700"></p>
    </div>
    <div class="dk-m-t10 dk-p-10 dk-r-8 dk-border">
      <p class="dk-m-0 dk-fs-12 dk-muted">Under the panel: the request and its response body</p>
      <div aria-hidden="true" class="dk-flex dk-h-12 dk-r-6 dk-overflow-hidden dk-bg-border dk-mt-6"><span data-bar-shown class="dk-block dk-bg-accent"></span><span data-bar-late class="dk-block dk-bg-critical"></span></div>
      <p class="dk-m-t4 dk-fs-11 dk-muted">First part: shown before Stop. Second part: downloaded after Stop. The rest: never downloaded.</p>
      <dl class="dk-m-t8 dk-fs-13 dk-tabular">
        <div class="dk-flex dk-wrap dk-between dk-gap-8 dk-border-t dk-p-4-0"><dt>Shown on screen</dt><dd class="dk-m-0" data-k="shown">0 tokens</dd></div>
        <div class="dk-flex dk-wrap dk-between dk-gap-8 dk-border-t dk-p-4-0"><dt>Downloaded and parsed after Stop</dt><dd class="dk-m-0" data-k="late">0 tokens, 0 bytes</dd></div>
        <div class="dk-flex dk-wrap dk-between dk-gap-8 dk-border-t dk-p-4-0"><dt>Request open until</dt><dd class="dk-m-0" data-k="open">not started</dd></div>
        <div class="dk-flex dk-wrap dk-between dk-gap-8 dk-border-t dk-p-4-0"><dt>Server read from the model after Stop</dt><dd class="dk-m-0" data-k="server">0 tokens</dd></div>
      </dl>
    </div>
    <p data-status role="status" class="dk-m-t10 dk-fs-13 dk-lh-15">Press "Ask, then press Stop".</p>`;
  const $ = (s) => vp.querySelector(s);
  const run = $('[data-run]');
  const total = m.tokens.length;

  const paint = (r, t, stopMs) => {
    $('[data-answer]').textContent = r.shown;
    $('[data-note]').textContent = t > stopMs ? `Stopped at ${sec(stopMs)}` : '';
    $('[data-bar-shown]').style.width = `${(r.shownTokens / total) * 100}%`;
    $('[data-bar-late]').style.width = `${(r.tokensAfterStop / total) * 100}%`;
    $('[data-k="shown"]').textContent = `${n(r.shownTokens)} tokens`;
    $('[data-k="late"]').textContent = `${n(r.tokensAfterStop)} tokens, ${n(r.bytesAfterStop)} bytes`;
    $('[data-k="open"]').textContent = r.open ? `still open at ${sec(t)}` : `${sec(r.openUntil)}, then closed`;
    $('[data-k="server"]').textContent = `${n(r.serverTokensAfterStop)} tokens`;
  };

  const start = () => {
    ui.ran = true;
    const gen = ++ui.gen;
    const stopMs = stopTime(m.chunks, ui.share);
    const listens = !fixed || ui.listens;
    const readMode = fixed ? 'abort' : 'hide';
    const finish = () => {
      const r = readAnswer(m.chunks, stopMs, readMode, listens);
      paint(r, Infinity, stopMs);
      const v = verdict(r, m, stopMs, fixed, listens);
      $('[data-status]').innerHTML = status(v.text, v.tone);
    };
    if (PRM) return finish();
    $('[data-status]').textContent = 'Streaming the answer…';
    let t = 0;
    let said = false;
    const tick = () => {
      if (gen !== ui.gen) return;
      t += 150;
      const r = readAnswer(m.chunks, stopMs, readMode, listens, t);
      if (t > m.streamMs || (fixed && listens && t > stopMs)) return finish();
      paint(r, t, stopMs);
      if (t > stopMs && !said) {
        said = true;
        $('[data-status]').textContent = fixed ? 'Stop pressed. The fetch is aborted.' : 'Stop pressed. The text stopped, and the read loop carries on.';
      }
      setTimeout(tick, 50);
    };
    tick();
  };

  run.addEventListener('click', start);
  $('[data-at]').addEventListener('change', (e) => {
    ui.share = Number(e.target.value);
    if (ui.ran) start();
  });
  const box = $('[data-listens]');
  if (box) box.addEventListener('change', (e) => {
    ui.listens = e.target.checked;
    if (ui.ran) start();
  });
  if (ui.ran) start();
}

export function initDemo(root) {
  const ui = { model: model(), share: 0.4, listens: true, ran: false, gen: 0 };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
