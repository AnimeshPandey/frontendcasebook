import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { fitToModel } = await import('../../src/assets/js/demos/multimodal-upload-preview.js');

test('fitToModel matches the sizes in Claude\'s vision docs', () => {
  assert.deepEqual(fitToModel(2000, 1500), [1269, 952]);
  assert.deepEqual(fitToModel(1920, 1080), [1456, 819]);
  assert.deepEqual(fitToModel(1092, 1092), [1092, 1092]);
  assert.deepEqual(fitToModel(3840, 2160, 2576, 4784), [2576, 1449]);
});
