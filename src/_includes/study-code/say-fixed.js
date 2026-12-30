const RTL = ['ar', 'fa', 'he', 'ur'];
const KEEP = /https?:\/\/\S+|[@#][\p{L}\p{M}\p{N}_]+/gu;

const base = (tag) => tag.split('-')[0].toLowerCase();
const dirOf = (tag) => (RTL.includes(base(tag)) ? 'rtl' : 'ltr');

function translatePost(post, target, translate, cache) {
  const original = { text: post.text, lang: post.lang, dir: dirOf(post.lang), from: null };
  if (base(post.lang) === base(target)) return original;

  const key = JSON.stringify([post.id, post.version, target]);
  if (cache.has(key)) return cache.get(key);

  const kept = [];
  const safe = post.text.replace(KEEP, (found) => `⟦${kept.push(found) - 1}⟧`);
  const out = translate(safe, post.lang, target);
  if (!kept.every((_, i) => out.split(`⟦${i}⟧`).length === 2)) return original;

  const text = out.replace(/⟦(\d+)⟧/g, (mark, i) => kept[i] ?? mark);
  const result = { text, lang: target, dir: dirOf(target), from: post.lang };
  cache.set(key, result);
  return result;
}
