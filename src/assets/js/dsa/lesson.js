// Turns the empty steps of a lesson page into something to do. The page reads fully without this file.
import { afterSuccess, isDue, readableDay, today } from './review.js';
import { afterStep } from './progress.js';
import '../sandbox/element.js';
import { render } from '../sandbox/results.js';
import { fromTests } from '../sandbox/shape.js';

// A lesson page has several steps. A guide with an exercise has only the step that writes it.
const page = document.querySelector('[data-lesson], [data-exercise]');
const exercise = page?.dataset.exercise;
const slug = exercise ? `x/${exercise}` : page?.dataset.lesson;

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
const mark = (step, fresh) => {
  const steps = saved()[slug]?.steps;
  save('steps', { ...steps, [step]: afterStep(steps?.[step], today(), fresh) });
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
    render(out, fromTests(result));
    after?.(result);
  };
}

function predict(host, { predict: task }) {
  const said = status();
  const name = 'predict';
  const choices = task.options.map((option) => el('label', { className: 'lesson-choice' }, el('input', { type: 'radio', name, value: String(option) }), ` ${option}`));
  let missed = false;
  const check = () => {
    const picked = host.querySelector('input:checked');
    if (!picked) said.textContent = 'Pick an answer first.';
    else if (picked.value === task.answer) {
      said.textContent = `Yes, ${task.answer}. ${task.because}`;
      // A prediction counts when the first answer checked was the right one.
      if (!missed) mark('predict');
    } else {
      missed = true;
      said.textContent = `Not ${picked.value}. ${task.hint}`;
    }
  };
  host.append(el('fieldset', {}, el('legend', { textContent: 'Your prediction' }), ...choices), button('Check', check), said);
}

function trace(host, { trace: task }) {
  // A table of headings with no cells reads as broken, so it says that it is empty.
  const none = el('tr', {}, el('td', { colSpan: task.columns.length, textContent: 'No rows yet.' }));
  const body = el('tbody', {}, none);
  const table = el('table', { tabIndex: 0 }, el('caption', { textContent: 'Rows you have traced' }), el('thead', {}, el('tr', {}, ...task.columns.map((h) => el('th', { scope: 'col', textContent: h })))), body);
  // A column of numbers gets a number box. A column of words gets a text box, where spaces, commas and capitals do not count.
  const box = (column) => (task.rows.every((row) => typeof row[column] === 'number')
    ? el('input', { type: 'number', inputMode: 'numeric', min: '0' })
    : el('input', { type: 'text', className: 'lesson-word', autocapitalize: 'none', autocomplete: 'off', spellcheck: false }));
  const same = (typed, value) => (typeof value === 'number'
    ? typed !== '' && Number(typed) === value
    : typed.trim().toLowerCase().split(/[\s,]+/).join(' ') === String(value).toLowerCase());
  const left = box(1);
  const count = box(2);
  const legend = el('legend');
  const said = status();
  let at = 0;
  let shown = false;
  const ask = () => { legend.textContent = task.legend.replace('{}', task.rows[at][0]); left.value = ''; count.value = ''; };
  const advance = () => {
    const row = task.rows[at];
    none.remove();
    body.append(el('tr', {}, ...row.map((v) => el('td', { textContent: String(v) }))));
    at += 1;
    if (at < task.rows.length) return ask();
    form.hidden = true;
    said.textContent = task.done;
    said.tabIndex = -1;
    said.focus();
    if (!shown) mark('trace');
  };
  const show = () => {
    shown = true;
    const row = task.rows[at];
    said.textContent = `Shown, ${task.columns.map((column, i) => `${column.toLowerCase()} ${row[i]}`).join(', ')}.`;
    advance();
  };
  const form = el('form', { onsubmit: (event) => {
    event.preventDefault();
    const row = task.rows[at];
    const wrong = [left, count].flatMap((input, i) => (same(input.value, row[i + 1]) ? [] : [task.words[i]]));
    if (wrong.length) { said.textContent = `Look again at ${wrong.join(' and ')}.`; return; }
    said.textContent = 'Right.';
    advance();
  } }, el('fieldset', {}, legend, el('label', {}, `${task.asks[0]} `, left), el('label', {}, `${task.asks[1]} `, count)),
  el('button', { type: 'submit', className: 'lesson-button', textContent: 'Check' }), button('Show this row', show, 'lesson-button lesson-button--quiet'));
  ask();
  host.append(table, form, said);
}

// A fixed mix, so the page is the same on every visit and in every test.
const mixed = (lines) => lines.map((line, i) => ({ line, key: (i * 7 + 3) % lines.length + i / 100 })).sort((a, b) => a.key - b.key).map((x) => x.line);

