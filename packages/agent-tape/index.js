export { createAgent } from './core.js';

const KINDS = new Set(['start', 'reconnect', 'resume', 'send']);
const encoder = new TextEncoder();

export const sse = (event) => `data: ${JSON.stringify(event)}\n\n`;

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
