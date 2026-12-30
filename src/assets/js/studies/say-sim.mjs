const APP = ['sure', 'keep', 'mark', 'late', 'version'];

const AR = { text: 'نلتقي يوم السبت!', lang: 'ar', dir: 'rtl' };
const ES = { text: 'Cena en @mariscos_lola, ¡el mejor pulpo! example.com/carta #PulpoFeliz', lang: 'es', dir: 'ltr' };

const start = (kept) => ({ sure: false, keep: false, mark: false, late: false, version: false, ...kept, title: 'Yusra', post: AR, note: 'Translate from Arabic', detected: 'Arabic, set by Yusra', done: [], wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

const scene = (s, title, post, note, detected) => Object.assign(s, { title, post, note, detected });
// A translated post keeps the source's direction unless someone sets it again.
const english = (s, text, from) => ({ text, lang: s.mark ? 'en' : from.lang, dir: s.mark ? 'ltr' : from.dir });

const actions = {
  short(s) {
    say(s, 'Finn posts two words in English: "Super gig!"');
    const post = { text: 'Super gig!', lang: 'en', dir: 'ltr' };
    if (s.sure) {
      scene(s, 'Finn', post, 'No translate button', 'not sure');
      return say(s, 'Two words are too few to be sure, so nothing is offered', 'ok');
    }
    scene(s, 'Finn', post, 'Translate from German', 'German, a weak guess');
    fail(s, 'offered', 'Paula reads English and is offered a translation from German');
  },
  links(s) {
    say(s, 'Paula translates Diego’s Spanish post about dinner');
    const from = 'Translated from Spanish. Show original';
    const detected = 'Spanish, set by Diego';
    if (s.keep) {
      scene(s, 'Diego', english(s, 'Dinner at @mariscos_lola, the best octopus! example.com/carta #PulpoFeliz', ES), from, detected);
      return say(s, 'The name, the link and the hashtag are as Diego wrote them', 'ok');
    }
    scene(s, 'Diego', english(s, 'Dinner at @lola_seafood, the best octopus! example.com/menu #HappyOctopus', ES), from, detected);
    fail(s, 'broke', 'The name, the link and the hashtag were translated, and none of them leads anywhere');
  },
  rtl(s) {
    say(s, 'Paula translates Yusra’s Arabic post');
    scene(s, 'Yusra', english(s, 'See you on Saturday!', AR), 'Translated from Arabic. Show original', 'Arabic, set by Yusra');
    if (s.mark) return say(s, 'The English is marked as English and reads left to right', 'ok');
    fail(s, 'backwards', 'The English is still marked as Arabic, right to left, and its punctuation jumps to the front');
  },
  switch(s) {
    say(s, 'Paula taps Translate, then Show original before the translation arrives');
    if (s.late) {
      scene(s, 'Yusra', AR, 'Translate from Arabic', 'Arabic, set by Yusra');
      return say(s, 'The translation arrives, nobody is waiting, and it is dropped', 'ok');
    }
    scene(s, 'Yusra', english(s, 'See you on Saturday!', AR), 'Translated from Arabic. Show original', 'Arabic, set by Yusra');
    fail(s, 'flipped', 'The late translation replaces the original Paula asked for');
  },
  edit(s) {
    say(s, 'Paula translated Yusra’s post. Yusra then changes Saturday to Sunday, and Paula translates again');
    const detected = 'Arabic, set by Yusra';
    if (s.version) {
      scene(s, 'Yusra', english(s, 'See you on Sunday!', AR), 'Translated from Arabic. Show original', detected);
      return say(s, 'The edit is a new thing to translate', 'ok');
    }
    scene(s, 'Yusra', english(s, 'See you on Saturday!', AR), 'Translated from Arabic. Show original', detected);
    fail(s, 'stale', 'Paula reads Saturday while the post says Sunday');
  },
};

export const can = (s) => Object.fromEntries(Object.keys(actions).map((a) => [a, !s.done.includes(a)]));

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const kept = Object.fromEntries(APP.map((k) => [k, state[k]]));
  if (verb === 'restart') return start(kept);
  const s = { ...state, done: [...state.done], wrong: [...state.wrong], log: [...state.log] };
  // The boxes are chosen before the first press.
  if (arg && APP.includes(verb)) s[verb] = s.done.length ? s[verb] : arg === 'on';
  else if (can(s)[verb]) {
    actions[verb](s);
    s.done.push(verb);
  }
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ title: s.title, text: s.post.text, dir: s.post.dir, note: s.note, wrong: s.wrong });
