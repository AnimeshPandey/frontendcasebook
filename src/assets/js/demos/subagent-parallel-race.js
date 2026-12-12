import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const AGENTS = ['Docs', 'Code', 'Issues'];
const QUESTIONS = [
  { q: 'How does our date picker handle time zones?', delays: [1400, 1900, 2300], topic: 'date picker time zones' },
  { q: 'Which pages still fail the colour contrast check?', delays: [400, 650, 900], topic: 'colour contrast failures' },
];
const ASK_GAP = 300;

function setup(vp, mode) {
  vp._run = Symbol();
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Each question fans out to three subagents: Docs, Code and Issues. You ask one question, then change your mind ${ASK_GAP} ms later.</p>
    <button type="button" data-ask style="${BTN}font-weight:600;margin-top:8px;">Ask two questions quickly</button>
    <div data-q style="margin-top:8px;font-size:13px;font-weight:600;"></div>
    <dl data-results style="margin:4px 0 0;display:grid;grid-template-columns:auto 1fr;gap:2px 8px;font-size:12.5px;"></dl>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);

  $('[data-ask]').addEventListener('click', () => {
    const page = (vp._run = Symbol());
    const results = {};
    let current = null;
    let stale = 0;
    let cancelled = 0;
    let finished = 0;
    const draw = () => {
      $('[data-results]').innerHTML = AGENTS.map((a) => `<dt style="font-weight:600;">${a}</dt><dd style="margin:0;">${results[a] ?? '…'}</dd>`).join('');
    };
    const ask = (i) => {
      const { q, delays, topic } = QUESTIONS[i];
      if (fixed && current) { cancelled += current.pending; current.ctrl.abort(); }
      const run = { id: i, ctrl: new AbortController(), pending: AGENTS.length };
      current = run;
      $('[data-q]').textContent = `Question: ${q}`;
      if (fixed) AGENTS.forEach((a) => delete results[a]);
      draw();
      AGENTS.forEach((agent, k) => {
        const timer = setTimeout(() => {
          if (vp._run !== page) return;
          run.pending -= 1;
          finished += 1;
          if (fixed && run !== current) return;
          if (run !== current) stale += 1;
          results[agent] = `Findings on ${topic}`;
          draw();
          if (finished === QUESTIONS.length * AGENTS.length - cancelled) report();
        }, delays[k]);
        run.ctrl.signal.addEventListener('abort', () => clearTimeout(timer));
      });
    };
    const report = () => {
      const wrong = AGENTS.filter((a) => !results[a]?.includes(QUESTIONS[1].topic)).length;
      $('[data-out]').innerHTML = wrong
        ? `<strong style="color:${BAD};">${wrong} of 3 answers under your new question are about the old one.</strong> The first question's slower subagents finished last and wrote over the new results: ${stale} stale writes.`
        : `<strong style="color:${OK};">All 3 answers match your new question.</strong> Asking again cancelled ${cancelled} subagents still working on the old one, and results are only accepted from the current run.`;
    };
    ask(0);
    setTimeout(() => { if (vp._run === page) ask(1); }, ASK_GAP);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
