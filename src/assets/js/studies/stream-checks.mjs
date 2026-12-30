export const load = (code) => new Function(`${code}\nreturn createAnswer;`)();

const bytes = (text) => new TextEncoder().encode(text);

function answer(create) {
  const seen = [];
  const view = { bottom: true, cancels: 0 };
  const it = create({
    render(blocks, status) {
      seen.push({ blocks: blocks.map(({ code, text, open }) => ({ code: !!code, text, open: !!open })), status });
      // New text pushes the end out of view until something follows it.
      view.bottom = false;
    },
    atBottom: () => view.bottom,
    follow() {
      view.bottom = true;
      view.follows = (view.follows || 0) + 1;
    },
    cancel() {
      view.cancels += 1;
    },
  });
  const now = () => seen.at(-1) || { blocks: [], status: '' };
  return {
    it,
    view,
    seen,
    write: (text) => it.chunk(bytes(text)),
    text: () => now().blocks.map((b) => b.text).join('|'),
    shape: () => now().blocks.map((b) => `${b.code ? (b.open ? 'open' : 'code') : 'text'}:${b.text}`).join('|'),
    status: () => now().status,
  };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body(() => answer(create));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('A character split across two chunks stays whole', (open) => {
    const a = open();
    const all = bytes('a — café');
    for (const [from, to] of [[0, 3], [3, 9], [9]]) a.it.chunk(all.slice(from, to));
    return a.text() === 'a — café' && a.seen.every((s) => s.blocks.every((b) => !b.text.includes('\uFFFD')));
  }),
  check('Code is drawn as code, open until its fence closes', (open) => {
    const a = open();
    a.write('Run this:\n```sh\ndu -sh');
    const half = a.shape() === 'text:Run this:|open:du -sh';
    a.write(' .\n```\nDone.');
    const whole = a.shape() === 'text:Run this:|code:du -sh .|text:Done.';
    const c = open();
    c.write('Type ``` to open a block:\n```\nls\n```');
    return half && whole && c.shape() === 'text:Type ``` to open a block:|code:ls';
  }),
  check('The view follows only a reader who was at the end', (open) => {
    const a = open();
    a.write('one');
    a.write(' two');
    const kept = a.view.bottom === true;
    a.view.bottom = false;
    const before = a.view.follows;
    a.write(' three');
    a.it.final('end_turn');
    a.it.close();
    return kept && a.view.follows === before;
  }),
  check('An answer with no last word, or out of room, is marked cut off', (open) => {
    const a = open();
    a.write('half an answ');
    const writing = a.status() === 'writing';
    a.it.close();
    a.it.stop();
    const c = open();
    c.write('out of ro');
    c.it.final('max_tokens');
    c.it.close();
    return writing && a.status() === 'cut' && a.text() === 'half an answ' && a.view.cancels === 0 && c.status() === 'cut';
  }),
  check('A finished answer is marked complete, and stays so', (open) => {
    const a = open();
    a.write('all of it');
    a.it.final('end_turn');
    const done = a.status() === 'complete';
    a.it.close();
    a.it.stop();
    return done && a.status() === 'complete' && a.text() === 'all of it' && a.view.cancels === 0;
  }),
  check('Stop cancels once and ignores what still arrives', (open) => {
    const a = open();
    a.write('one');
    a.it.stop();
    a.it.stop();
    a.write(' two');
    a.it.close();
    const stopped = a.status() === 'stopped';
    a.it.final('end_turn');
    return stopped && a.view.cancels === 1 && a.status() === 'stopped' && a.text() === 'one';
  }),
];
