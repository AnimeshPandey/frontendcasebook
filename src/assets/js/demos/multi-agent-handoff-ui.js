import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const USER_FACTS = { order: 'A-1042', email: 'sam@example.com', issue: 'charged twice' };
const ASK = { order: "What's your order number?", email: 'What email is on the account?', issue: 'What can I help with today?' };
const ANSWER = { order: 'A-1042, as I said.', email: 'sam@example.com', issue: 'I was charged twice for order A-1042.' };
const AGENTS = [
  { name: 'Triage', needs: ['issue'], done: 'Thanks. Billing can look at the charges.' },
  { name: 'Billing', needs: ['order', 'email'], done: 'I see two charges of £38 on A-1042. Refunds will return one of them.' },
  { name: 'Refunds', needs: ['order', 'issue'], done: '£38 is on its way back to your card. It takes 3 to 5 working days.' },
];

function conversation(fixed) {
  const lines = [{ who: 'You', text: 'Hi, I was charged twice for order A-1042. My email is sam@example.com.' }];
  let context = { ...USER_FACTS };
  let asks = 0;
  AGENTS.forEach((agent, i) => {
    if (i > 0) {
      const passed = fixed ? context : {};
      lines.push({ handoff: `${AGENTS[i - 1].name} → ${agent.name}`, passed });
      context = { ...passed };
    }
    for (const need of agent.needs) {
      if (context[need]) continue;
      asks += 1;
      lines.push({ who: fixed ? agent.name : 'Assistant', text: ASK[need] });
      lines.push({ who: 'You', text: ANSWER[need] });
      context[need] = USER_FACTS[need];
    }
    lines.push({ who: fixed ? agent.name : 'Assistant', text: agent.done });
  });
  return { lines, asks };
}

function setup(vp, mode) {
  vp._run = Symbol();
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A support chat runs on three agents: Triage, Billing and Refunds. Each one hands the customer to the next.</p>
    <button type="button" data-play style="${BTN}font-weight:600;margin-top:8px;">Play the conversation</button>
    <ol data-chat style="list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px;font-size:12.5px;line-height:1.5;"></ol>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);

  $('[data-play]').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    const run = (vp._run = Symbol());
    const { lines, asks } = conversation(fixed);
    for (const line of lines) {
      if (!PRM) await new Promise((ok) => setTimeout(ok, 380));
      if (vp._run !== run) return;
      const li = document.createElement('li');
      if (line.handoff) {
        if (!fixed) continue;
        const keys = Object.entries(line.passed).map(([k, v]) => `${k}: ${v}`).join(', ');
        li.innerHTML = `<details style="font-size:12px;border-block:1px dashed var(--casebook-border);padding:2px 0;"><summary>Handed to ${line.handoff.split(' → ')[1]}, with the details you gave</summary>${keys}</details>`;
      } else {
        const you = line.who === 'You';
        li.style.cssText = `justify-self:${you ? 'end' : 'start'};max-width:85%;padding:4px 8px;border-radius:8px;border:1px solid var(--casebook-border);${you ? 'background:var(--casebook-border);' : ''}`;
        li.innerHTML = `<strong style="font-size:11px;display:block;">${line.who}</strong>${line.text}`;
      }
      $('[data-chat]').append(li);
    }
    $('[data-out]').innerHTML = asks
      ? `<strong style="color:${BAD};">You were asked ${asks} times for things you'd already said.</strong> Each handoff passed on only the last message, and every agent spoke as "Assistant", so the restart looked like one confused bot.`
      : `<strong style="color:${OK};">No repeated questions.</strong> Each handoff passed the order, email and issue, labelled where it happened, and each agent says who it is.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
