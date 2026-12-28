export const load = (code) => new Function(`${code}\nreturn createTyping;`)();

// A stand-in chat: a clock that only moves when told, and a note of what was sent and shown.
function chat(create) {
  let now = 1000000;
  let timers = [];
  const c = { sent: [], line: '' };
  const env = {
    now: () => now,
    send: (typing) => c.sent.push({ typing, at: now }),
    show: (text) => {
      c.line = String(text);
    },
    after(ms, fn) {
      const timer = { at: now + ms, fn };
      timers.push(timer);
      return () => {
        timers = timers.filter((t) => t !== timer);
      };
    },
  };
  c.app = create(env);
  c.wait = (seconds) => {
    const end = now + seconds * 1000;
    for (;;) {
      const next = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      timers = timers.filter((t) => t !== next);
      now = next.at;
      next.fn();
    }
    now = end;
  };
  // Four letters a second.
  c.type = (seconds, start = '') => {
    let text = start;
    for (let i = 0; i < seconds * 4; i += 1) {
      c.wait(0.25);
      text += 'a';
      c.app.onInput(text);
    }
  };
  c.yes = () => c.sent.filter((s) => s.typing).map((s) => s.at);
  return c;
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!(await body(() => chat(create)));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Typing sends a signal at once, then only now and then', async (make) => {
    const c = make();
    c.app.onInput('a');
    if (c.yes().length !== 1) return false;
    c.type(30, 'a');
    const at = c.yes();
    const gaps = at.slice(1).map((t, i) => t - at[i]);
    if (at.length < 4 || !gaps.every((g) => g >= 2000 && g <= 8000)) return false;

    // Feed the signals back in: your own dots must not blink while you type.
    const echo = make();
    let seen = 0;
    let text = '';
    const pipe = () => {
      for (; seen < echo.sent.length; seen += 1) echo.app.onSignal('Sam', echo.sent[seen].typing);
    };
    for (let i = 0; i < 240; i += 1) {
      echo.wait(0.25);
      pipe();
      if (i > 0 && !echo.line.includes('Sam')) return false;
      echo.app.onInput((text += 'a'));
      pipe();
    }
    return true;
  }),
  check('An emptied or abandoned box says stopped, and the next letter starts again', async (make) => {
    const emptied = make();
    emptied.type(1);
    emptied.app.onInput('');
    if (emptied.sent.at(-1).typing !== false) return false;
    emptied.wait(0.25);
    emptied.app.onInput('b');
    if (emptied.sent.at(-1).typing !== true) return false;

    const left = make();
    left.type(60);
    left.wait(1.5);
    if (left.sent.some((s) => !s.typing)) return false;
    left.wait(40);
    const stops = left.sent.filter((s) => !s.typing).length;

    const sent = make();
    sent.type(1);
    sent.app.onSend();
    sent.wait(0.25);
    sent.app.onInput('b');
    const restarted = sent.yes().length === 2;
    sent.app.onSend();
    const before = sent.sent.length;
    sent.wait(40);
    return stops === 1 && left.sent.at(-1).typing === false && restarted && sent.sent.length === before;
  }),
  check('Their line stays while signals keep coming, and goes by itself when they stop', async (make) => {
    const c = make();
    c.app.onSignal('Sam', true);
    if (!c.line.includes('Sam')) return false;
    for (let i = 0; i < 5; i += 1) {
      c.wait(5.9);
      if (!c.line.includes('Sam')) return false;
      c.app.onSignal('Sam', true);
    }
    c.wait(5.9);
    if (!c.line.includes('Sam')) return false;
    c.wait(40);
    return c.line === '';
  }),
  check("Their message or their stop clears them, and only them", async (make) => {
    const c = make();
    c.app.onSignal('Sam', true);
    c.app.onSignal('Priya', true);
    c.app.onSignal('Casey', true);
    c.app.onMessage('Sam');
    if (c.line.includes('Sam') || !c.line.includes('Priya') || !c.line.includes('Casey')) return false;
    c.app.onSignal('Priya', false);
    if (c.line.includes('Priya') || !c.line.includes('Casey')) return false;
    c.app.onMessage('Casey');
    if (c.line !== '') return false;

    // After a message, an old clock must not take away the next round of typing.
    c.app.onSignal('Sam', true);
    c.wait(3);
    c.app.onMessage('Sam');
    for (let i = 0; i < 9; i += 1) {
      c.app.onSignal('Sam', true);
      c.wait(5);
      if (!c.line.includes('Sam')) return false;
    }
    return true;
  }),
  check('One clock for each person', async (make) => {
    const c = make();
    c.app.onSignal('Sam', true);
    c.wait(5);
    c.app.onSignal('Priya', true);
    for (let i = 0; i < 8; i += 1) {
      c.wait(5);
      c.app.onSignal('Priya', true);
    }
    return c.line.includes('Priya') && !c.line.includes('Sam');
  }),
  check('Two people are named, a crowd is summed up', async (make) => {
    const c = make();
    c.app.onSignal('Sam', true);
    c.app.onSignal('Priya', true);
    if (!c.line.includes('Sam') || !c.line.includes('Priya')) return false;
    for (let i = 1; i <= 30; i += 1) c.app.onSignal(`Guest ${i}`, true);
    const crowded = c.line;
    c.wait(40);
    const named = crowded.match(/Sam|Priya|Guest \d+/g) ?? [];
    return crowded.length <= 60 && named.length <= 2 && /several|others|people|more|\b\d{2}\b/i.test(crowded) && c.line === '';
  }),
];
