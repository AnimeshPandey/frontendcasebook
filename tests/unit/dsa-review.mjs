import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, afterSuccess, isDue, today } from '../../src/assets/js/dsa/review.js';

test('each success on or after the due day moves the next one further out', () => {
  let record;
  const due = [];
  let day = '2026-12-29';
  for (let i = 0; i < 6; i += 1) {
    record = afterSuccess(record, day);
    due.push(record.due);
    day = record.due;
  }
  assert.deepEqual(due, ['2026-12-30', '2027-01-02', '2027-01-09', '2027-01-30', '2027-02-20', '2027-03-13']);
});

test('a success before the due day changes nothing', () => {
  const first = afterSuccess(undefined, '2026-12-29');
  assert.equal(afterSuccess(first, '2026-12-29'), first);
  assert.equal(isDue(first, '2026-12-29'), false);
  assert.equal(isDue(first, '2026-12-30'), true);
  assert.equal(isDue(undefined, '2026-12-30'), false);
});

test('days follow the local calendar and cross months and years', () => {
  assert.equal(today(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});
