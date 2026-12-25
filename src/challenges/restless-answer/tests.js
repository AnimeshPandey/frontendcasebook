// Answers are found by the `answer` class, which stage 1 keeps.
const PHONE = { width: 375 };
const QUESTION = 'How do I get to Blackmoss Tarn?';
const log = () => document.querySelector('#log');
const answers = () => [...document.querySelectorAll('.answer')];
const answer = () => answers().at(-1) ?? document.createElement('div');
const box = (t) => t.get('textbox', 'Ask about a trail');
const below = () => log().scrollHeight - log().scrollTop - log().clientHeight;
const shown = () => log().innerText.replace(/\s+/g, ' ');
const outsideCode = (el) => {
  const copy = el.cloneNode(true);
  copy.querySelectorAll('pre').forEach((pre) => pre.remove());
  return copy.textContent;
};
const PARTS = [
  'Blackmoss Tarn is a short walk with one steep part, and most people take about two hours there and back.',
  'In mist it is easy to miss the second turn, so bring a map',
  'Leave the road at the stone barn',
  'Turn left at the blue marker post',
  'gate NY 281 042 bridge NY 279 047 tarn NY 274 051',
  'a page of path closures that is worth a look',
  'leave cars at the parking by the farm',
  'A visitor once wrote <img src=x onerror=alert(1)> in the log book',
  'The tarn will still be there next week.',
];

async function ask(t, question) {
  if (question) {
    await t.clear(box(t));
    await t.type(box(t), question);
  }
  await t.click(t.get('button', /^Ask\b/));
}

