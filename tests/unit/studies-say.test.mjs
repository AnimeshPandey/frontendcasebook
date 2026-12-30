import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/say-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/say-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/say-${name}.js`, 'utf8');
const all = ['sure', 'keep', 'mark', 'late', 'version'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['short', 'links', 'rtl', 'switch', 'edit'];
const passing = (translatePost) => checks.map((c) => c.passes(translatePost));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, action, failure] of [
    ['sure', 'short', 'offered'],
    ['keep', 'links', 'broke'],
    ['mark', 'rtl', 'backwards'],
    ['late', 'switch', 'flipped'],
    ['version', 'edit', 'stale'],
  ]) {
    assert.deepEqual(without(fix, [action]).wrong, [failure], fix);
    assert.deepEqual(without(null, [action]).wrong, [], `${fix} on`);
  }
});

test('with every fix, any order goes right', () => {
  for (const order of [everything, [...everything].reverse()]) assert.deepEqual(without(null, order).wrong, [], order.join(' '));
  assert.equal(run(['short', 'sure:on']).sure, false);
  assert.equal(run(['sure:on', 'short', 'restart']).sure, true);
  assert.equal(can(run(['short'])).short, false);
});

test('the predict cards show what the model does', () => {
  const { say } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(say.length, 6);
  for (const c of say) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
});

test('the starting code fails and the solution passes all six', () => {
  assert.deepEqual(passing(load(code('broken'))), [false, false, false, false, false, false]);
  assert.deepEqual(passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

const variant = (...swaps) =>
  load(swaps.reduce((out, [from, to]) => {
    assert.ok(out.includes(from), from);
    return out.replace(from, to);
  }, code('fixed')));

test('near misses are rejected', () => {
  for (const [name, translatePost] of Object.entries({
    'ASCII names only': variant(['[@#][\\p{L}\\p{M}\\p{N}_]+', '[@#]\\w+']),
    'mentions translated': variant(['[@#][\\p{L}', '[#][\\p{L}']),
    'links translated': variant(['https?:\\/\\/\\S+|', '']),
    'put back in order of appearance': variant(['const text = out.replace(/⟦(\\d+)⟧/g, (mark, i) => kept[i] ?? mark);', 'let k = 0;\n  const text = out.replace(/⟦\\d+⟧/g, () => kept[k++]);']),
    'a lost placeholder shipped': variant(['return original;\n\n  const text', 'kept.length = kept.length;\n\n  const text']),
    'a copied placeholder shipped': variant(['.length === 2', '.length >= 2']),
    'a failure remembered': variant(['=== 2)) return original;', '=== 2)) return cache.set(key, original).get(key);']),
    'language of the source kept': variant(['lang: target, dir', 'lang: post.lang, dir']),
    'direction of the source kept': variant(['dir: dirOf(target)', 'dir: dirOf(post.lang)']),
    'no Urdu': variant(["'he', 'ur'", "'he'"]),
    'region read as another language': variant(['base(post.lang) === base(target)', 'post.lang === target']),
    'prefix taken as the language': variant(['base(post.lang) === base(target)', 'post.lang.toLowerCase().startsWith(base(target))']),
    'edits share a translation': variant(['[post.id, post.version, target]', '[post.id, target]']),
    'languages share a translation': variant(['[post.id, post.version, target]', '[post.id, post.version]']),
    'posts share a translation': variant(['[post.id, post.version, target]', '[post.version, target]']),
    'nothing remembered': variant(['if (cache.has(key)) return cache.get(key);', '']),
    'writes on the post': variant(['const key =', 'post.lang = post.lang.toLowerCase() + "";\n  post.seen = true;\n  const key =']),
  })) assert.ok(passing(translatePost).includes(false), name);
});
