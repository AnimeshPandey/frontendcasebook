import { wireToggleDemo, PRM } from './_demo-utils.js';
const WINDOW = 200_000;
const PINNED = 'Budget must stay under £2,000, and the venue must be step-free.';
const TOPICS = ['venues', 'catering', 'dates', 'travel', 'speakers', 'AV kit', 'name badges', 'dietary needs', 'invites', 'agenda'];
const est = (chars) => Math.round(chars / 4);

function setup(vp, mode) {
  vp._run = Symbol();
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">A long planning chat about a team offsite. Your first message: "${PINNED}"</p>
    <button class="dk-btn dk-mt-8" type="button" data-play>Play a long session</button>
    <div class="dk-mt-8 dk-min-h-44 dk-fs-13" data-meter></div>
    <ol class="dk-m-t4 dk-p-is-20 dk-fs-12-5 dk-lh-16 dk-max-h-150 dk-overflow-auto" data-msgs tabindex="0" aria-label="Messages"></ol>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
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
        $('[data-meter]').innerHTML = `<div class="dk-flex dk-between"><span class="${hot ? 'dk-bad' : 'dk-c-inherit'}" style="font-weight:${hot ? 700 : 400};" data-no-mark>${hot ? '⚠︎ ' : ''}${used().toLocaleString('en-GB')} / ${WINDOW.toLocaleString('en-GB')} tokens (${Math.round(pct * 100)}%)</span></div><div class="dk-h-8 dk-bg-border dk-r-4"><div class="dk-h-full ${hot ? 'dk-bg-critical' : 'dk-bg-ink'} dk-r-4" style="width:${Math.min(100,pct * 100)}%;"></div></div>`;
      } else if (pct > 0.7) {
        const left = Math.max(0, Math.floor((WINDOW * 0.95 - used()) / 6000));
        $('[data-meter]').innerHTML = `<span>Room for about ${left} more long messages. Older messages will be summarised when space runs out; your pinned note stays.</span>`;
      }
      $('[data-msgs]').innerHTML = `${summary ? `<li><em>Summary of ${summary.count} earlier messages</em></li>` : ''}${msgs.map((m) => `<li>${m.pinned ? 'Pinned: ' : ''}${m.text}</li>`).join('')}`;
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
        ? `<strong class="dk-ok">After ${turn} turns, the assistant still has your rule:</strong> "${PINNED}" It recommends the £1,850 step-free venue. The meter stayed hidden until 70% and spoke in messages, not tokens.`
        : `<strong class="dk-bad">After ${turn} turns, your first message was dropped</strong> to make room, with no notice. The assistant now recommends a £2,400 venue with stairs. Meanwhile the meter showed a red warning on ${warnings} turns.`;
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
