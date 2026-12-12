import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const WINDOW = 8;
const FACTS = {
  2: 'Remember: my dog is called Biscuit.',
  4: "Remember: I'm allergic to peanuts.",
  7: 'Remember: the party is on 14 March.',
  11: 'Remember: the budget is £300.',
  26: 'Remember: the venue is the Old Mill.',
};
const FILLER = ['Any ideas for games?', 'What about music?', 'Should I send invites by email?', 'How many chairs per table?', 'Is a raffle a good idea?', 'What time should it end?', 'Do I need a cake stand?'];
const TURNS = Array.from({ length: 30 }, (_, i) => FACTS[i + 1] ?? FILLER[i % FILLER.length]);
const QUIZ = [['What is the dog called?', 'Biscuit'], ['What is the allergy?', 'peanuts'], ['When is the party?', '14 March'], ['What is the budget?', '£300'], ['Where is the venue?', 'Old Mill']];
const tokens = (texts) => Math.round(texts.join(' ').length / 4);

// ponytail: rule-based summariser keeps "Remember:" lines; a real one is a model call
const summarise = (turns) => turns.filter((t) => t.startsWith('Remember:')).map((t) => t.slice(10));

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A 30-message chat planning a birthday party. Five messages state facts the assistant should keep. The assistant only sees ${fixed ? `a summary of older messages plus the last ${WINDOW}` : `the last ${WINDOW} messages`}.</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run the chat, then quiz it</button>
    <div data-memory style="margin-top:8px;font-size:12.5px;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);

  const quiz = (context) => {
    const text = context.join(' ');
    const results = QUIZ.map(([q, a]) => [q, a, text.includes(a)]);
    const right = results.filter((r) => r[2]).length;
    $('[data-out]').innerHTML = `${results.map(([q, a, ok]) => `${ok ? `<span style="color:${OK};">✓</span>` : `<span style="color:${BAD};">✕</span>`} ${q} ${ok ? a : "Doesn't know."}`).join('<br>')}<br><strong style="color:${right === 5 ? OK : BAD};">${right} of 5 right</strong>, using about ${tokens(context)} tokens of context (the full chat is about ${tokens(TURNS)}).`;
  };

  $('[data-run]').addEventListener('click', () => {
    const recent = TURNS.slice(-WINDOW);
    if (!fixed) {
      $('[data-memory]').innerHTML = `<details><summary>What the assistant sees (${WINDOW} messages)</summary><ol start="${TURNS.length - WINDOW + 1}" style="margin:4px 0;padding-inline-start:24px;">${recent.map((t) => `<li>${t}</li>`).join('')}</ol></details>`;
      quiz(recent);
      return;
    }
    const memory = summarise(TURNS.slice(0, -WINDOW));
    const draw = () => {
      $('[data-memory]').innerHTML = `<strong>What I remember</strong> <span style="font-size:12px;">(you can remove anything)</span><ul data-facts style="margin:4px 0;padding-inline-start:18px;">${memory.map((f, i) => `<li>${f} <button type="button" data-forget="${i}" aria-label="Forget: ${f}" style="${BTN}min-height:28px;padding:2px 8px;font-size:12px;">Forget</button></li>`).join('')}</ul><details><summary>Plus the last ${WINDOW} messages</summary><ol start="${TURNS.length - WINDOW + 1}" style="margin:4px 0;padding-inline-start:24px;">${recent.map((t) => `<li>${t}</li>`).join('')}</ol></details>`;
      vp.querySelectorAll('[data-forget]').forEach((b) => b.addEventListener('click', () => { memory.splice(+b.dataset.forget, 1); draw(); quiz([...memory, ...recent]); }));
    };
    draw();
    quiz([...memory, ...recent]);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
