import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const WINDOW = 200_000;
const PINNED = 'Budget must stay under £2,000, and the venue must be step-free.';
const TOPICS = ['venues', 'catering', 'dates', 'travel', 'speakers', 'AV kit', 'name badges', 'dietary needs', 'invites', 'agenda'];
const est = (chars) => Math.round(chars / 4);

function setup(vp, mode) {
  vp._run = Symbol();
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A long planning chat about a team offsite. Your first message: "${PINNED}"</p>
    <button type="button" data-play style="${BTN}font-weight:600;margin-top:8px;">Play a long session</button>
    <div data-meter style="margin-top:8px;min-height:44px;font-size:13px;"></div>
    <ol data-msgs tabindex="0" aria-label="Messages" style="margin:4px 0 0;padding-inline-start:20px;font-size:12.5px;line-height:1.6;max-height:150px;overflow:auto;"></ol>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);

  $('[data-play]').addEventListener('click', (e) => {
    e.currentTarget.disabled = true;
    const run = (vp._run = Symbol());
    const msgs = [{ text: PINNED, tokens: est(PINNED.length), pinned: true }];
    let summary = null;
    let warnings = 0;
    let turn = 0;
    const used = () => msgs.reduce((a, m) => a + m.tokens, 0) + (summary?.tokens ?? 0);
    const draw = () => {
      const pct = used() / WINDOW;
      if (!fixed) {
        const hot = pct > 0.5;
        if (hot) warnings += 1;
        $('[data-meter]').innerHTML = `<div style="display:flex;justify-content:space-between;"><span style="color:${hot ? BAD : 'inherit'};font-weight:${hot ? 700 : 400};">${hot ? '⚠ ' : ''}${used().toLocaleString('en-GB')} / ${WINDOW.toLocaleString('en-GB')} tokens (${Math.round(pct * 100)}%)</span></div><div style="height:8px;background:var(--casebook-border);border-radius:4px;"><div style="height:100%;width:${Math.min(100, pct * 100)}%;background:${hot ? BAD : 'var(--casebook-ink)'};border-radius:4px;"></div></div>`;
      } else if (pct > 0.7) {
        const left = Math.max(0, Math.floor((WINDOW * 0.95 - used()) / 6000));
        $('[data-meter]').innerHTML = `<span>Room for about ${left} more long messages. Older messages will be summarised when space runs out; your pinned note stays.</span>`;
      }
      $('[data-msgs]').innerHTML = `${summary ? `<li><em>Summary of ${summary.count} earlier messages</em></li>` : ''}${msgs.map((m) => `<li>${m.pinned ? '📌 ' : ''}${m.text}</li>`).join('')}`;
      $('[data-msgs]').scrollTop = 1e6;
    };
    const step = () => {
      if (vp._run !== run) return;
      turn += 1;
      const topic = TOPICS[turn % TOPICS.length];
      msgs.push({ text: `Turn ${turn}: options for ${topic}, with links and notes`, tokens: 5200 + (turn % 5) * 900 });
      if (used() > WINDOW) {
        if (fixed) {
          const old = msgs.filter((m) => !m.pinned).slice(0, Math.ceil(msgs.length * 0.4));
          summary = { count: (summary?.count ?? 0) + old.length, tokens: 1500 };
          for (const m of old) msgs.splice(msgs.indexOf(m), 1);
        } else {
          while (used() > WINDOW) msgs.shift();
        }
      }
      draw();
      if (turn < 46) { setTimeout(step, PRM ? 0 : 70); return; }
      const kept = msgs.some((m) => m.pinned);
      $('[data-out]').innerHTML = kept
        ? `<strong style="color:${OK};">After ${turn} turns, the assistant still has your rule:</strong> "${PINNED}" It recommends the £1,850 step-free venue. The meter stayed hidden until 70% and spoke in messages, not tokens.`
        : `<strong style="color:${BAD};">After ${turn} turns, your first message was dropped</strong> to make room, with no notice. The assistant now recommends a £2,400 venue with stairs. Meanwhile the meter showed a red warning on ${warnings} turns.`;
    };
    draw();
    step();
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
