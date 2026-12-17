import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
export const STEPS = [
  { name: 'Find two leads' },
  { name: "Draft Ana's email" },
  { name: 'Email Ana', effect: true },
  { name: 'Log Ana in the CRM', effect: true },
  { name: "Draft Ben's email" },
  { name: 'Email Ben', effect: true },
  { name: 'Log Ben in the CRM', effect: true },
  { name: 'Write the summary' },
];
const CRASH_AFTER = 5;

// crash: { step, saved } stops the first attempt after that step, before or after its journal entry is written.
export function runAgent(durable, crash) {
  const journal = new Set();
  const seenKeys = new Set();
  const times = STEPS.map(() => 0);
  const effects = STEPS.map(() => 0);
  const attempt = (mayCrash) => {
    for (let i = 0; i < STEPS.length; i++) {
      if (durable && journal.has(i)) continue;
      times[i]++;
      if (STEPS[i].effect) {
        const key = `run-7:${i}`;
        if (!durable || !seenKeys.has(key)) { effects[i]++; seenKeys.add(key); }
      }
      if (mayCrash && crash.step === i && !crash.saved) return false;
      journal.add(i);
      if (mayCrash && crash.step === i) return false;
    }
    return true;
  };
  if (!attempt(true)) attempt(false);
  return { times, effects, redone: times.reduce((n, t) => n + t - 1, 0), twice: effects.filter((n) => n > 1).length };
}

export function everyCrash(durable) {
  const runs = STEPS.flatMap((_, step) => [false, true].map((saved) => runAgent(durable, { step, saved })));
  return { total: runs.length, bad: runs.filter((r) => r.twice > 0).length, redone: runs.reduce((n, r) => n + r.redone, 0) / runs.length };
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A sales agent writes to two leads in ${STEPS.length} steps. The server restarts for a deploy just after Ben's email goes out, before the run can save that it did. ${fixed ? 'A journal records each finished step, and every email and CRM entry carries a key, so the service ignores a repeat.' : 'The run then starts again from the top.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run it through a restart</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = runAgent(fixed, { step: CRASH_AFTER, saved: false });
    const all = everyCrash(fixed);
    const label = (s, i) => {
      if (s.effect && r.effects[i] > 1) return [`done twice`, BAD];
      if (r.times[i] > 1) return [s.effect ? 'sent again, ignored' : 'redone', 'inherit'];
      return ['once', OK];
    };
    vp.querySelector('[data-out]').innerHTML = `
      <ol style="margin:0;padding-left:1.5rem;display:grid;gap:2px;">${STEPS.map((s, i) => { const [t, c] = label(s, i); return `<li><span style="display:flex;justify-content:space-between;gap:8px;"><span>${s.name}</span><span style="color:${c};">${t}</span></span></li>`; }).join('')}</ol>
      <p style="margin:8px 0 0;">${fixed
        ? `<strong style="color:${OK};">Each lead got one email.</strong> The run picked up at the step that was cut off.`
        : `<strong style="color:${BAD};">Ana and Ben both got the same email twice.</strong> Ana's entry is in the CRM twice as well.`}</p>
      <p style="margin:6px 0 0;">Then the demo restarted the server at each of the ${all.total} possible moments, before and after every save: ${all.bad} of ${all.total} runs repeated an email or a CRM entry, and a restart redid ${all.redone.toFixed(1)} steps on average.</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
