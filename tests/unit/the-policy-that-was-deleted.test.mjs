import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-policy-that-was-deleted.js');

const page = readFileSync(new URL('../../src/cases/the-policy-that-was-deleted/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)].map((match) => match[1]);
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);

// One page has been deleted and one edited.
function world({ ids = ['returns', 'delivery'], complete = true } = {}) {
  const pages = new Map([['holiday-returns', 'sixty days'], ['returns', 'thirty days'], ['delivery', 'five days']]);
  const index = {
    replace: async (id, text) => void pages.set(id, text),
    removePage: async (id) => void pages.delete(id),
    // Each page is cut into three pieces, so a careless index names it three times.
    pageIds: async () => [...pages.keys()].flatMap((id) => [id, id, id]),
  };
  const source = {
    changedSince: async () => [{ id: 'delivery', text: 'three days' }],
    listIds: async () => ({ ids, complete }),
  };
  return { source, index, pages };
}

test('the demo keeps the deleted page unless removals are done on a whole list', () => {
  const broken = play({ removals: false });
  assert.equal(broken.source, 'holiday-returns');
  assert.equal(broken.deleted, true);
  assert.match(broken.answer, /60 days/);

  const fixed = play({ removals: true });
  assert.deepEqual(fixed.ids, ['returns', 'delivery']);
  assert.match(fixed.answer, /30 days/);

  const cut = play({ removals: true, cutShort: true });
  assert.deepEqual(cut.ids, ['holiday-returns', 'returns', 'delivery'], 'a half list removes nothing');
});

test('the first code on the page succeeds and leaves the deleted page', async () => {
  const { nightlySync } = await load(blocks[0]);
  const { source, index, pages } = world();
  assert.deepEqual(await nightlySync(source, index, 0), { updated: 1 });
  assert.equal(pages.has('holiday-returns'), true);
  assert.equal(pages.get('delivery'), 'three days');
});

test('the second code on the page removes what the source no longer lists', async () => {
  const { nightlySync } = await load(blocks[1]);
  const { source, index, pages } = world();
  assert.deepEqual(await nightlySync(source, index, 0), { updated: 1, removed: 1 });
  assert.deepEqual([...pages.keys()], ['returns', 'delivery']);
});

test('the second code removes nothing on a cut or empty list, or when too much would go', async () => {
  const { nightlySync } = await load(blocks[1]);
  const cut = world({ ids: ['delivery'], complete: false });
  assert.equal((await nightlySync(cut.source, cut.index, 0)).problem, 'the list of pages is empty or cut short');
  assert.equal(cut.pages.size, 3);

  const emptied = world({ ids: [] });
  assert.equal((await nightlySync(emptied.source, emptied.index, 0)).problem, 'the list of pages is empty or cut short');
  assert.equal(emptied.pages.size, 3);

  // It says it is whole and names one page of the two that are left.
  const wrong = world({ ids: ['delivery'] });
  assert.deepEqual(await nightlySync(wrong.source, wrong.index, 0), { updated: 1, removed: 0, problem: '2 removals need a person' });
  assert.equal(wrong.pages.size, 3);
});

test('a cap does not stop a wrong listing that stays under it, which the page says', async () => {
  const { nightlySync } = await load(blocks[1]);
  const short = world({ ids: ['delivery', 'holiday-returns'] });
  assert.deepEqual(await nightlySync(short.source, short.index, 0), { updated: 1, removed: 1 });
  assert.equal(short.pages.has('returns'), false);
});
