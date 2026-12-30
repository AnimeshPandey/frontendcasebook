export const load = (code) => new Function(`${code}\nreturn createSignIn;`)();

const named = (name) => Object.assign(new Error(name), { name });
// A promise that may never settle must not hang the run.
const soon = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 50, 'still waiting'))]);

const world = (set = {}) => {
  const w = { n: 0, calls: [], sent: [], forgotten: [], answer: 'ok', wait: false, close: false, down: false, overlap: false, ...set };
  w.env = {
    challenge: async () => `c${++w.n}`,
    get: ({ challenge, conditional, signal }) => {
      if (w.calls.some((c) => c.waiting && !c.signal?.aborted)) w.overlap = true;
      const call = { challenge, conditional, signal };
      w.calls.push(call);
      if (signal?.aborted) return Promise.reject(named('AbortError'));
      if (conditional && w.wait) {
        call.waiting = true;
        return new Promise((_, reject) => signal?.addEventListener('abort', () => reject(named('AbortError'))));
      }
      return w.close ? Promise.reject(named('NotAllowedError')) : Promise.resolve({ id: 'key1' });
    },
    verify: async (credential, value) => {
      w.sent.push(value);
      if (w.down) throw named('TypeError');
      return w.answer;
    },
    forget: (id) => w.forgotten.push(id),
  };
  return w;
};

const check = (name, body) => ({
  name,
  async passes(createSignIn) {
    try {
      return await body((set) => {
        const w = world(set);
        return { w, signIn: createSignIn(w.env) };
      });
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Every attempt signs a challenge fetched for it', async (open) => {
    const { w, signIn } = open();
    const fresh = async (ask) => {
      const before = w.n;
      const result = await soon(ask());
      return result === 'signed in' && Number(w.sent.at(-1)?.slice(1)) > before && w.calls.at(-1).challenge === w.sent.at(-1);
    };
    return (await fresh(() => signIn.autofill())) && (await fresh(() => signIn.button())) && (await fresh(() => signIn.button()));
  }),
  check('Autofill asks quietly, and the button asks with a prompt', async (open) => {
    const { w, signIn } = open();
    await soon(signIn.autofill());
    await soon(signIn.button());
    return w.calls[0].conditional === true && !w.calls[1].conditional;
  }),
  check('The button cancels the waiting request before asking', async (open) => {
    const { w, signIn } = open({ wait: true });
    const quiet = signIn.autofill();
    await soon(new Promise((r) => setTimeout(r, 5)));
    const pressed = await soon(signIn.button());
    const first = await soon(quiet);
    return pressed === 'signed in' && !w.overlap && first === 'replaced' && (await soon(signIn.autofill())) === 'still waiting';
  }),
  check('A closed prompt is dismissed, not failed', async (open) => {
    const { w, signIn } = open({ close: true });
    return (await soon(signIn.button())) === 'dismissed' && w.forgotten.length === 0;
  }),
  check('A passkey the site does not know is reported and removed', async (open) => {
    const { w, signIn } = open({ answer: 'unknown' });
    return (await soon(signIn.button())) === 'removed' && w.forgotten.join() === 'key1';
  }),
  check('An old challenge says try again, a dead network says failed, and neither forgets', async (open) => {
    const old = open({ answer: 'expired' });
    const offline = open({ down: true });
    const a = await soon(old.signIn.button());
    const b = await soon(offline.signIn.button());
    return a === 'try again' && b === 'failed' && old.w.forgotten.length + offline.w.forgotten.length === 0;
  }),
];
