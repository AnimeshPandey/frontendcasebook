export const load = (code) => new Function(`${code}\nreturn createUpload;`)();

const failed = (status) => Object.assign(new Error(`failed ${status}`), { status });

// Data is a string, so its length is its size in bytes.
const video = (data, lastModified = 1) => ({ name: 'wedding.mp4', size: data.length, lastModified, slice: (from, to) => data.slice(from, to) });
const OLD = 'abcdefghij';

const world = () => {
  const w = { got: {}, n: 0, offsets: [], sizes: [], kept: new Map(), saves: 0, left: Infinity, keep: Infinity, lose: 0, busy: false };
  const find = (id) => {
    if (w.left <= 0) throw failed(0);
    if (!(id in w.got)) throw failed(404);
  };
  w.env = {
    chunk: 4,
    server: {
      start: async () => {
        if (w.left <= 0) throw failed(0);
        w.got[`s${++w.n}`] = '';
        return `s${w.n}`;
      },
      ask: async (id) => {
        find(id);
        if (w.busy) {
          w.busy = false;
          throw failed(500);
        }
        return w.got[id].length;
      },
      send: async (id, offset, data) => {
        find(id);
        if (offset !== w.got[id].length) throw failed(409);
        w.left -= 1;
        w.offsets.push(offset);
        w.sizes.push(data.length);
        w.got[id] += data.slice(0, w.keep);
        // The piece lands, and the reply is lost.
        if (w.offsets.length === w.lose) throw failed(0);
        return w.got[id].length;
      },
    },
    store: {
      get: (key) => w.kept.get(key) ?? null,
      set: (key, value) => {
        w.saves += 1;
        w.kept.set(key, value);
      },
      delete: (key) => w.kept.delete(key),
    },
  };
  return w;
};

// A loop that never moves on must not hang the run.
const soon = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 100, 'still sending'))]);

const check = (name, body) => ({
  name,
  async passes(createUpload) {
    try {
      const w = world();
      return await body(w, () => createUpload(w.env));
    } catch {
      return false;
    }
  },
});

const stopAfterTwo = async (w, open) => {
  w.left = 2;
  const first = await soon(open()(video(OLD)));
  w.left = Infinity;
  return first;
};

export const checks = [
  check('The whole file arrives, in pieces no bigger than a chunk', async (w, open) => {
    const result = await soon(open()(video(OLD)));
    return result === 'done' && w.got.s1 === OLD && w.sizes.every((size) => size <= 4);
  }),
  check('When the server keeps less than was sent, the next piece starts there', async (w, open) => {
    w.keep = 3;
    const result = await soon(open()(video(OLD)));
    return result === 'done' && w.got.s1 === OLD;
  }),
  check('After a break, a new page carries on in the same upload', async (w, open) => {
    w.lose = 2;
    const first = await soon(open()(video(OLD)));
    const second = await soon(open()(video(OLD)));
    return first === 'paused' && second === 'done' && w.n === 1 && w.got.s1 === OLD && w.offsets.join() === '0,4,8';
  }),
  check('An expired upload is replaced with a new one', async (w, open) => {
    await stopAfterTwo(w, open);
    w.busy = true;
    const busy = await soon(open()(video(OLD)));
    const kept = w.n === 1;
    delete w.got.s1;
    const result = await soon(open()(video(OLD)));
    return busy === 'paused' && kept && result === 'done' && w.n === 2 && w.got.s2 === OLD;
  }),
  check('A changed file with the same name starts again', async (w, open) => {
    await stopAfterTwo(w, open);
    const trimmed = await soon(open()(video('abcdefghi')));
    const edited = await soon(open()(video('ABCDEFGHIJ', 2)));
    return trimmed === 'done' && w.got.s2 === 'abcdefghi' && edited === 'done' && w.got.s3 === 'ABCDEFGHIJ';
  }),
  check('A finished upload is forgotten', async (w, open) => {
    const result = await soon(open()(video(OLD)));
    return result === 'done' && w.saves > 0 && w.kept.size === 0;
  }),
];
