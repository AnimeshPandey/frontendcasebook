// Turns the empty steps of a lesson page into something to do. The page reads fully without this file.
const page = document.querySelector('[data-lesson]');
const slug = page?.dataset.lesson;

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const button = (text, onclick, className = 'lesson-button') => el('button', { type: 'button', textContent: text, onclick, className });
const status = () => el('p', { className: 'lesson-status', role: 'status' });

const KEY = 'casebook-dsa-v1';
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const save = (step, value) => {
  const all = saved();
  all[slug] = { ...all[slug], [step]: value };
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* Private browsing: nothing is kept. */ }
};

let runner;
async function grade(code, tests) {
  const { createRunner } = await import('../runbox/index.js');
  runner ??= createRunner({ limits: { timeMs: 3000 } });
  return runner.run({ code, tests });
}

// Shows the newest run only: a slow earlier run must not overwrite it.
function runInto(out) {
  let latest = 0;
  return async (code, tests, after) => {
    const mine = ++latest;
    out.textContent = 'Running the tests.';
    const result = await grade(code, tests);
    if (mine !== latest) return;
    report(result, out);
    after?.(result);
  };
}

function report(result, out) {
  const rows = result.tests.map((t) => el('li', {}, `${t.pass ? 'Pass' : 'Fail'}: ${t.name}`, t.pass ? '' : el('span', { className: 'lesson-detail' }, t.error ? ` ${t.error}${t.line ? ` (line ${t.line})` : ''}` : ` Expected ${t.expected}, got ${t.actual}.`)));
  const logs = result.logs.map((l) => el('li', {}, `Console: ${l.text}`));
  const passed = result.tests.filter((t) => t.pass).length;
  const summary = result.status === 'passed' ? `All ${passed} tests pass.`
    : result.status === 'failed' ? `${passed} of ${result.tests.length} tests pass.`
    : `${result.error.message}${result.error.line ? ` (line ${result.error.line})` : ''}`;
  out.replaceChildren(el('p', { className: 'lesson-status', textContent: summary }), el('ul', { className: 'lesson-results' }, ...rows, ...logs));
}

function predict(host, { predict: task }) {
  const said = status();
  const name = 'predict';
  const choices = task.options.map((option) => el('label', { className: 'lesson-choice' }, el('input', { type: 'radio', name, value: String(option) }), ` ${option}`));
  const check = () => {
    const picked = host.querySelector('input:checked');
    if (!picked) said.textContent = 'Pick an answer first.';
    else if (Number(picked.value) === task.answer) said.textContent = `Yes, ${task.answer}. ${task.because}`;
    else said.textContent = `Not ${picked.value}. Follow the loop with the errors at 0, 5 and 10, then check again.`;
  };
  host.append(el('fieldset', {}, el('legend', { textContent: 'Your prediction' }), ...choices), button('Check', check), said);
}

function trace(host, { trace: task }) {
  const body = el('tbody');
  const table = el('table', { tabIndex: 0 }, el('caption', { textContent: 'Rows you have traced' }), el('thead', {}, el('tr', {}, ...['New error at', 'Left index', 'In the window'].map((h) => el('th', { scope: 'col', textContent: h })))), body);
  const left = el('input', { type: 'number', inputMode: 'numeric', min: '0' });
  const count = el('input', { type: 'number', inputMode: 'numeric', min: '0' });
  const legend = el('legend');
  const said = status();
  let at = 0;
  const ask = () => { legend.textContent = `New error at second ${task.rows[at].time}`; left.value = ''; count.value = ''; };
  const advance = () => {
    const row = task.rows[at];
    body.append(el('tr', {}, ...[row.time, row.left, row.count].map((v) => el('td', { textContent: String(v) }))));
    at += 1;
    if (at < task.rows.length) return ask();
    form.hidden = true;
    said.textContent = `That is the whole trace. The best window held ${row.best} errors.`;
    said.tabIndex = -1;
    said.focus();
    save('trace', true);
  };
  const show = () => {
    const row = task.rows[at];
    said.textContent = `At second ${row.time} the left index is ${row.left} and the window holds ${row.count}.`;
    advance();
  };
  const form = el('form', { onsubmit: (event) => {
    event.preventDefault();
    const row = task.rows[at];
    const wrong = [[left, row.left, 'the left index'], [count, row.count, 'the number in the window']].filter(([input, value]) => input.value === '' || Number(input.value) !== value).map(([, , words]) => words);
    if (wrong.length) { said.textContent = `Look again at ${wrong.join(' and ')}.`; return; }
    said.textContent = 'Right.';
    advance();
  } }, el('fieldset', {}, legend, el('label', {}, 'Left index ', left), el('label', {}, 'Errors in the window ', count)),
  el('button', { type: 'submit', className: 'lesson-button', textContent: 'Check' }), button('Show this row', show, 'lesson-button lesson-button--quiet'));
  ask();
  host.append(table, form, said);
}

