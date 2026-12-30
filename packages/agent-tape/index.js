export { createAgent } from './core.js';

const KINDS = new Set(['start', 'reconnect', 'resume', 'send']);
const encoder = new TextEncoder();

// `seq` is this player's own number, not part of any protocol. On the wire it is the SSE id, so a
// strict client such as AG-UI 1.0 gets only the fields the tape wrote.
export function sse(event) {
  const { seq, ...data } = event;
  return `${seq === undefined ? '' : `id: ${seq}\n`}data: ${JSON.stringify(data)}\n\n`;
}

export function toStream(events, map = (event) => event) {
  const it = events[Symbol.asyncIterator]();
  return new ReadableStream({
    async pull(controller) {
      try {
        const { value, done } = await it.next();
        if (done) controller.close();
        else controller.enqueue(map(value));
      } catch (error) {
        controller.error(error);
      }
    },
    cancel: () => it.return?.(),
  });
}

export const toSSE = (events) => toStream(events, (event) => encoder.encode(sse(event)));

export function mockFetch(agent) {
  return async (input, init = {}) => {
    const url = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
    const kind = new URL(url, 'http://agent-tape.invalid').pathname.split('/').filter(Boolean).pop();
    if (!KINDS.has(kind)) return new Response(`agent-tape answers start, reconnect, resume and send, not "${kind}".`, { status: 404 });
    const raw = init.body ?? (typeof input?.text === 'function' ? await input.text() : null);
    const body = typeof raw === 'string' && raw ? JSON.parse(raw) : raw ?? undefined;
    const events = agent[kind](body, { signal: init.signal ?? input?.signal });
    return new Response(toSSE(events), { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' } });
  };
}
