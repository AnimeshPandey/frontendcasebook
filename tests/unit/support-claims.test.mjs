import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { caseText, checkClaim, MENTION, referenceLinks } from '../../scripts/check-case-sources.mjs';

const { claims, ignore } = JSON.parse(readFileSync(new URL('../../lib/support-claims.json', import.meta.url), 'utf8'));

test('each claim quotes its case and says what web-features should show', () => {
  for (const c of [...claims, ...ignore]) assert.ok(caseText(c.case)?.includes(c.quote), `${c.case}: "${c.quote}" is not in the case`);
  for (const c of claims) {
    assert.ok(!!c.feature !== !!c.key, `${c.case}: name a feature or a key`);
    assert.ok(c.support || c.baseline, `${c.case}: claim support or a Baseline date`);
    if (c.baseline) assert.match(c.baseline, /^(low|high) \d{4}-\d{2}$/);
  }
});

test('every browser version or Baseline date in a case is a listed claim or ignored on purpose', () => {
  const quotes = [...claims, ...ignore];
  const missed = [];
  for (const slug of readdirSync(new URL('../../src/cases/', import.meta.url))) {
    const text = caseText(slug);
    if (!text) continue;
    const spans = quotes.filter((q) => q.case === slug).flatMap((q) => {
      const out = [];
      for (let i = text.indexOf(q.quote); i !== -1; i = text.indexOf(q.quote, i + 1)) out.push([i, i + q.quote.length]);
      return out;
    });
    for (const m of text.matchAll(MENTION)) {
      if (!spans.some(([a, b]) => m.index >= a && m.index < b)) missed.push(`${slug}: "${text.slice(Math.max(0, m.index - 40), m.index + 40)}"`);
    }
  }
  assert.deepEqual(missed, [], 'add these to lib/support-claims.json');
});

test('a claim is compared with web-features support and Baseline dates', () => {
  const data = { features: {
    temporal: { status: { baseline: 'low', baseline_low_date: '2026-12-14', support: { chrome: '144', firefox: '139', safari: '27.3' }, by_compat_key: { 'javascript.builtins.Temporal': { baseline: 'low', baseline_low_date: '2026-12-14', support: { chrome: '144', firefox: '139', safari: '27.3' } } } } },
    'light-dark': { status: { baseline: 'high', baseline_low_date: '2024-05-13', baseline_high_date: '2026-11-13', support: { chrome: '123' } } },
  } };
  const key = 'javascript.builtins.Temporal';
  assert.equal(checkClaim({ key, support: { chrome: '144', safari: '27.3' }, baseline: 'low 2026-12' }, data).verdict, 'ok');
  assert.deepEqual(checkClaim({ key, support: { chrome: '144', safari: null } }, data), { verdict: 'changed', notes: ['Safari supports it now, from 27.3.'] });
  assert.deepEqual(checkClaim({ key, support: { firefox: '138' } }, data).notes, ['web-features gives Firefox 139, not 138.']);
  assert.deepEqual(checkClaim({ key, baseline: 'low 2026-11' }, data).notes, ['web-features dates it 14 Dec 2026, not 2026-11.']);
  assert.deepEqual(checkClaim({ key, baseline: 'high 2026-12' }, data).notes, ['It is not Baseline widely available now.']);
  assert.deepEqual(checkClaim({ feature: 'light-dark', baseline: 'low 2024-05' }, data), { verdict: 'refresh', notes: ['Still true, and it has been Baseline widely available since 13 Nov 2026.'] });
  assert.equal(checkClaim({ key: 'api.Gone', support: { chrome: '1' } }, data).verdict, 'changed');
});

test('reference links are collected once each, with every case that cites them', () => {
  const links = referenceLinks({
    a: { junior: ['<a href="https://example.com/x?a=1&amp;b=2" rel="noopener noreferrer">X</a>'], mid: ['<a href="https://example.com/y">Y</a>'] },
    b: { staff: ['<a href="https://example.com/x?a=1&amp;b=2">X</a>', '<a href="/local/">local</a>'] },
  });
  assert.deepEqual([...links.keys()], ['https://example.com/x?a=1&b=2', 'https://example.com/y']);
  assert.deepEqual([...links.get('https://example.com/x?a=1&b=2')], ['a', 'b']);
});

test('a redirect from a DOI, a latest alias, a site root or to a page under the same path keeps the link as written', async () => {
  const { classify } = await import('../../scripts/lib/links.mjs');
  const at = (finalUrl) => ({ status: 200, finalUrl, body: '<title>Docs</title>' });
  assert.equal(classify('https://doi.org/10.1037/0096-3445.125.4.387', at('https://doi.apa.org/doi/10.1037/0096-3445.125.4.387')), 'ok');
  assert.equal(classify('https://modelcontextprotocol.io/specification/latest', at('https://modelcontextprotocol.io/specification/2026-07-28')), 'ok');
  assert.equal(classify('https://swr.vercel.app/', at('https://vercel.com/oss/swr')), 'ok');
  assert.equal(classify('https://stately.ai/docs/xstate', at('https://stately.ai/docs/xstate/v5')), 'ok');
  assert.equal(classify('https://stately.ai/docs/graph', at('https://stately.ai/docs/xstate/v5/graph')), 'moved');
  assert.equal(classify('https://floating-ui.com/docs/useDismiss', at('https://floating-ui.com/docs/usedismiss')), 'moved');
});

test('a 404 page is dead, but a title that only contains the digits 404 is not', async () => {
  const { classify } = await import('../../scripts/lib/links.mjs');
  const page = (title) => ({ status: 200, finalUrl: 'https://arxiv.org/abs/2404.12272', body: `<title>${title}</title>` });
  assert.equal(classify('https://arxiv.org/abs/2404.12272', page('[2404.12272] Who Validates the Validators?')), 'ok');
  assert.equal(classify('https://arxiv.org/abs/2404.12272', page('404 | arXiv')), 'dead');
  assert.equal(classify('https://arxiv.org/abs/2404.12272', page('Page not found')), 'dead');
});

test('a moved link keeps its fragment, drops a query the original lacked, and points an RFC at its document', async () => {
  const { movedTo } = await import('../../scripts/check-case-sources.mjs');
  assert.equal(movedTo('https://lodash.com/docs/4.17.15#debounce', 'https://lodash.com/docs/4.18.1'), 'https://lodash.com/docs/4.18.1#debounce');
  assert.equal(movedTo('https://ai.google.dev/gemini-api/docs/embeddings', 'https://aistudio.google.com/docs/embeddings?auto_signin=false'), 'https://aistudio.google.com/docs/embeddings');
  assert.equal(movedTo('https://www.rfc-editor.org/rfc/rfc4180', 'https://www.rfc-editor.org/info/rfc4180/'), 'https://www.rfc-editor.org/rfc/rfc4180.html');
  assert.equal(movedTo('https://www.rfc-editor.org/rfc/rfc8216#section-6.3.1', 'https://www.rfc-editor.org/info/rfc8216/'), 'https://www.rfc-editor.org/rfc/rfc8216.html#section-6.3.1');
});
