// The SQL exercises, graded here with Node's built-in SQLite by the module the browser uses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { judge } from '../../src/assets/js/sql/grade.mjs';

const open = () => {
  const db = new DatabaseSync(':memory:');
  return {
    exec: (sql) => db.exec(sql),
    query: (sql) => {
      const statement = db.prepare(sql);
      statement.setReturnArrays(true);
      return { columns: statement.columns().map((column) => column.name), rows: statement.all().map((row) => [...row]) };
    },
    close: () => db.close(),
  };
};

const root = new URL('../../src/', import.meta.url);
const sets = await Promise.all(readdirSync(new URL('sql/', root)).map(async (file) => (await import(new URL(`sql/${file}`, root))).default));

for (const set of sets) {
  const area = readdirSync(new URL('guides/', root)).find((dir) => {
    try { return readdirSync(new URL(`guides/${dir}/`, root)).includes(`${set.slug}.md`); } catch { return false; }
  });
  const page = readFileSync(new URL(`guides/${area}/${set.slug}.md`, root), 'utf8');

  test(`${set.slug}: the guide has a box and the same solution for each exercise, in order`, () => {
    assert.match(page, new RegExp(`^sql: ${set.slug}$`, 'm'));
    let at = 0;
    for (const exercise of set.exercises) {
      const box = page.indexOf(`data-sql="${exercise.id}"`, at);
      assert.ok(box > at, exercise.id);
      at = page.indexOf(`\`\`\`sql\n${exercise.solution}\n\`\`\``, box);
      assert.ok(at > box, `${exercise.id} solution`);
    }
  });

  for (const exercise of set.exercises) {
    test(`${set.slug}/${exercise.id}: the solution passes, the starter and each wrong query do not`, () => {
      const passes = (code) => {
        try { return judge(exercise, set.schema, code, open).pass; } catch { return false; }
      };
      assert.ok(judge(exercise, set.schema, exercise.solution, open).pass);
      assert.ok(!passes(exercise.starter), 'starter');
      assert.ok(exercise.wrong.length > 0);
      for (const wrong of exercise.wrong) {
        // A wrong query must run: one that fails to parse would prove nothing.
        assert.doesNotThrow(() => judge(exercise, set.schema, wrong, open), wrong);
        assert.ok(!passes(wrong), wrong);
      }
    });
  }
}

test('a comment around an index statement does not fail it', () => {
  const set = sets.find((item) => item.slug === 'indexes-and-query-plans');
  for (const exercise of set.exercises) {
    assert.ok(judge(exercise, set.schema, `/* why; this one */ ${exercise.solution} -- done`, open).pass, exercise.id);
  }
});