function order(host, { example, parsons, write }) {
  const solution = example.steps.map((s) => s.code).join('\n').split('\n');
  const extra = parsons.distractors.map((d) => d.wrong);
  const pool = mixed([...solution, ...extra]);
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
    const wrong = chosen.map((i) => pool[i]).filter((line) => extra.includes(line));
    if (result.status !== 'passed') return;
    if (wrong.length) out.append(el('p', { className: 'lesson-status', textContent: `The tests pass, but this line is not part of the solution: ${wrong[0].trim()} Take it out and run again.` }));
    else mark('order');
  });
  host.append(el('p', { textContent: 'Choose the lines in order. Choose a line in your program to take it out again.' }), bank, el('p', { textContent: 'Your program' }), answer, run, said, out);
}

function editor(host, { step, label, starter, tests, driver = '', review = false, dueText = 'Due today: write it again from blank.', onPass }) {
  const record = review ? saved()[slug]?.review : undefined;
  // On a due day the box starts from the starter again, so that the code comes from memory.
  // Something typed today is kept, or a reload would throw away a half written answer.
  const due = isDue(record, today());
  const typedKey = step === 'write' ? 'typed' : `${step}Typed`;
  const fresh = due && saved()[slug]?.[typedKey] !== today();
  const blank = () => save(`${step}From`, today());
  if (fresh || (saved()[slug]?.[step] ?? starter) === starter) blank();
  const box = document.createElement('casebook-sandbox');
  box.setAttribute('save', `${slug}:${step}`);
  box.setAttribute('label', label);
  if (fresh) box.setAttribute('fresh', '');
  box.exercise = { runtime: 'js', starter, tests, driver };
  const when = el('p', { className: 'lesson-due', textContent: due ? dueText : record ? `Write it from blank again on ${readableDay(record.due)}.` : '' });
  box.addEventListener('edit', () => { if (review) save(typedKey, today()); });
  box.addEventListener('restore', blank);
  box.addEventListener('pass', () => {
    mark(step, saved()[slug]?.[`${step}From`] === today());
    onPass?.();
    if (!review) return;
    const next = afterSuccess(saved()[slug]?.review, today());
    save('review', next);
    when.textContent = `Write it from blank again on ${readableDay(next.due)}.`;
  });
  host.append(when, box);
}

const clockText = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

// Timed practice: the problem arrives without its pattern, which shows only once it is solved or given up.
function interview(host, { interview: problems }) {
  const times = () => saved()[slug]?.times ?? {};
  const stage = el('div', { className: 'lesson-stage' });
  const picks = problems.map((problem, i) => button('', () => open(i), 'lesson-button lesson-button--quiet'));
  const label = () => problems.forEach((problem, i) => {
    const best = times()[problem.id];
    picks[i].textContent = `Problem ${i + 1}${best === undefined ? '' : `, solved in ${clockText(best)}`}`;
  });
  let ticking;

  const open = (i) => {
    clearInterval(ticking);
    const problem = problems[i];
    const step = `q-${problem.id}`;
    // The clock carries on after a reload: time already spent on an unsolved problem counts.
    const spent = () => saved()[slug]?.spent ?? {};
    const before = spent()[problem.id] ?? 0;
    const started = Date.now();
    const seconds = () => before + Math.round((Date.now() - started) / 1000);
    const keep = (value) => save('spent', { ...spent(), [problem.id]: value });
    const heading = el('h3', { tabIndex: -1, textContent: `Problem ${i + 1}` });
    const clock = el('p', { className: 'lesson-due', textContent: `Time ${clockText(before)}` });
    clock.setAttribute('role', 'timer');
    const told = el('p', { className: 'lesson-status', role: 'status' });
    let over = false;
    const reveal = (lead) => {
      over = true;
      clearInterval(ticking);
      told.replaceChildren(`${lead} The pattern: ${problem.pattern}. `, el('a', { href: `../${problem.of}/`, textContent: 'Go through its lesson' }), '.');
    };
    const giveUp = button('Show the pattern', () => { if (!over) { keep(seconds()); reveal(`Stopped at ${clockText(seconds())}.`); } }, 'lesson-button lesson-button--quiet');
    stage.replaceChildren(heading, el('p', { textContent: problem.prompt }), clock);
    editor(stage, {
      step,
      label: `Your ${problem.fn} function`,
      starter: problem.starter,
      tests: problem.tests,
      onPass: () => {
        // A result that arrives after another problem was opened belongs to nobody.
        if (over || !heading.isConnected) return;
        const took = seconds();
        // Solved: the next time starts from an empty function and a clock at zero.
        save(step, problem.starter);
        keep(undefined);
        save('times', { ...times(), [problem.of]: Math.min(took, times()[problem.id] ?? took) });
        label();
        reveal(`Solved in ${clockText(took)}.`);
      },
    });
    stage.append(giveUp, told);
    ticking = setInterval(() => { clock.textContent = `Time ${clockText(seconds())}`; keep(seconds()); }, 1000);
    heading.focus();
  };

  const any = button('Choose one for me', () => {
    const left = problems.map((problem, i) => i).filter((i) => times()[problems[i].of] === undefined);
    const from = left.length ? left : problems.map((problem, i) => i);
    open(from[Math.floor(Math.random() * from.length)]);
  });
  label();
  host.append(any, el('div', { className: 'lesson-picks' }, ...picks), stage);
}

