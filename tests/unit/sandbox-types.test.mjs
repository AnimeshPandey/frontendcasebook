import test from 'node:test';
import assert from 'node:assert/strict';
import { transform } from 'sucrase';
import { stripTypes } from '../../src/assets/js/sandbox/types.js';

const strip = (source) => stripTypes(transform, 'main.ts', source);

test('types go and every line stays where it was', () => {
  const source = 'interface Item {\n  price: number;\n}\ntype Total = number;\nfunction total(items: Item[]): Total {\n  return items.reduce((sum: number, item) => sum + item.price, 0);\n}';
  const out = strip(source);
  assert.equal(out.split('\n').length, source.split('\n').length);
  assert.equal(out.split('\n')[4], 'function total(items) {');
  assert.equal(new Function(`${out}\nreturn total([{ price: 2 }, { price: 3 }]);`)(), 5);
});

test('enums and parameter properties still work', () => {
  const out = strip('enum Colour { Red, Green }\nclass Box<T> {\n  constructor(private value: T) {}\n  get(): T { return this.value!; }\n}');
  assert.equal(new Function(`${out}\nreturn new Box(Colour.Green).get();`)(), 1);
});

test('a file that cannot be read gives its name and line', () => {
  assert.throws(() => strip('function f() {\n  const y: = 1;\n}'), (error) => error.file === 'main.ts' && error.line === 2 && error.message === 'Unexpected token');
});
