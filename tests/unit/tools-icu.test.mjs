import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, serialize, format, check, pseudo, readStrings, writeStrings, examples, growth, ORDER } from '../../src/assets/js/tools/icu.mjs';

const POLISH = '{count, plural, one {# plik} other {# plików}}';

test('parse reads text, arguments, plurals with offsets and exact matches, select and #', () => {
  const ast = parse('Hi {name}, {n, plural, offset:1 =0 {nobody} one {you and # other} other {you and # others}} {g, select, f {her} other {their}} {d, date, short}');
  assert.equal(ast[0].value, 'Hi ');
  assert.deepEqual(ast[1], { type: 'arg', name: 'name' });
  assert.equal(ast[3].type, 'plural');
  assert.equal(ast[3].offset, 1);
  assert.deepEqual(Object.keys(ast[3].options), ['=0', 'one', 'other']);
  assert.deepEqual(ast[3].options.one[1], { type: 'pound' });
  assert.equal(ast[5].type, 'select');
  assert.deepEqual(ast[7], { type: 'arg', name: 'd', format: 'date', style: 'short' });
});

test('apostrophes quote syntax characters, and two of them make one', () => {
  assert.deepEqual(parse("It''s '{literal}' and don't"), [{ type: 'text', value: "It's {literal} and don't" }]);
  assert.deepEqual(parse("{n, plural, other {'#' is # }}")[0].options.other, [{ type: 'text', value: '# is ' }, { type: 'pound' }, { type: 'text', value: ' ' }]);
});

test('broken messages say where they broke', () => {
  assert.throws(() => parse('Hello {name'), /character 7/);
  assert.throws(() => parse('{n, plural, one {x}'), /never closed at character 1/);
  assert.throws(() => parse('{n, plural, one x}'), /\{/);
  assert.throws(() => parse('Oops }'), /character 6/);
});

test('serialize writes back a message that parses to the same thing', () => {
  for (const m of [POLISH, "It''s '{x}'", '{n, plural, offset:1 =0 {none} other {# more}}', "{a, select, x {'#' {b}} other {}}", '{d, number, ::currency/EUR}']) {
    assert.deepEqual(parse(serialize(parse(m))), parse(m), m);
  }
});

test('format picks the plural form by locale, with # in that locale\'s digits', () => {
  assert.equal(format(parse(POLISH), { count: 22 }, 'pl'), '22 plików');
  assert.equal(format(parse('{n, plural, one {# file} other {# files}}'), { n: 1 }, 'en'), '1 file');
  assert.equal(format(parse('{n, plural, offset:1 =0 {nobody} =1 {just you} other {you and #}}'), { n: 3 }, 'en'), 'you and 2');
  assert.equal(format(parse('{n, number}'), { n: 1234.5 }, 'de'), '1.234,5');
  assert.equal(format(parse('{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}'), { n: 22 }, 'en'), '22nd');
  assert.equal(format(parse('{g, select, f {her} other {their}}'), { g: 'x' }, 'en'), 'their');
});

test('check finds the plural forms a language needs that the message leaves out', () => {
  const f = check(parse(POLISH), 'pl');
  assert.deepEqual(f, [{ id: 'missing-category', arg: 'count', type: 'cardinal', missing: ['few', 'many'] }]);
  assert.deepEqual(check(parse('{n, plural, one {#} few {#} many {#} other {#}}'), 'pl'), []);
  assert.deepEqual(check(parse('{n, plural, zero {#} one {#} other {#}}'), 'ar').find((x) => x.id === 'missing-category').missing, ['two', 'few', 'many']);
});

test('check finds a missing other, forms a language never uses, and select with no other', () => {
  assert.deepEqual(check(parse('{n, plural, one {#} few {#}}'), 'en').map((x) => x.id), ['missing-other', 'unused-category']);
  assert.deepEqual(check(parse('{n, plural, one {#} few {#}}'), 'en')[1].unused, ['few']);
  assert.deepEqual(check(parse('{g, select, f {her} m {his}}'), 'en').map((x) => x.id), ['select-other']);
  assert.ok(ORDER.includes('parse-error'));
});

test('examples show which form each number takes', () => {
  const rows = examples(parse(POLISH), 'pl');
  const at = (n) => rows.find((r) => r.n === n);
  assert.deepEqual([at(1).category, at(2).category, at(5).category, at(12).category, at(22).category], ['one', 'few', 'many', 'many', 'few']);
  assert.equal(at(22).text, '22 plików');
  assert.equal(at(22).fallback, true);
  assert.equal(examples(parse('Hi {name}'), 'pl'), null);
});

test('growth follows the W3C table: short strings grow most', () => {
  assert.equal(growth(5), 2);
  assert.equal(growth(15), 1.8);
  assert.equal(growth(25), 1.6);
  assert.equal(growth(40), 1.4);
  assert.equal(growth(60), 1.51);
  assert.equal(growth(200), 1.3);
});

test('en-XA accents letters, pads to the target length and brackets the message, leaving syntax alone', () => {
  const out = pseudo(parse('Save {count, plural, one {# file} other {# files}} to <b>{folder}</b>'), { mode: 'en-XA', factor: 1.4 });
  const ast = parse(out);
  assert.equal(ast[0].value[0], '[');
  assert.ok(out.includes('{count, plural, one {# ƒîļé} other {# ƒîļéš}}'));
  assert.ok(out.includes('<b>{folder}</b>'));
  assert.ok(out.endsWith(']'));
  assert.ok(out.length > 'Save {count, plural, one {# file} other {# files}} to <b>{folder}</b>'.length);
});

test('ar-XB wraps each run of text in right-to-left override marks', () => {
  assert.equal(pseudo(parse('Hi {name}!'), { mode: 'ar-XB' }), '\u202EHi \u202C{name}\u202E!\u202C');
});

test('strings files: nested JSON, key = value lines, or one message', () => {
  assert.deepEqual(readStrings('{"a": {"b": "x"}, "c": "y", "n": 3}'), { kind: 'json', entries: [['a.b', 'x'], ['c', 'y']], data: { a: { b: 'x' }, c: 'y', n: 3 } });
  assert.deepEqual(readStrings('greeting = Hi {name}\n# comment\nbye=Bye').entries, [['greeting', 'Hi {name}'], ['bye', 'Bye']]);
  assert.deepEqual(readStrings('{n, plural, =0 {none} other {#}}').entries, [['message', '{n, plural, =0 {none} other {#}}']]);
  const r = readStrings('{"a": {"b": "x"}, "n": 3}');
  assert.equal(writeStrings(r, new Map([['a.b', 'X']])), '{\n  "a": {\n    "b": "X"\n  },\n  "n": 3\n}');
});
