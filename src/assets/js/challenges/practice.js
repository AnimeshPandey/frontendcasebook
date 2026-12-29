import { CodeError, loadParser, prepareFiles } from './prepare.js';
import { loadRuntime, openFrame, runTest } from './frames.js';

const make = (tag, props = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
};

function outcomeLine(id, name, outcome) {
  // An error in the page fails a check that would pass, such as a rejection nobody handled.
  const pass = outcome.pass && !outcome.problems.length;
  const why = outcome.stuck ? 'It never finished.' : outcome.problems[0]?.message ?? `${outcome.what}: expected ${outcome.expected}, got ${outcome.actual}.`;
  return [pass, make('li', { className: pass ? 'is-passed' : 'is-failed' },
    make('p', {}, make('span', { className: 'ch-mark', textContent: pass ? '\u2713 Passed' : '\u2717 Failed' }), make('code', { textContent: id }), ` ${name}`),
    ...(pass ? [] : [make('p', { className: 'ch-quiet', textContent: why })]))];
}

// A drill counts as solved once every check has passed. Fix-it blocks on cases are not drills.
function recordSolved() {
  const [kind, slug] = location.pathname.split('/').filter(Boolean).slice(-2);
  if (kind !== 'drills') return;
  try {
    const solved = JSON.parse(localStorage.getItem('casebook-drills-v1')) || {};
    solved[slug] ||= new Date().toISOString().slice(0, 10);
    localStorage.setItem('casebook-drills-v1', JSON.stringify(solved));
  } catch (e) { /* storage is off */ }
}

async function open(block, button) {
  const data = JSON.parse(block.querySelector('[data-practice-data]').textContent);
  const [{ createEditor }, code] = await Promise.all([import('./editor.js'), loadRuntime(), loadParser()]);
  const files = { ...data.files };
  const trusted = Object.keys(files).filter((n) => n !== data.edit);
  const host = make('div', { className: 'ch-editor' });
  const run = make('button', { type: 'button', className: 'btn btn--primary', textContent: 'Run the checks' });
  const summary = make('p', { className: 'ch-quiet', role: 'status' });
  const screen = make('div', { className: 'ch-screen ch-practice__screen' });
  const results = make('ul', { className: 'ch-results' });
  const tests = make('div', { className: 'ch-test-host' });
  block.querySelector('[data-practice-code]').replaceWith(host);
  button.closest('.ch-row').replaceWith(make('div', { className: 'ch-row' }, run, summary), screen, results, tests);

  let preview = null;
  const show = (parts) => {
    preview?.close();
    preview = openFrame(screen, parts, { title: data.title, runtime: code.preview, net: code.net, tape: data.tape, onMessage() {} });
  };
  let busy = false;
  const editor = createEditor(host, {
    files: { [data.edit]: files[data.edit] },
    given: [],
    onChange(name, text) { files[name] = text; },
    onRun() { go(); return true; },
  });
  async function go() {
    if (busy) return;
    busy = true;
    run.setAttribute('aria-disabled', 'true');
    summary.textContent = 'Running the checks.';
    results.replaceChildren();
    editor.mark(null);
    try {
      const parts = prepareFiles(files, { trusted });
      show(parts);
      let passed = 0;
      for (const id of data.checks) {
        const [pass, line] = outcomeLine(id, data.names[id], await runTest(tests, parts, { code, tape: data.tape, tests: data.source, test: { id } }));
        passed += pass;
        results.append(line);
      }
      summary.textContent = `${passed} of ${data.checks.length} checks passed.`;
      if (passed === data.checks.length) recordSolved();
    } catch (e) {
      if (!(e instanceof CodeError)) throw e;
      summary.textContent = `Nothing was run. ${e.message}`;
      editor.mark({ line: e.line, message: e.message });
    } finally {
      busy = false;
      run.removeAttribute('aria-disabled');
    }
  }
  editor.show(data.edit);
  show(prepareFiles(files, { trusted }));
  run.addEventListener('click', () => run.getAttribute('aria-disabled') !== 'true' && go());
  editor.focus();
}

for (const block of document.querySelectorAll('[data-practice]')) {
  const button = block.querySelector('[data-practice-open]');
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') === 'true') return;
    button.setAttribute('aria-disabled', 'true');
    open(block, button).catch(() => {
      button.removeAttribute('aria-disabled');
      block.querySelector('[data-practice-note]').textContent = 'The editor did not load. Check your connection and press the button again.';
    });
  });
}

