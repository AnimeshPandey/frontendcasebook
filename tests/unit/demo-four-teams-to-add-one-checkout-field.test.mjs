import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/four-teams-to-add-one-checkout-field.js');
const pct = (n) => Math.round((n / m.N) * 100);
const nums = (x) => [x.crossing, pct(x.crossing), x.meanTeams.toFixed(2), x.leadDays.toFixed(2)];

test('by layer: 1,562 of 2,000 (78%) need 2+ teams; the gift field needs all 4 layer teams', () => {
  const r = m.run('broken');
  assert.deepEqual(nums(r.inPlace), [1562, 78, '2.04', '2.56']);
  assert.deepEqual([r.gift.length, r.giftDays], [4, 5.5]);
  assert.deepEqual(Object.values(r.inPlace.perTeam).map(pct).sort(), [47, 52, 52, 53]);
});

test('co-change clusters are the 6 product areas plus the 4 shared modules alone', () => {
  const g = m.cluster(m.PRS, m.MODULES, 0.08);
  assert.equal(g.filter((x) => x.length === 4 && new Set(x.map((y) => y.split('/')[0])).size === 1).length, 6);
  assert.deepEqual(g.filter((x) => x.length === 1).flat().sort(), [...m.SHARED].sort());
});

test('by product area: 25%, 1.40 days, one team for the gift field; 9% and 1.14 days with releases', () => {
  const r = m.run('fixed');
  assert.deepEqual(nums(r.inPlace), [499, 25, '1.27', '1.40']);
  assert.deepEqual([r.gift, r.giftDays], [['@acme/checkout'], 1]);
  assert.deepEqual(nums(r.released), [186, 9, '1.09', '1.14']);
  assert.deepEqual(r.inPlace.unowned, []);
});

test('the last matching line wins, so a catch-all at the bottom takes all 2,000', () => {
  const file = m.run('fixed').file;
  const bottom = m.route(m.PRS, `${file}\n* @acme/platform`);
  assert.deepEqual([bottom.crossing, bottom.perTeam['@acme/platform']], [0, 2000]);
  assert.equal(m.route(m.PRS, `* @acme/platform\n${file}`).crossing, 499);
  assert.deepEqual(m.ownersOf('src/checkout/api/order.ts', m.parse('/src/checkout/ @acme/checkout\n* @acme/platform')), ['@acme/platform']);
  assert.deepEqual(m.route(m.PRS, file.replace(/^\/src\/i18n\/.*$/m, '')).unowned, ['i18n']);
});
