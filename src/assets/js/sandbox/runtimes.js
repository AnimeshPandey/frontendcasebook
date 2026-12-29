// The three places code can run. Each is fetched only when somebody runs something in it.
import { el } from './results.js';
import { fromPage, fromSql, fromTests } from './shape.js';

export const MAIN = { js: 'main.js', sql: 'query.sql', dom: 'main.js' };

export const RUNTIMES = {
  async js(exercise) {
    const { createRunner } = await import('../runbox/index.js');
    const runner = createRunner({ limits: { timeMs: 3000, ...exercise.limits } });
    return {
      run: async (files) => fromTests(await runner.run({ code: `${files[MAIN.js]}\n${exercise.driver ?? ''}`, tests: exercise.tests })),
      dispose: () => runner.dispose(),
    };
  },

  async sql(exercise) {
    const { ask } = await import('../sql/run.js');
    return {
      starting: 'Running. The first run downloads SQLite.',
      run: async (files) => fromSql(exercise, await ask({ exercise, schema: exercise.schema, code: files[MAIN.sql] })),
    };
  },

  async dom(exercise, { stage }) {
    const [{ loadParser, prepareFiles }, { loadRuntime, openFrame, runTest }] = await Promise.all([import('../challenges/prepare.js'), import('../challenges/frames.js')]);
    await loadParser();
    const code = await loadRuntime();
    const tape = exercise.tape ?? 'export default {}';
    const preview = el('div', { className: 'sandbox-preview' });
    const hidden = el('div', { className: 'sandbox-tests', inert: true });
    stage.append(preview, hidden);
    let shown;
    return {
      async run(files) {
        const parts = prepareFiles(files);
        shown?.close();
        shown = openFrame(preview, parts, { title: 'Preview of your page', runtime: code.preview, net: code.net, tape, config: {}, onMessage: (message) => { if (message.type === 'ready') shown.go(); } });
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