export default [
  {
    id: 'asked', stage: 1, ...PHONE,
    name: 'The question shows as soon as it is asked',
    async run(t) {
      await ask(t);
      t.ok(t.text(log()).includes(QUESTION), 'the question is in the conversation', { expected: QUESTION, actual: t.text(log()).slice(0, 80) || '(nothing)' });
    },
  },
  {
    id: 'grows', stage: 1, guard: true, ...PHONE,
    name: 'The answer grows while it arrives',
    async run(t) {
      await ask(t);
      await t.tick(500);
      const before = t.text(answer()).length;
      await t.tick(500);
      const after = t.text(answer()).length;
      t.ok(after > before, 'the answer got longer', { expected: `more than ${before} letters`, actual: `${after} letters` });
    },
  },
  {
    id: 'stops', stage: 1, case: 'fetch-race-abort', ...PHONE,
    name: 'Stop ends the answer at once and turns back into Ask, keeping focus',
    async run(t) {
      await ask(t);
      await t.tick(500);
      await t.click(t.get('button', /^Stop\b/));
      const length = t.text(answer()).length;
      await t.tick(2000);
      t.equal(t.text(answer()).length, length, 'letters in the answer two seconds after Stop');
      t.equal(t.agent('start')[0]?.aborted, true, 'the stream was told to stop');
      t.ok(/^Ask\b/.test(t.name(document.activeElement)), 'focus is on the button, which reads Ask again', { expected: 'Ask', actual: t.name(document.activeElement) || document.activeElement.localName });
    },
  },
  {
    id: 'one-at-a-time', stage: 1, ...PHONE,
    name: 'Pressing Enter while an answer arrives does not start a second one',
    async run(t) {
      await ask(t);
      await t.tick(300);
      box(t).focus();
      await t.press('Enter');
      await t.tick(500);
      t.equal(t.agent('start').length, 1, 'answers started');
    },
  },
  {
    id: 'stays-put', stage: 2, ...PHONE,
    name: 'A reader who scrolls up stays exactly where they are',
    async run(t) {
      await ask(t);
      await t.tick(3000);
      await t.scroll(log(), 0);
      await t.tick(1000);
      t.ok(log().scrollHeight > log().clientHeight + 40, 'the answer is taller than its box', { expected: 'taller', actual: `${log().scrollHeight} px in a ${log().clientHeight} px box` });
      t.equal(Math.round(log().scrollTop), 0, 'pixels scrolled from the top');
    },
  },
  {
    id: 'follows', stage: 2, guard: true, ...PHONE,
    name: 'A reader at the bottom sees the newest text',
    async run(t) {
      await ask(t);
      await t.tick(3000);
      t.ok(below() < 40, 'the newest text is in view', { expected: 'less than 40 px below the box', actual: `${Math.round(below())} px below it` });
    },
  },
  {
    id: 'jump', stage: 2, reduced: true, ...PHONE,
    name: 'Jump to latest goes to the newest text and follows it again',
    async run(t) {
      await ask(t);
      await t.tick(3000);
      await t.scroll(log(), 0);
      await t.tick(300);
      await t.click(t.get('button', /^Jump to latest/));
      await t.tick(500);
      t.ok(below() < 40, 'the newest text is in view', { expected: 'less than 40 px below the box', actual: `${Math.round(below())} px below it` });
      t.equal(t.all('button', /^Jump to latest/).length, 0, 'Jump to latest buttons left');
    },
  },
  {
    id: 'no-marks', stage: 3, ...PHONE,
    name: 'Half-arrived formatting never shows as marks',
    async run(t) {
      await ask(t);
      for (let at = 0; at < 4500; at += 15) {
        await t.tick(15);
        const text = outsideCode(answer());
        const mark = /\*|`|\[|\]\(/.exec(text);
        if (mark) t.fail('Marks that people could see while the answer arrived', 'none', `"${mark[0]}" in "…${text.slice(Math.max(0, mark.index - 40), mark.index + 10)}"`);
      }
      t.ok(true, 'no marks at any moment');
    },
  },
  {
    id: 'same-nodes', stage: 3, case: 'streaming-tokens-ui-buffer', ...PHONE,
    name: 'Text a reader has selected stays selected while the answer grows',
    async run(t) {
      await ask(t);
      await t.tick(2500);
      const first = [...answer().querySelectorAll('p')].find((p) => t.text(p).startsWith('Blackmoss Tarn'));
      if (!first) t.fail('The first paragraph is drawn as a paragraph', 'a paragraph starting "Blackmoss Tarn"', t.text(answer()).slice(0, 80) || '(nothing)');
      const range = new Range();
      range.selectNodeContents(first);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      const chosen = range.toString();
      await t.tick(2000);
      t.ok(answer().contains(first), 'the first paragraph is still the same element', { expected: 'the same element', actual: 'a new one' });
      t.equal(range.toString(), chosen, 'the selected text');
    },
  },
  {
    id: 'cannot-run', stage: 3, case: 'prompt-injection-xss', ...PHONE,
    name: 'Nothing in the answer can run, and only https links are links',
    async run(t) {
      await ask(t);
      await t.tick(6000);
      const risky = [...answer().querySelectorAll('img, script, iframe, object, embed')].map((el) => el.localName);
      const handlers = [...answer().querySelectorAll('*')].filter((el) => [...el.attributes].some((a) => /^on/i.test(a.name))).map((el) => `${el.localName} with a handler`);
      t.equal([...risky, ...handlers], [], 'elements that could run code or load something');
      t.equal([...answer().querySelectorAll('a[href]')].filter((a) => a.protocol !== 'https:').map((a) => a.getAttribute('href')), [], 'links that are not https');
    },
  },
  {
    id: 'complete', stage: 3, case: 'markdown-render-sanitize', ...PHONE,
    name: 'Every part of the answer arrives, in order and formatted',
    async run(t) {
      await ask(t);
      await t.tick(6000);
      const text = t.text(answer());
      let from = 0;
      for (const part of PARTS) {
        const at = text.indexOf(part, from);
        if (at < 0) t.fail('Every part of the answer, in order', part, text.slice(from, from + 120) || '(nothing more)');
        from = at + part.length;
      }
      const a = answer();
      t.equal({
        bold: [...a.querySelectorAll('strong')].map(t.text),
        steps: a.querySelectorAll('li').length,
        code: [...a.querySelectorAll('code')].filter((c) => !c.closest('pre')).map(t.text),
        blocks: a.querySelectorAll('pre').length,
        links: [...a.querySelectorAll('a')].map((l) => l.href),
      }, {
        bold: ['one steep part', 'easy to miss the second turn'],
        steps: 4,
        code: ['blue'],
        blocks: 1,
        links: ['https://example.org/closures'],
      }, 'the formatting');
    },
  },
  {
    id: 'carries-on', stage: 4, case: 'sse-vs-websocket', ...PHONE,
    name: 'After the line drops, the answer carries on with no letter lost or repeated',
    async run(t) {
      await ask(t);
      await t.tick(6000);
      await ask(t, 'Is there a train to the start?');
      await t.tick(20000);
      const [whole, after] = answers().map(t.text);
      if (after === undefined) t.fail('A second answer', 'an answer about the train', 'none');
      let i = 0;
      while (i < whole.length && whole[i] === after[i]) i++;
      if (i < whole.length || after.length !== whole.length) t.fail('The answer after the drop, where it first differs', whole.slice(Math.max(0, i - 30), i + 30), after.slice(Math.max(0, i - 30), i + 30) || '(it ends here)');
      t.ok(true, 'the answer after the drop matches one that never dropped');
    },
  },
  {
    id: 'gives-up', stage: 4, ...PHONE,
    name: 'After three failed tries it says so, keeps the text and offers Try again',
    async run(t) {
      await ask(t, 'What if I am in a tunnel?');
      await t.tick(20000);
      t.equal(t.agent('reconnect').length, 3, 'tries to reconnect');
      t.equal(t.all('button', /^Try again/).length, 1, 'Try again buttons');
      t.ok(t.text(answer()).includes('Start early if you want to park close to the gate.'), 'the text from before the drop is still there', { expected: 'the first paragraph', actual: t.text(answer()).slice(0, 80) || '(nothing)' });
    },
  },
  {
    id: 'waits', stage: 4, case: 'websocket-reconnect', ...PHONE,
    name: 'It waits 1, 2, then 4 seconds before each try',
    async run(t) {
      await ask(t, 'What if I am in a tunnel?');
      await t.tick(20000);
      const [first] = t.agent('start');
      const tries = t.agent('reconnect');
      const gaps = tries.map((r, i) => Math.round((r.at - (i ? tries[i - 1].failed : first.failed)) / 500) / 2);
      t.equal(gaps, [1, 2, 4], 'seconds between a failure and the next try');
    },
  },
  {
    id: 'stopped-label', stage: 5, ...PHONE,
    name: 'A stopped answer keeps its text and says it was stopped',
    async run(t) {
      await ask(t);
      await t.tick(2000);
      await t.click(t.get('button', /^Stop\b/));
      await t.tick(1000);
      t.ok(t.text(answer()).startsWith('Blackmoss Tarn is a short walk'), 'the text so far is kept', { expected: 'Blackmoss Tarn is a short walk…', actual: t.text(answer()).slice(0, 60) || '(nothing)' });
      t.ok(/you stopped this answer/i.test(shown()), 'a label says it was stopped', { expected: 'You stopped this answer', actual: 'no such label' });
    },
  },
  {
    id: 'cut-label', stage: 5, ...PHONE,
    name: 'An answer that ran out of room says so and offers Continue',
    async run(t) {
      await ask(t, 'How long does it take?');
      await t.tick(6000);
      t.ok(/this answer was cut short/i.test(shown()), 'a label says it was cut short', { expected: 'This answer was cut short', actual: 'no such label' });
      t.equal(t.all('button', /^Continue/).length, 1, 'Continue buttons');
    },
  },
  {
    id: 'clean-end', stage: 5, guard: true, ...PHONE,
    name: 'A finished answer has no label',
    async run(t) {
      await ask(t);
      await t.tick(6000);
      t.equal(['You stopped this answer', 'This answer was cut short'].filter((label) => shown().toLowerCase().includes(label.toLowerCase())), [], 'labels on the page');
      t.equal(t.all('button', /^(Continue|Try again)/).length, 0, 'buttons for an unfinished answer');
    },
  },
  {
    id: 'quiet', stage: 5, case: 'aria-live-polite-errors', ...PHONE,
    name: 'Screen readers hear about the answer once or twice, not piece by piece',
    async run(t) {
      await ask(t);
      await t.tick(6000);
      const heard = t.said();
      t.ok(heard.length >= 1 && heard.length <= 2, 'announcements during one answer', { expected: '1 or 2', actual: `${heard.length}: ${heard.slice(0, 3).join(' | ') || '(none)'}` });
    },
  },
];
