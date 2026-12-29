// Grades a query by comparing it with a solution on two sets of rows. The browser and
// tests/unit/sql.mjs both use this, each with its own `open`, which returns
// { exec(sql), query(sql) -> { columns, rows }, close() } over an empty database.

const same = (a, b) => a.columns.length === b.columns.length && JSON.stringify(a.rows) === JSON.stringify(b.rows);

// For an index exercise: the plan must neither read a whole table nor sort afterwards.
export const poorStep = (step) => /^SCAN |TEMP B-TREE/.test(step);

export function judge(exercise, schema, code, open) {
  const fresh = (setup, use) => {
    const db = open();
    try {
      db.exec(setup);
      return use(db);
    } finally {
      db.close();
    }
  };

  if (exercise.plan) {
    // One new index and nothing else: rebuilding the table would dodge the question.
    const statements = code.replace(/--.*$|\/\*[\s\S]*?\*\//gm, ' ').split(';').map((part) => part.trim()).filter(Boolean);
    if (statements.length > 1 || (statements[0] && !/^create\s+(unique\s+)?index\b/i.test(statements[0]))) {
      return { pass: false, steps: [], reason: 'Write one CREATE INDEX statement and nothing else.' };
    }
    return fresh(schema, (db) => {
      db.exec(code);
      const steps = db.query(`EXPLAIN QUERY PLAN ${exercise.plan}`).rows.map((row) => String(row.at(-1)));
      if (steps.some(poorStep)) return { pass: false, steps };
      if (exercise.need && !steps.some((step) => new RegExp(exercise.need).test(step))) {
        return { pass: false, steps, reason: `Not yet. ${exercise.hint}` };
      }
      if (exercise.statement && !new RegExp(exercise.statement, 'i').test(statements[0] ?? '')) {
        return { pass: false, steps, reason: exercise.statementHint ?? `Not yet. ${exercise.hint}` };
      }
      return { pass: true, steps };
    });
  }

  // For a write that races: run it as often as the requests would, after whatever another
  // request committed first, and compare what is left in the table.
  if (exercise.check) {
    const statements = code.replace(/--.*$|\/\*[\s\S]*?\*\//gm, ' ').split(';').map((part) => part.trim()).filter(Boolean);
    if (statements.length !== 1) return { pass: false, reason: 'Write one statement. The check and the write have to happen together.' };
    let shown;
    for (const { before = '', times = 1, when } of exercise.cases) {
      const after = (sql) => fresh(`${schema}\n${before}`, (db) => {
        for (let n = 0; n < times; n += 1) db.exec(sql);
        return db.query(exercise.check);
      });
      const want = after(exercise.solution);
      const got = after(code);
      shown ??= { got, want };
      if (!same(got, want)) return { pass: false, got, want, reason: `Not yet. The table is wrong when ${when}. ${exercise.hint}` };
    }
    if (exercise.statement && !new RegExp(exercise.statement, 'i').test(statements[0])) {
      return { pass: false, got: shown.got, reason: exercise.statementHint };
    }
    return { pass: true, ...shown };
  }

  let shown;
  for (const [i, setup] of [schema, `${schema}\n${exercise.extra}`].entries()) {
    const want = fresh(setup, (db) => db.query(exercise.solution));
    const got = fresh(setup, (db) => db.query(code));
    shown ??= { got, want };
    if (!same(got, want)) return { pass: false, got, want, moreRows: i === 1 };
  }
  return { pass: true, ...shown };
}