// A fixed mix, so the page is the same on every visit and in every test.
const mixed = (lines) => lines.map((line, i) => ({ line, key: (i * 7 + 3) % lines.length + i / 100 })).sort((a, b) => a.key - b.key).map((x) => x.line);

function order(host, { example, parsons, write }) {
  const solution = example.steps.map((s) => s.code).join('\n').split('\n');
  const pool = mixed([...solution, ...parsons.distractors]);
  const chosen = [];
  const bank = el('ul', { className: 'lesson-lines', ariaLabel: 'Lines to choose from' });
  const answer = el('ol', { className: 'lesson-lines', ariaLabel: 'Your program' });
  const said = status();
  const out = el('div', { role: 'status' });
  const run = button('Run the tests', () => runNow());
  // A used line stays where it was, switched off, so the next one never slides under the pointer.
  const lines = pool.map((line, i) => button(line.trim(), () => {
    chosen.push(i);
    draw();
    said.textContent = `Added as line ${chosen.length}: ${line.trim()}`;
    const next = [...lines.slice(i + 1), ...lines.slice(0, i)].find((b) => !b.disabled);
    (next ?? run).focus();
  }, 'lesson-line'));
  bank.append(...lines.map((b) => el('li', {}, b)));
  const draw = () => {
    lines.forEach((b, i) => { b.disabled = chosen.includes(i); });
    answer.replaceChildren(...chosen.map((i, place) => el('li', {}, button(pool[i], () => {
      chosen.splice(place, 1);
      draw();
      said.textContent = `Removed: ${pool[i].trim()}`;
      lines[i].focus();
    }, 'lesson-line'))));
  };
  const grade = runInto(out);
  const runNow = () => grade(chosen.map((i) => pool[i]).join('\n'), write.tests.slice(0, 5), (result) => {
    const wrong = chosen.map((i) => pool[i]).filter((line) => parsons.distractors.includes(line));
    if (result.status === 'passed' && wrong.length) out.append(el('p', { className: 'lesson-status', textContent: `The tests pass, but this line is not part of the solution: ${wrong[0].trim()} Take it out and run again.` }));
  });
  host.append(el('p', { textContent: 'Choose the lines in order. Choose a line in your program to take it out again.' }), bank, el('p', { textContent: 'Your program' }), answer, run, said, out);
}

function editor(host, { step, label, starter, tests, driver = '' }) {
  const box = el('textarea', { rows: Math.max(8, starter.split('\n').length + 4), spellcheck: false, autocapitalize: 'off', autocomplete: 'off', value: saved()[slug]?.[step] ?? starter });
  box.setAttribute('autocorrect', 'off');
  box.addEventListener('input', () => save(step, box.value));
  const out = el('div', { role: 'status' });
  const grade = runInto(out);
  const run = () => grade(`${box.value}\n${driver}`, tests);
  const restore = () => { box.value = starter; save(step, starter); out.textContent = ''; };
  host.append(el('label', { className: 'lesson-editor' }, label, box), button('Run the tests', run), button('Start again', restore, 'lesson-button lesson-button--quiet'), out);
}

if (slug) {
  const { default: lesson } = await import(`./lessons/${slug}.mjs`);
  const steps = {
    predict,
    trace,
    order,
    write: (host) => editor(host, { step: 'write', label: 'Your busiest function', starter: lesson.write.starter, tests: lesson.write.tests }),
    twist: (host) => editor(host, { step: 'twist', label: 'Your createCounter function', starter: lesson.twist.starter, tests: lesson.twist.tests, driver: lesson.twist.driver }),
  };
  for (const host of page.querySelectorAll('.lesson-step')) steps[host.dataset.step]?.(host, lesson);
  // Text that stands in for a step when there is no script.
  for (const stand of page.querySelectorAll('.lesson-static')) stand.hidden = true;
}
