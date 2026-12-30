// The three places code can run. Each is fetched only when somebody runs something in it.
import { el } from './results.js';
import { fromPage, fromSql, fromTests } from './shape.js';

export const MAIN = { js: 'main.js', sql: 'query.sql', dom: 'main.js' };
export const mainOf = (exercise) => (exercise.runtime === 'js' && exercise.language === 'ts' ? 'main.ts' : MAIN[exercise.runtime]);

// The preview, a width switch above it and what the page logged below it. A frame wider than the screen
// scrolls inside its own box, so a 768 pixel layout can be looked at on a phone.
const WIDTHS = [['320', 320], ['375', 375], ['768', 768], ['Full', 0]];

function previewPanel() {
  const host = el('div', { className: 'sandbox-preview', tabIndex: 0 });
  host.setAttribute('role', 'region');
  host.setAttribute('aria-label', 'Preview');
  const lines = el('ul', { className: 'sandbox-console', tabIndex: 0 });
  const heading = el('p', { className: 'sandbox-heading', textContent: 'Console' });
  lines.setAttribute('aria-label', 'Console');
  let width = 0;
  const fit = () => { const frame = host.querySelector('iframe'); if (frame) frame.style.width = width ? `${width}px` : ''; };
  const buttons = WIDTHS.map(([name, size]) => {
    const button = el('button', { type: 'button', className: 'sandbox-width', textContent: name, onclick: () => {
      width = size;
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      fit();
    } });
    button.setAttribute('aria-pressed', String(!size));
    return button;
  });
  const widths = el('div', { className: 'sandbox-widths' }, ...buttons);
  widths.setAttribute('role', 'group');
  widths.setAttribute('aria-label', 'Preview width in pixels');
  const clear = () => { lines.replaceChildren(); heading.hidden = lines.hidden = true; };
  clear();
  return {
    parts: [widths, host, heading, lines],
    host, fit, clear,
    say(level, message) {
      heading.hidden = lines.hidden = false;
      const line = el('li', { textContent: level === 'log' || level === 'info' ? message : `${level}: ${message}` });
      line.dataset.level = level;
      lines.append(line);
    },
  };
}

export const RUNTIMES = {
  async js(exercise) {
    const { createRunner } = await import('../runbox/index.js');
    const main = mainOf(exercise);
    let read = (source) => source;
    if (main.endsWith('.ts')) {
      const [{ transform }, { stripTypes }] = await Promise.all([import('../../vendor/sucrase.js'), import('./types.js')]);
      read = (source) => stripTypes(transform, main, source);
    }
    const runner = createRunner({ limits: { timeMs: 3000, ...exercise.limits }, clock: exercise.clock });
    return {
      run: async (files) => fromTests(await runner.run({ code: `${read(files[main])}\n${exercise.driver ?? ''}`, tests: exercise.tests })),
      dispose: () => runner.dispose(),
    };
  },

  async sql(exercise) {
    const { ask } = await import('../sql/run.js');
    return {
      run: async (files) => fromSql(exercise, await ask({ exercise, schema: exercise.schema, code: files[MAIN.sql] })),
    };
  },

  async dom(exercise, { stage }) {
    const [{ loadParser, prepareFiles }, { loadRuntime, openFrame, runTest }] = await Promise.all([import('../challenges/prepare.js'), import('../challenges/frames.js')]);
    await loadParser();
    const code = await loadRuntime();
    const tape = exercise.tape ?? 'export default {}';
    const panel = previewPanel();
    const hidden = el('div', { className: 'sandbox-tests', inert: true });
    stage.append(...panel.parts, hidden);
    let shown;
    const show = (parts) => {
      shown?.close();
      panel.clear();
      shown = openFrame(panel.host, parts, {
        title: 'Preview of your page', runtime: code.preview, net: code.net, tape, config: {},
        onMessage(message) {
          if (message.type === 'ready') shown.go();
          if (message.type === 'log') panel.say(message.level, message.message);
          if (message.type === 'error') panel.say('error', message.file ? `${message.file}, line ${message.line}: ${message.message}` : message.message);
          if (message.type === 'stuck') panel.say('error', `A loop at ${message.where} would not stop, so it was stopped.`);
        },
      });
      panel.fit();
    };
    return {
      // The preview follows the typing. A file that cannot be read yet is said in the console.
      update(files) {
        try {
          show(prepareFiles(files));
        } catch (error) {
          panel.clear();
          panel.say('error', error.file ? `${error.file}, line ${error.line}: ${error.message}` : error.message);
        }
      },
      async run(files) {
        const parts = prepareFiles(files);
        show(parts);
        const outcomes = [];
        for (const test of exercise.tests) {
          const outcome = await runTest(hidden, parts, { code, tape, tests: exercise.testSource, test });
          outcomes.push(outcome);
          if (outcome.stuck) break;
        }
        return fromPage(outcomes, exercise.tests);
      },
      dispose: () => shown?.close(),
    };
  },
};
