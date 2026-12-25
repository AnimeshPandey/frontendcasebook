import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/a-real-quote-beside-the-wrong-number.js');
const row = (how) => {
  const r = m.verify(m.bookAnswers(), how);
  return [r.missedPer1000.toFixed(1), r.falseAlarmsPer1000.toFixed(1)];
};

test("the book's four checks on 2,000 answers, per 1,000 sentences", () => {
  assert.equal(m.verify(m.bookAnswers(), m.VERIFY[0]).sentences, 11978);
  assert.deepEqual(m.VERIFY.map(row), [['246.5', '0.0'], ['197.4', '0.0'], ['60.0', '143.8'], ['0.0', '39.5']]);
});

test("Zofia's answer: exact matching passes the 42%, the number check flags it", () => {
  const [wrong, , retyped, , paraphrase] = m.ZOFIA.sentences;
  assert.equal(m.passes(m.ZOFIA, wrong, m.VERIFY[2]), true);
  assert.equal(m.problem(m.ZOFIA, wrong), '42% is not in the quote');
  assert.equal(m.passes(m.ZOFIA, retyped, m.VERIFY[2]), false);
  assert.equal(m.passes(m.ZOFIA, retyped, m.VERIFY[3]), true);
  assert.equal(m.passes(m.ZOFIA, paraphrase, m.VERIFY[3]), false);
  for (const s of m.ZOFIA.sentences) assert.equal(m.problem(m.ZOFIA, s) === '', m.passes(m.ZOFIA, s, m.VERIFY[3]));
  assert.deepEqual(m.VERIFY.map((how) => m.ZOFIA.sentences.filter((s) => m.passes(m.ZOFIA, s, how)).length), [6, 5, 2, 2]);
});

test('normalising handles case, spacing and curly quotes; a sentence with no numbers is not checked for meaning', () => {
  assert.equal(m.normalise('  The ‘Annual  Plus’\n DISCOUNT '), "the 'annual plus' discount");
  assert.deepEqual(m.numbersIn('Renewals reached 42% in Q3, up 1.5 from 40.'), ['42%', '1.5', '40']);
  const a = { sources: ['Renewals in APAC fell by a third.'] };
  const s = { text: 'APAC renewals held steady.', citations: [{ source: 0, quote: 'Renewals in APAC fell by a third' }] };
  assert.equal(m.passes(a, s, m.VERIFY[3]), true);
});
