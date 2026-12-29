// Turns what each runner returns into the one shape the results panel draws. No DOM, so it is unit tested.
const at = (line) => (line ? ` (line ${line})` : '');

export function fromTests({ status, tests, logs = [], error }) {
  const passed = tests.filter((t) => t.pass).length;
  return {
    status: status === 'passed' || status === 'failed' ? status : 'error',
    summary: status === 'passed' ? `All ${passed} tests pass.`
      : status === 'failed' ? `${passed} of ${tests.length} tests pass.`
      : `${error.message}${at(error.line)}`,
    items: [
      ...tests.map((t) => ({
        text: `${t.pass ? 'Pass' : 'Fail'}: ${t.name}`,
        detail: t.pass ? '' : t.error ? `${t.error}${at(t.line)}` : `Expected ${t.expected}, got ${t.actual}.`,
      })),
      ...logs.map((l) => ({ text: `Console: ${l.text}` })),
    ],
  };
}

export function fromSql(exercise, result) {
  const status = result.pass ? 'passed' : 'failed';
  if (exercise.plan) {
    const summary = result.reason ?? (result.pass ? 'Passed. The plan uses an index and does not sort.' : 'Not yet. The plan still reads the whole table or sorts afterwards.');
    return { status, summary, items: result.steps.map((step) => ({ text: `Plan: ${step}` })) };
  }
  if (exercise.check) {
    const tables = [result.got && { label: 'Table afterwards', ...result.got }, !result.pass && result.want && { label: 'Expected', ...result.want }].filter(Boolean);
    return { status, summary: result.reason ?? 'Passed. The table ends up right in every case.', tables };
  }
  const summary = result.pass ? 'Passed on both sets of rows.'
    : result.moreRows ? 'Right on the rows shown, but not when more are added.'
    : 'Not yet. Compare your rows with the expected ones.';
  return { status, summary, tables: [{ label: 'Your result', ...result.got }, ...(result.pass ? [] : [{ label: 'Expected', ...result.want }])] };
}

// A page test in the frame answers { pass, what, expected, actual }, or says where a loop stuck.
export function fromPage(outcomes, tests) {
  const items = outcomes.map((o) => {
    const name = tests.find((t) => t.id === o.id).name;
    const problem = o.problems?.[0];
    const detail = o.pass ? '' : o.stuck ? `A loop at ${o.stuck} did not end.` : `${o.what}: expected ${o.expected}, got ${o.actual}.${problem ? ` ${problem.message}${at(problem.line)}` : ''}`;
    return { text: `${o.pass ? 'Pass' : 'Fail'}: ${name}`, detail };
  });
  const passed = outcomes.filter((o) => o.pass).length;
  const all = passed === tests.length;
  return { status: all ? 'passed' : 'failed', summary: all ? `All ${passed} tests pass.` : `${passed} of ${tests.length} tests pass.`, items };
}
