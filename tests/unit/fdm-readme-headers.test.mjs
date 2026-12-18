import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { block, withBlock } from '../../scripts/content/fdm-readme-headers.mjs';

const readme = '# 01 · Debounce\n\n> Level: L3 · Part 1 · Builds on: none\n\n> Collapse events.\n\n## The problem\n\nText.\n';
const ch = { slug: '01-debounce-throttle' };

describe('fdm readme headers', () => {
  it('puts the block after the summary and is idempotent', () => {
    const once = withBlock(readme, block(ch, [{ slug: 'debounce-search', title: 'Debounce [the] Search' }]));
    assert.match(once, /> Collapse events\.\n\n<!-- casebook:start -->\n\*\*On the Casebook:\*\* .*Debounce \\\[the\\\] Search.*\n<!-- casebook:end -->\n\n## The problem/);
    assert.equal(withBlock(once, block(ch, [{ slug: 'debounce-search', title: 'Debounce [the] Search' }])), once);
  });
  it('falls back to the level line when a chapter has no summary', () => {
    const noSummary = '# 42 · State\n\n> Level: L4 · Part 9 · Builds on: 09\n\n## The problem\n';
    assert.match(withBlock(noSummary, block(ch, [])), /Builds on: 09\n\n<!-- casebook:start -->[\s\S]*<!-- casebook:end -->\n\n## The problem/);
  });
  it('omits the case sentence when no case links the chapter', () => {
    assert.doesNotMatch(block(ch, []), /Bug cases/);
  });
});
