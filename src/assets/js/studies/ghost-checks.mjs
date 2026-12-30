export const load = (code) => new Function(`${code}\nreturn createSuggester;`)();

const settle = () => new Promise((done) => setTimeout(done));

function open(create) {
  const box = { text: '', ghost: '', asks: [], inserted: [], timers: [] };
  const it = create({
    ask: (text, signal) => new Promise((resolve, reject) => box.asks.push({ text, signal, resolve, reject })),
    show: (ghost) => (box.ghost = ghost),
    later: (fn, ms) => {
      const timer = { fn, ms, on: true };
      box.timers.push(timer);
      return () => (timer.on = false);
    },
    accept: (part) => {
      box.inserted.push(part);
      it.typed((box.text += part));
    },
  });
  const type = (more) => it.typed((box.text += more));
  const pause = async () => {
    for (const timer of box.timers.splice(0)) if (timer.on) timer.fn();
    await settle();
  };
  const reply = async (suggestion, ask = box.asks.at(-1)) => {
    ask.resolve(suggestion);
    await settle();
  };
  const suggest = async (text, suggestion) => {
    type(text);
    await pause();
    await reply(suggestion);
  };
  return { it, box, type, pause, reply, suggest };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!(await body(() => open(create)));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Typing what is suggested keeps the rest showing, without asking again', async (start) => {
    const a = start();
    await a.suggest('x = ', 'items.length');
    const first = a.box.ghost;
    a.type('i');
    a.type('te');
    const along = a.box.ghost;
    await a.pause();
    return first === 'items.length' && along === 'ms.length' && a.box.ghost === 'ms.length' && a.box.asks.length === 1;
  }),
  check('Typing something else hides it, and asks about the new text', async (start) => {
    const a = start();
    await a.suggest('x = ', 'items.length');
    a.type('p');
    const hidden = a.box.ghost === '' && a.box.asks.length === 1;
    await a.pause();
    const asked = a.box.asks.at(-1).text;
    await a.reply('rice');
    const b = start();
    await b.suggest('x = ', 'ok');
    b.type('ok');
    const done = b.box.ghost === '';
    await b.pause();
    const c = start();
    await c.suggest('x = ', 'items');
    c.type('xt');
    return hidden && asked === 'x = p' && a.box.asks.length === 2 && a.box.ghost === 'rice' && done && b.box.asks.length === 2 && c.box.ghost === '';
  }),
  check('One request after a pause of 100 to 300 ms, not one per key', async (start) => {
    const a = start();
    a.type('a');
    a.type('b');
    a.type('c');
    const early = a.box.asks.length;
    const waits = a.box.timers.filter((t) => t.on);
    const fair = waits.length > 0 && waits.every((t) => t.ms >= 100 && t.ms <= 300);
    await a.pause();
    return early === 0 && fair && a.box.asks.length === 1 && a.box.asks[0].text === 'abc';
  }),
  check('A late answer to old text is never shown, and its request is aborted', async (start) => {
    const a = start();
    a.type('x = ');
    await a.pause();
    a.type('p');
    const [old] = a.box.asks;
    const aborted = old.signal.aborted;
    await a.reply('items.length', old);
    const quiet = a.box.ghost === '';
    await a.pause();
    await a.reply('rice');
    const b = start();
    b.type('x = ');
    await b.pause();
    b.type('p');
    await b.pause();
    await b.reply('rice');
    await b.reply('items.length', b.box.asks[0]);
    return aborted && quiet && a.box.ghost === 'rice' && b.box.ghost === 'rice';
  }),
  check('Tab and Escape act only when something shows, and Escape keeps it away', async (start) => {
    const a = start();
    const idle = a.it.tab() === false && a.it.escape() === false && a.it.acceptWord() === false && a.box.inserted.length === 0;
    await a.suggest('x = ', 'items');
    a.type('it');
    const used = a.it.tab() === true && a.box.inserted.join() === 'ems' && a.box.ghost === '' && a.it.tab() === false;
    const b = start();
    await b.suggest('x = ', 'items');
    const gone = b.it.escape() === true && b.box.ghost === '' && b.it.tab() === false && b.box.inserted.length === 0;
    const c = start();
    c.type('x = ');
    await c.pause();
    c.it.escape();
    const aborted = c.box.asks[0].signal.aborted;
    await c.reply('items');
    const d = start();
    d.type('x = ');
    d.it.escape();
    await d.pause();
    return idle && used && gone && aborted && c.box.ghost === '' && d.box.asks.length === 0;
  }),
  check('One word can be taken, and the rest stays', async (start) => {
    const a = start();
    await a.suggest('x = ', 'items.length + tax');
    const steps = [];
    for (let i = 0; i < 4; i++) {
      a.it.acceptWord();
      steps.push([a.box.inserted.at(-1), a.box.ghost]);
    }
    return JSON.stringify(steps) === JSON.stringify([['items', '.length + tax'], ['.', 'length + tax'], ['length', ' + tax'], [' +', ' tax']]) && a.box.asks.length === 1;
  }),
];
