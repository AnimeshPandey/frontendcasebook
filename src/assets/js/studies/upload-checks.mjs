export const load = (code) => new Function(`${code}\nreturn createComposer;`)();

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function app(create) {
  const sent = [];
  const removed = [];
  const posts = [];
  const composer = create({
    upload(photo, done) {
      const request = { photo, done, aborted: false, abort() { request.aborted = true; } };
      sent.push(request);
      return request;
    },
    remove: (id) => removed.push(id),
    publish: (id, caption) => posts.push([id, caption]),
  });
  const tick = () => new Promise((done) => setTimeout(done));
  const arrive = async (n, id) => { sent[n].done(null, id); await tick(); };
  const fail = async (n) => { sent[n].done(new Error('offline')); await tick(); };
  return { composer, sent, removed, posts, arrive, fail };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!await body(() => app(create));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Sending starts as soon as a photo is picked', async (open) => {
    const a = open();
    a.composer.pick('loaf');
    return a.sent.length === 1 && a.sent[0].photo === 'loaf' && same(a.posts, []);
  }),
  check('Share makes one post, whether or not the photo has arrived', async (open) => {
    const early = open();
    early.composer.pick('loaf');
    early.composer.share('hi');
    early.composer.share('bye');
    const waits = same(early.posts, []);
    await early.arrive(0, 'a');
    const late = open();
    late.composer.pick('loaf');
    await late.arrive(0, 'b');
    late.composer.share('yo');
    late.composer.share('yo');
    return waits && same(early.posts, [['a', 'hi']]) && same(late.posts, [['b', 'yo']]) && same(early.removed.concat(late.removed), []);
  }),
  check('Closing stops the upload and leaves nothing behind', async (open) => {
    const moving = open();
    moving.composer.pick('loaf');
    moving.composer.close();
    const stopped = moving.sent[0].aborted;
    await moving.arrive(0, 'a');
    const done = open();
    done.composer.pick('loaf');
    await done.arrive(0, 'b');
    done.composer.close();
    done.composer.share('x');
    open().composer.close();
    const dropped = open();
    dropped.composer.pick('loaf');
    await dropped.fail(0);
    dropped.composer.close();
    dropped.composer.online();
    return stopped && dropped.sent.length === 1 && same(moving.removed, ['a']) && same(done.removed, ['b']) && same(moving.posts.concat(done.posts, dropped.posts), []);
  }),
  check('The photo on screen is the one posted', async (open) => {
    const arrived = open();
    arrived.composer.pick('loaf');
    await arrived.arrive(0, 'a');
    arrived.composer.pick('slice');
    arrived.composer.share('x');
    const waits = same(arrived.posts, []);
    await arrived.arrive(1, 'b');
    const moving = open();
    moving.composer.pick('loaf');
    moving.composer.pick('slice');
    const stopped = moving.sent[0].aborted && !moving.sent[1].aborted;
    moving.composer.share('y');
    await moving.arrive(0, 'c');
    await moving.arrive(1, 'd');
    const late = open();
    late.composer.pick('loaf');
    late.composer.pick('slice');
    await late.fail(0);
    late.composer.online();
    const calm = late.sent.length === 2 && same(late.removed, []);
    return calm && waits && stopped && same(arrived.posts, [['b', 'x']]) && same(arrived.removed, ['a']) && same(moving.posts, [['d', 'y']]) && same(moving.removed, ['c']);
  }),
  check('A dropped upload is sent again when the signal returns', async (open) => {
    const shared = open();
    shared.composer.pick('loaf');
    shared.composer.share('c');
    await shared.fail(0);
    shared.composer.online();
    const again = shared.sent.length === 2 && shared.sent[1].photo === 'loaf';
    await shared.arrive(1, 'a');
    const writing = open();
    writing.composer.pick('loaf');
    writing.composer.online();
    const once = writing.sent.length === 1;
    await writing.fail(0);
    writing.composer.online();
    writing.composer.online();
    await writing.arrive(1, 'b');
    writing.composer.share('d');
    return again && once && writing.sent.length === 2 && same(shared.posts, [['a', 'c']]) && same(writing.posts, [['b', 'd']]);
  }),
  check('Once shared, nothing can change or remove the post', async (open) => {
    const waiting = open();
    waiting.composer.pick('loaf');
    waiting.composer.share('z');
    waiting.composer.close();
    waiting.composer.pick('slice');
    const alone = waiting.sent.length === 1 && !waiting.sent[0].aborted;
    await waiting.arrive(0, 'a');
    waiting.composer.close();
    const next = open();
    next.composer.pick('loaf');
    await next.arrive(0, 'b');
    next.composer.share('one');
    next.composer.close();
    next.composer.pick('slice');
    await next.arrive(1, 'c');
    next.composer.share('two');
    return alone && same(waiting.posts, [['a', 'z']]) && same(waiting.removed, []) && same(next.posts, [['b', 'one'], ['c', 'two']]) && same(next.removed, []);
  }),
];