function drill(host, { choices, items }) {
  const name = 'drill';
  let at = 0;
  let first = 0;
  let missed = false;
  const legend = el('legend', { tabIndex: -1 });
  const question = el('p', { className: 'lesson-question' });
  const radios = choices.map((choice) => el('input', { type: 'radio', name, value: choice }));
  const said = status();
  const next = button('Next problem', () => {
    at += 1;
    if (at < items.length) { ask(); legend.focus(); return; }
    form.hidden = true;
    const best = Math.max(first, saved()[slug]?.best ?? 0);
    save('best', best);
    said.textContent = `${first} of ${items.length} right at the first try. Your best is ${best}.`;
    again.hidden = false;
    again.focus();
  });
  const again = button('Start again', () => { at = 0; first = 0; form.hidden = false; again.hidden = true; ask(); legend.focus(); });
  const ask = () => {
    missed = false;
    legend.textContent = `Problem ${at + 1} of ${items.length}`;
    question.textContent = items[at].text;
    radios.forEach((radio) => { radio.checked = false; });
    said.textContent = '';
    next.hidden = true;
    check.hidden = false;
  };
  const check = el('button', { type: 'submit', className: 'lesson-button', textContent: 'Check' });
  const form = el('form', { onsubmit: (event) => {
    event.preventDefault();
    const picked = radios.find((radio) => radio.checked);
    if (!picked) { said.textContent = 'Pick one first.'; return; }
    if (picked.value !== items[at].answer) { missed = true; said.textContent = `Not ${picked.value.toLowerCase()}. Ask what would let you throw data away, then try again.`; return; }
    if (!missed) first += 1;
    said.textContent = `Yes. ${items[at].why}`;
    check.hidden = true;
    next.hidden = false;
    next.focus();
  } }, el('fieldset', {}, legend, question, ...radios.map((radio) => el('label', { className: 'lesson-choice' }, radio, ` ${radio.value}`))), check, next);
  again.hidden = true;
  ask();
  host.append(form, said, again);
}

// Further problems for the same pattern. Each builds its editor only when it is opened.
async function ladder(host) {
  const { default: problems } = await import(`./ladder/${slug}.mjs`);
  host.append(...problems.map((problem) => {
    const key = `ladder-${problem.id}`;
    const title = () => `${problem.title} (${problem.level}${saved()[slug]?.[`${key}Passed`] ? ', solved' : ''})`;
    const summary = el('summary', { textContent: title() });
    const body = el('div');
    const item = el('details', { className: 'lesson-ladder' }, summary, body);
    item.addEventListener('toggle', () => {
      if (!item.open || body.hasChildNodes()) return;
      const box = document.createElement('casebook-sandbox');
      box.setAttribute('save', `${slug}:${key}`);
      box.setAttribute('label', `Your ${problem.fn} function`);
      box.exercise = { runtime: 'js', starter: problem.starter, tests: problem.tests };
      box.addEventListener('pass', () => { save(`${key}Passed`, today()); summary.textContent = title(); });
      body.append(
        el('p', { textContent: problem.prompt }),
        box,
        el('details', {}, el('summary', { textContent: 'Show one solution' }), el('pre', { tabIndex: 0 }, el('code', { textContent: problem.solution }))),
      );
    });
    return item;
  }));
}

if (slug) {
  const { default: lesson } = await import(exercise ? `../exercises/${exercise}.mjs` : `./lessons/${slug}.mjs`);
  const steps = {
    predict,
    trace,
    order,
    drill,
    interview,
    ladder,
    write: (host) => editor(host, { step: 'write', label: `Your ${lesson.fn} function`, starter: lesson.write.starter, tests: lesson.write.tests, driver: lesson.write.driver, review: true }),
    // A second job for the same pattern. Solving it on a due day counts as the review.
    again: (host) => {
      host.append(el('p', { textContent: lesson.again.prompt }));
      editor(host, { step: 'again', label: `Your ${lesson.again.fn} function`, starter: lesson.again.starter, tests: lesson.again.tests, review: true, dueText: 'Due today: this new problem counts as your review.' });
    },
    twist: (host) => editor(host, { step: 'twist', label: `Your ${lesson.twist.fn} function`, starter: lesson.twist.starter, tests: lesson.twist.tests, driver: lesson.twist.driver }),
  };
  for (const host of page.querySelectorAll('.lesson-step')) steps[host.dataset.step]?.(host, lesson);
  // Text that stands in for a step when there is no script.
  for (const stand of page.querySelectorAll('.lesson-static')) stand.hidden = true;
}
