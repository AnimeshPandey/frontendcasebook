export const load = (code) => new Function(`${code}\nreturn translatePost;`)();

const WORDS = { cena: 'dinner', en: 'at', el: 'the', mejor: 'best', pulpo: 'octopus', hoy: 'today', abre: 'opens', hola: 'hello', adios: 'goodbye' };

// Records what it was sent, so a check can tell what left the page.
const translator = (change = (text) => text) => {
  const sent = [];
  const translate = (text) => {
    sent.push(text);
    return change(text.replace(/\p{L}+/gu, (word) => WORDS[word] ?? word));
  };
  return { translate, sent };
};

const post = (more) => ({ id: 'a', version: 1, lang: 'es', text: 'hola', ...more });

const same = (got, text, lang, dir, from) => got.text === text && got.lang === lang && got.dir === dir && (got.from ?? null) === from;

const check = (name, body) => ({
  name,
  passes(translatePost) {
    try {
      return body(translatePost);
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Links, names and hashtags come through untouched', (run) => {
    const t = translator();
    const source = post({ text: 'cena en @pulpo el mejor #sueño #hoy https://example.com/cena' });
    const before = JSON.stringify(source);
    const got = run(source, 'en', t.translate, new Map());
    return same(got, 'dinner at @pulpo the best #sueño #hoy https://example.com/cena', 'en', 'ltr', 'es')
      && t.sent.length === 1 && !/[@#]|:\/\/|ño/.test(t.sent[0]) && JSON.stringify(source) === before;
  }),
  check('When the translation moves them, they move with it', (run) => {
    const t = translator((text) => text.split(' ').reverse().join(' '));
    const got = run(post({ text: 'hola @lola abre #hoy adios http://example.com/a' }), 'en', t.translate, new Map());
    return got.text === 'http://example.com/a goodbye #hoy opens @lola hello';
  }),
  check('A lost or copied placeholder means the original is shown, and tried again later', (run) => {
    const source = post({ lang: 'he', text: '@lola abre hoy' });
    const cache = new Map();
    const lost = run(source, 'en', translator((text) => text.split(' ').slice(1).join(' ')).translate, cache);
    const copied = run(source, 'en', translator((text) => `${text.split(' ')[0]} ${text}`).translate, cache);
    const later = run(source, 'en', translator().translate, cache);
    return same(lost, source.text, 'he', 'rtl', null) && same(copied, source.text, 'he', 'rtl', null) && same(later, '@lola opens today', 'en', 'ltr', 'he');
  }),
  check('Language and direction describe the text on screen', (run) => [
    ['es', 'ar', 'ar', 'rtl'],
    ['es', 'he-IL', 'he-IL', 'rtl'],
    ['en', 'fa', 'fa', 'rtl'],
    ['en', 'ur', 'ur', 'rtl'],
    ['ar', 'en', 'en', 'ltr'],
    ['he', 'es', 'es', 'ltr'],
  ].every(([lang, target, shown, dir]) => same(run(post({ lang }), target, translator().translate, new Map()), 'hello', shown, dir, lang))),
  check('Nothing is translated when the reader already reads the language', (run) => {
    const t = translator();
    const got = [['es-MX', 'es', 'ltr'], ['en', 'en-GB', 'ltr'], ['ar-EG', 'AR', 'rtl']].every(([lang, target, dir]) => same(run(post({ lang }), target, t.translate, new Map()), 'hola', lang, dir, null));
    const other = run(post({ lang: 'fil' }), 'fi', t.translate, new Map());
    return got && other.from === 'fil' && t.sent.length === 1;
  }),
  check('Asked twice, translated once; an edit or another language is new', (run) => {
    const t = translator();
    const cache = new Map();
    const ask = (more, target = 'en') => run(post(more), target, t.translate, cache).text;
    const first = [ask(), ask()];
    const once = t.sent.length === 1;
    const edited = ask({ version: 2, text: 'adios' });
    const other = ask({ id: 'b', text: 'hoy' });
    ask({}, 'fr');
    return once && first.join() === 'hello,hello' && edited === 'goodbye' && other === 'today' && t.sent.length === 4;
  }),
];
