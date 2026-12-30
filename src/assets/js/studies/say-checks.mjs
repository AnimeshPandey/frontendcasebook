export const load = (code) => new Function(`${code}\nreturn translatePost;`)();

const WORDS = { cena: 'dinner', en: 'at', el: 'the', mejor: 'best', pulpo: 'octopus', hoy: 'today', abre: 'opens', hola: 'hello', adios: 'goodbye' };

// Records what it was sent, so a check can tell what left the page.
const translator = (change = (text) => text) => {
  const sent = [];
  const asked = [];
  const translate = (text, from, to) => {
    sent.push(text);
    asked.push(`${from}>${to}`);
    return change(text.replace(/\p{L}+/gu, (word) => WORDS[word] ?? word));
  };
  return { translate, sent, asked };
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

const PAGE = 'https://example.com/$$cena#hoy';

export const checks = [
  check('Links, names and hashtags come through untouched', (run) => {
    const t = translator();
    const source = post({ text: `cena en @pulpo_2x el mejor #sueño #नमस्ते ${PAGE}` });
    const before = JSON.stringify(source);
    const got = run(source, 'en', t.translate, new Map());
    return same(got, `dinner at @pulpo_2x the best #sueño #नमस्ते ${PAGE}`, 'en', 'ltr', 'es')
      && t.asked.join() === 'es>en' && !/pulpo|2x|ño|[\u0900-\u097F]|example/.test(t.sent[0]) && JSON.stringify(source) === before;
  }),
  check('When the translation moves them, they move with it', (run) => {
    const t = translator((text) => text.split(' ').reverse().join(' '));
    const got = run(post({ text: 'hola @lola abre #hoy adios http://example.com/a' }), 'en', t.translate, new Map());
    return got.text === 'http://example.com/a goodbye #hoy opens @lola hello';
  }),
  check('A lost or copied placeholder means the original is shown, and tried again later', (run) => {
    const source = post({ lang: 'he', text: '@lola abre hoy #mejor' });
    const cache = new Map();
    const words = (change) => translator((text) => change(text.split(' ')).join(' ')).translate;
    const failed = [(w) => w.slice(1), (w) => w.slice(0, -1), (w) => [w[0], ...w], (w) => [...w, w.at(-1)]].map((change) => run(source, 'en', words(change), cache));
    const later = run(source, 'en', translator().translate, cache);
    return failed.every((got) => same(got, source.text, 'he', 'rtl', null)) && same(later, '@lola opens today #mejor', 'en', 'ltr', 'he');
  }),
  check('Language and direction describe the text on screen', (run) => [
    ['es', 'ar', 'rtl'],
    ['es', 'he-IL', 'rtl'],
    ['en', 'fa', 'rtl'],
    ['en', 'ur', 'rtl'],
    ['ar', 'en', 'ltr'],
    ['he', 'es', 'ltr'],
  ].every(([lang, target, dir]) => {
    const t = translator();
    return same(run(post({ lang }), target, t.translate, new Map()), 'hello', target, dir, lang) && t.asked.join() === `${lang}>${target}`;
  })),
  check('Nothing is translated when the reader already reads the language', (run) => {
    const t = translator();
    const got = [['es-MX', 'es', 'ltr'], ['en', 'en-GB', 'ltr'], ['ES', 'es', 'ltr'], ['ar-EG', 'AR', 'rtl']].every(([lang, target, dir]) => same(run(post({ lang }), target, t.translate, new Map()), 'hola', lang, dir, null));
    const other = run(post({ lang: 'fil' }), 'fi', t.translate, new Map());
    return got && other.from === 'fil' && t.sent.length === 1;
  }),
  check('Asked twice, translated once; an edit or another language is new', (run) => {
    const t = translator();
    const cache = new Map();
    const ask = (more, target = 'en') => run(post(more), target, t.translate, cache);
    const twice = [ask(), ask()];
    const once = t.sent.length === 1;
    const edited = ask({ version: 2, text: 'adios' }).text;
    const italian = ask({ id: 'b', lang: 'it' });
    const near = [ask({ id: 'x1', version: 1 }), ask({ id: 'x', version: 11, text: 'hoy' })];
    ask({}, 'fr');
    return once && twice.every((got) => same(got, 'hello', 'en', 'ltr', 'es')) && edited === 'goodbye' && italian.from === 'it' && near[1].text === 'today' && t.sent.length === 6;
  }),
];
