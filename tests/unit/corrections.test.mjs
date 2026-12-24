import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { parseLog, fromChecks, lastChecked, gitCorrections } = require('../../lib/corrections.js');

describe('parseLog', () => {
  const log = [
    'aaa\t2026-12-18\tfix(cases): correct seven live cases, rebuild five demos (#130)',
    'bbb\t2026-12-17\tStory mode for five more cases, with font facts corrected (#108)',
    'ccc\t2026-12-12\tFix what the phone-first design review found (#64)',
    'ddd\t2026-12-24\tCases: fix 14 moved reference links, archiving three Polaris pages (#231)',
    'eee\t2026-12-17\tfix(cases): fact check, batch 1 (#110)',
  ].join('\n');

  it('keeps commits that correct what a case says, and drops design fixes', () => {
    assert.deepEqual(parseLog(log).map((c) => c.hash), ['aaa', 'bbb', 'ddd', 'eee']);
  });

  it('writes the subject as a sentence and keeps the pull request number', () => {
    const [a, , d] = parseLog(log);
    assert.equal(a.subject, 'Correct seven live cases, rebuild five demos');
    assert.equal(a.pr, 130);
    assert.equal(a.date, '2026-12-18');
    assert.equal(d.subject, 'Fix 14 moved reference links, archiving three Polaris pages');
  });
});

describe('fromChecks', () => {
  const checks = [{ slug: 'a', date: '2026-12-19', note: 'Invented result removed.' }, { slug: 'b', date: '2026-12-19', note: 'Symptoms added.' }];

  it('returns the check record behind each listed correction', () => {
    assert.deepEqual(fromChecks([{ slug: 'a', date: '2026-12-19' }], checks), [checks[0]]);
  });

  it('stops the build for a correction with no check behind it', () => {
    assert.throws(() => fromChecks([{ slug: 'a', date: '2026-12-01' }], checks), /no check record/);
  });
});

describe('lastChecked', () => {
  it('gives each case the date of its latest check', () => {
    const got = lastChecked([{ slug: 'a', date: '2026-12-18' }, { slug: 'a', date: '2026-12-19' }, { slug: 'b', date: '2026-12-17' }]);
    assert.deepEqual(got, { a: '2026-12-19', b: '2026-12-17' });
  });
});

describe('the real records', () => {
  it('every listed correction has a fact-check record', () => {
    fromChecks(require('../../src/_data/corrections.json'), require('../../src/_data/checks.json'));
  });

  it('reads correction commits from this repository with the cases they changed', () => {
    const got = gitCorrections();
    const batch = got.find((c) => c.pr === 130);
    assert.ok(batch, 'PR 130 is a correction');
    assert.ok(batch.slugs.length >= 5, batch.slugs.join());
  });
});
