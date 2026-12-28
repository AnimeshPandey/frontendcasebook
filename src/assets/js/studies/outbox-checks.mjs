export const load = (code) => new Function(`${code}\nreturn createOutbox;`)();

// A pretend server. Sends made together answer newest first, so they overtake.
function server() {
  const rows = new Map();
  let flying = 0;
  const s = { online: true, loseNext: false, texts: () => [...rows.values()] };
  s.send = ({ id, text }) => {
    const delay = Math.max(1, 12 - 4 * flying++);
    return new Promise((resolve, reject) => setTimeout(() => {
      flying -= 1;
      if (!s.online) return reject(new Error('offline'));
      if (!rows.has(id)) rows.set(id, text);
      if (s.loseNext) { s.loseNext = false; return reject(new Error('reply lost')); }
      return resolve();
    }, delay));
  };
  return s;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const check = (name, body) => ({
  name,
  async passes(createOutbox) {
    const s = server();
    let n = 0;
    try {
      return await body(s, createOutbox(s.send, () => `m${++n}`));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Shows a clock until the server answers', async (s, box) => {
    const done = box.add('hi');
    await null;
    const early = box.messages[0].status;
    await done;
    return early === 'clock' && box.messages[0].status === 'sent';
  }),
  check('A lost reply, then a retry, leaves one copy', async (s, box) => {
    s.loseNext = true;
    await box.add('hi');
    await box.retry();
    return same(s.texts(), ['hi']) && box.messages[0].status === 'sent';
  }),
  check('Messages typed offline arrive in the order typed', async (s, box) => {
    s.online = false;
    for (const t of ['one', 'two', 'three']) await box.add(t);
    s.online = true;
    await box.retry();
    return same(s.texts(), ['one', 'two', 'three']);
  }),
  check('A new message does not overtake one still waiting', async (s, box) => {
    s.online = false;
    await box.add('one');
    s.online = true;
    await box.add('two');
    await box.retry();
    return same(s.texts(), ['one', 'two']);
  }),
  check('Two messages typed quickly keep their order', async (s, box) => {
    await Promise.all([box.add('one'), box.add('two')]);
    return same(s.texts(), ['one', 'two']);
  }),
];
