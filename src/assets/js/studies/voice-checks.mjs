export const load = (code) => new Function(`${code}\nreturn createInterrupter;`)();

// A stand-in speaker and server, with a clock the checks move by hand.
function world(create) {
  let now = 5000;
  let timers = [];
  let queue = [];
  let startedAt = 0;
  const w = { sent: [], played: [], stops: 0 };
  const playing = () => {
    let left = now - startedAt;
    for (const part of queue) {
      if (left < part.ms) return part.item;
      left -= part.ms;
    }
    return null;
  };
  const heardOf = (item) => {
    let left = now - startedAt;
    let sum = 0;
    for (const part of queue) {
      if (part.item === item) sum += Math.max(0, Math.min(part.ms, left));
      left -= part.ms;
    }
    return sum;
  };
  const voice = create({
    play: (item, chunk) => {
      if (!playing()) {
        queue = [];
        startedAt = now;
      }
      queue.push({ item, ms: chunk.ms });
      w.played.push(item);
    },
    stop: () => {
      w.stops += 1;
      queue = [];
    },
    playing,
    played: heardOf,
    send: (event) => w.sent.push({ ...event }),
    later: (fn, ms) => timers.push({ at: now + ms, fn }),
  });
  w.voice = voice;
  w.answer = (item, parts = 5) => {
    for (let i = 0; i < parts; i += 1) voice.onAudio(item, { ms: 1000 });
  };
  w.pass = (ms) => {
    const end = now + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      if (!timers.length || timers[0].at > end) break;
      const next = timers.shift();
      now = next.at;
      next.fn();
    }
    now = end;
  };
  w.talk = (ms) => {
    voice.onSpeechStart();
    w.pass(ms);
  };
  w.of = (type) => w.sent.filter((event) => event.type === type);
  return w;
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body(() => world(create));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Speech that lasts 300 ms stops the sound, and no sooner', (make) => {
    const w = make();
    w.answer('a');
    w.pass(1000);
    w.talk(299);
    if (w.stops) return false;
    w.pass(2);
    return w.stops === 1;
  }),
  check('A short sound, or two in a row, changes nothing', (make) => {
    const w = make();
    w.answer('a');
    w.pass(500);
    w.talk(200);
    w.voice.onSpeechStop();
    w.pass(50);
    w.talk(100);
    w.voice.onSpeechStop();
    w.pass(1000);
    return !w.stops && !w.sent.length && w.played.length === 5;
  }),
  check('The server is told exactly how much was heard', (make) => {
    const w = make();
    w.answer('a');
    w.pass(1000);
    w.talk(300);
    w.pass(2000);
    const cuts = w.of('conversation.item.truncate');
    return cuts.length === 1 && cuts[0].item_id === 'a' && cuts[0].content_index === 0
      && Math.abs(cuts[0].audio_end_ms - 1300) <= 1 && Number.isInteger(cuts[0].audio_end_ms);
  }),
  check('Late audio for that answer is not played, and the next answer is', (make) => {
    const w = make();
    w.answer('a', 2);
    w.pass(500);
    w.talk(400);
    w.voice.onSpeechStop();
    w.voice.onAudio('a', { ms: 1000 });
    w.voice.onDone('a');
    w.voice.onAudio('a', { ms: 1000 });
    if (w.played.length !== 2) return false;
    w.voice.onAudio('b', { ms: 1000 });
    if (w.played.at(-1) !== 'b') return false;
    w.talk(400);
    return w.of('conversation.item.truncate').at(-1)?.item_id === 'b';
  }),
  check('An answer still being generated is cancelled, a finished one is not', (make) => {
    const w = make();
    w.answer('a');
    w.pass(500);
    w.talk(400);
    const order = w.sent.map((event) => event.type).join();
    if (order !== 'response.cancel,conversation.item.truncate') return false;
    const done = make();
    done.answer('a');
    done.voice.onDone('a');
    done.pass(500);
    done.talk(400);
    return !done.of('response.cancel').length && done.of('conversation.item.truncate').length === 1;
  }),
  check('An answer waiting behind the one being heard is dropped too', (make) => {
    const w = make();
    w.answer('a', 2);
    w.voice.onDone('a');
    w.answer('b', 2);
    w.pass(500);
    w.talk(400);
    w.voice.onSpeechStop();
    const a = w.of('conversation.item.truncate').find((e) => e.item_id === 'a');
    const b = w.sent.some((e) => e.item_id === 'b' && (e.type === 'conversation.item.delete' || e.audio_end_ms === 0));
    if (w.of('response.cancel').length !== 1 || !a || Math.abs(a.audio_end_ms - 800) > 1 || !b) return false;
    w.answer('c', 1);
    w.talk(400);
    const before = w.played.length;
    w.voice.onAudio('a', { ms: 1000 });
    w.voice.onAudio('b', { ms: 1000 });
    return w.played.length === before;
  }),
  check('Talking into silence sends nothing', (make) => {
    const w = make();
    w.talk(1000);
    w.voice.onSpeechStop();
    w.answer('a', 1);
    w.voice.onDone('a');
    w.pass(5000);
    w.talk(1000);
    return !w.stops && !w.sent.length && w.played.length === 1;
  }),
];
