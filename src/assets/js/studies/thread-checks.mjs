export const load = (code) => new Function(`${code}\nreturn createThread;`)();

const says = (t) => t.path().map((m) => m.text).join(' ');
const counts = (t, id) => `${t.versions(id).index}/${t.versions(id).total}`;

function chat(create) {
  const t = create();
  const q1 = t.add(null, 'user', 'a');
  const r1 = t.add(q1, 'bot', 'b');
  const q2 = t.add(r1, 'user', 'c');
  const r2 = t.add(q2, 'bot', 'd');
  return { t, q1, r1, q2, r2 };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return body(create);
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Shows the messages in order', (create) => says(chat(create).t) === 'a b c d'),
  check('An edit keeps the old version and its replies', (create) => {
    const { t, q1 } = chat(create);
    const again = t.edit(q1, 'e');
    if (counts(t, again) !== '2/2') return false;
    const third = t.edit(again, 'f');
    if (counts(t, third) !== '3/3') return false;
    t.choose(q1);
    return says(t) === 'a b c d' && counts(t, q1) === '1/3';
  }),
  check('The screen holds one branch only', (create) => {
    const { t, q1 } = chat(create);
    const again = t.edit(q1, 'e');
    t.add(again, 'bot', 'f');
    return says(t) === 'e f';
  }),
  check('Switching back returns to where you were further down', (create) => {
    const { t, q1, r1, q2 } = chat(create);
    const other = t.edit(q2, 'x');
    t.add(other, 'bot', 'y');
    t.choose(q2);
    const top = t.edit(q1, 'e');
    const deep = t.add(t.add(top, 'bot', 'f'), 'user', 'g');
    t.edit(deep, 'h');
    t.choose(q1);
    if (says(t) !== 'a b c d') return false;
    t.choose(other);
    t.choose(top);
    t.choose(q1);
    if (says(t) !== 'a b x y') return false;
    t.add(r1, 'user', 'z');
    return says(t) === 'a b z';
  }),
  check('A late reply lands under its question without moving the reader', (create) => {
    const { t, q1, r2 } = chat(create);
    const q3 = t.add(r2, 'user', 'g');
    const again = t.edit(q1, 'e');
    t.add(q3, 'bot', 'h');
    if (says(t) !== 'e') return false;
    t.choose(q1);
    return says(t) === 'a b c d g h' && counts(t, again) === '2/2';
  }),
  check('An edit deep in the thread leaves what is above it alone', (create) => {
    const { t, q2 } = chat(create);
    const other = t.edit(q2, 'x');
    return says(t) === 'a b x' && counts(t, other) === '2/2';
  }),
];
