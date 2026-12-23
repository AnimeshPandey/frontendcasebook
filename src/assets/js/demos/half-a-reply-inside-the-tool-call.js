import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const ASK = 'Something vegetarian for dinner, under 30 minutes?';
const MSG1 = "I'll look for vegetarian dinners that take under 30 minutes, then pick the three with the fewest ingredients.";
const ARGS = JSON.stringify({ diet: 'vegetarian', maxMinutes: 30 });
const RESULT = '4 recipes: lentil dal (25 min, 9 ingredients), mushroom stir-fry (15 min, 8), halloumi wraps (20 min, 7), pea risotto (30 min, 11)';
const MSG3 = 'Halloumi wraps need the fewest ingredients, 7, and take 20 minutes. Mushroom stir-fry is the quickest at 15 minutes. Lentil dal takes 25 minutes and keeps for lunch the next day.';

const pieces = (s, n) => s.match(new RegExp(`.{1,${n}}`, 'gs'));
const text = (id, s) => pieces(s, 6).map((delta) => ({ type: 'TEXT_MESSAGE_CONTENT', messageId: id, delta }));

// One AG-UI run: the search opens halfway through the first sentence, as the spec allows.
export function agentRun() {
  const intro = text('msg-1', MSG1);
  const args = pieces(ARGS, 5).map((delta) => ({ type: 'TOOL_CALL_ARGS', toolCallId: 'call-1', delta }));
  const half = Math.floor(intro.length / 2);
  return [
    { type: 'RUN_STARTED', threadId: 'thread-1', runId: 'run-1' },
    { type: 'TEXT_MESSAGE_START', messageId: 'msg-1', role: 'assistant' },
    ...intro.slice(0, half),
    { type: 'TOOL_CALL_START', toolCallId: 'call-1', toolCallName: 'search_recipes', parentMessageId: 'msg-1' },
    ...args.slice(0, 4),
    ...intro.slice(half),
    ...args.slice(4),
    { type: 'TOOL_CALL_END', toolCallId: 'call-1' },
    { type: 'TEXT_MESSAGE_END', messageId: 'msg-1' },
    { type: 'TOOL_CALL_RESULT', messageId: 'msg-2', toolCallId: 'call-1', content: RESULT },
    { type: 'TEXT_MESSAGE_START', messageId: 'msg-3', role: 'assistant' },
    ...text('msg-3', MSG3),
    { type: 'TEXT_MESSAGE_END', messageId: 'msg-3' },
    { type: 'RUN_FINISHED', threadId: 'thread-1', runId: 'run-1' },
  ];
}

export function failingRun() {
  const events = agentRun();
  const cut = events.findIndex((e) => e.messageId === 'msg-3') + 6;
  return [...events.slice(0, cut), { type: 'RUN_ERROR', message: 'model overloaded' }];
}

// The hand-rolled reducer: text goes to the newest bubble, and only RUN_FINISHED ends the run.
export function newestBubble(events) {
  const out = { status: 'running', bubbles: [] };
  for (const e of events) {
    const last = out.bubbles[out.bubbles.length - 1];
    if (e.type === 'TEXT_MESSAGE_START') out.bubbles.push({ kind: 'assistant', owner: e.messageId, parts: [] });
    else if (e.type === 'TOOL_CALL_START') out.bubbles.push({ kind: 'tool', name: e.toolCallName, owner: e.toolCallId, parts: [] });
    // from is recorded only so the demo can count misplaced text; placement ignores it.
    else if (e.type === 'TEXT_MESSAGE_CONTENT' || e.type === 'TOOL_CALL_ARGS') last.parts.push({ text: e.delta, from: e.messageId ?? e.toolCallId });
    else if (e.type === 'TOOL_CALL_RESULT') out.bubbles.push({ kind: 'result', owner: e.messageId, parts: [{ text: e.content, from: e.messageId }] });
    else if (e.type === 'RUN_FINISHED') out.status = 'done';
  }
  return out;
}

const KNOWN = new Set(['RUN_STARTED', 'RUN_FINISHED', 'RUN_ERROR', 'TEXT_MESSAGE_START', 'TEXT_MESSAGE_CONTENT', 'TEXT_MESSAGE_END', 'TOOL_CALL_START', 'TOOL_CALL_ARGS', 'TOOL_CALL_END', 'TOOL_CALL_RESULT']);

// The AG-UI reducer: every item is found by its id, and the run ends only on RUN_FINISHED or RUN_ERROR.
export function byId(events) {
  const c = { status: 'idle', messages: [], toolCalls: [], open: new Set(), warnings: [] };
  const reject = (why) => Object.assign(c, { status: 'rejected', violation: why });
  for (const e of events) {
    if (c.status === 'rejected') break;
    if (!KNOWN.has(e.type)) { c.warnings.push(`dropped ${e.type}`); continue; }
    const bad = ['messageId', 'toolCallId'].find((f) => f in e && typeof e[f] !== 'string');
    if (bad) { reject(`${e.type}.${bad} must be a string`); continue; }
    if (e.type === 'RUN_STARTED') {
      if (c.status === 'running') reject('RUN_STARTED while a run is active');
      else { c.status = 'running'; c.open.clear(); }
      continue;
    }
    if (e.type === 'RUN_ERROR') { Object.assign(c, { status: 'failed', error: e.message }); c.open.clear(); continue; }
    if (c.status !== 'running') { reject(`${e.type} outside an active run`); continue; }
    const tool = e.type.startsWith('TOOL_CALL') && e.type !== 'TOOL_CALL_RESULT';
    const key = tool ? `tool:${e.toolCallId}` : `message:${e.messageId}`;
    const msg = c.messages.find((m) => m.id === e.messageId);
    const call = c.toolCalls.find((t) => t.id === e.toolCallId);
    if (e.type === 'RUN_FINISHED') {
      if (c.open.size) reject(`RUN_FINISHED with ${[...c.open].join(', ')} still open`);
      else c.status = 'succeeded';
    } else if (e.type === 'TEXT_MESSAGE_START' || e.type === 'TOOL_CALL_START') {
      if (c.open.has(key)) { reject(`${e.type} for ${key}, which is already open`); continue; }
      c.open.add(key);
      if (e.type === 'TEXT_MESSAGE_START' && !msg) c.messages.push({ id: e.messageId, role: e.role ?? 'assistant', content: '' });
      if (e.type === 'TOOL_CALL_START' && !call) c.toolCalls.push({ id: e.toolCallId, name: e.toolCallName, parent: e.parentMessageId, args: '' });
    } else if (e.type === 'TOOL_CALL_RESULT') {
      if (call) call.result = e.content;
      c.messages.push({ id: e.messageId, role: 'tool', content: e.content });
    } else {
      if (!c.open.has(key)) { reject(`${e.type} for ${key}, which is not open`); continue; }
      if (e.type === 'TEXT_MESSAGE_CONTENT') msg.content += e.delta;
      else if (e.type === 'TOOL_CALL_ARGS') call.args += e.delta;
      else c.open.delete(key);
    }
  }
  return c;
}

// A stream that stops without a terminal event is truncated, never a success.
export const finish = (c) => (c.status === 'running' ? { ...c, status: 'truncated' } : c);

export const misplaced = (b) => b.bubbles.reduce((n, x) => n + x.parts.filter((p) => p.from !== x.owner).reduce((m, p) => m + p.text.length, 0), 0);
export const parses = (s) => { try { JSON.parse(s); return true; } catch { return false; } };
const joined = (x) => x.parts.map((p) => p.text).join('');

export function score(mode, events) {
  const n = events.length;
  if (mode === 'broken') {
    const b = newestBubble(events);
    const tool = b.bubbles.find((x) => x.kind === 'tool');
    const last = b.bubbles.filter((x) => x.kind === 'assistant').pop();
    return { n, status: b.status, misplaced: misplaced(b), json: parses(joined(tool)), lastChars: joined(last).length };
  }
  const c = finish(byId(events));
  const last = c.messages.filter((m) => m.role === 'assistant').pop();
  return { n, status: c.status, misplaced: 0, json: c.toolCalls.every((t) => parses(t.args)), lastChars: last.content.length, error: c.error };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const card = (label, body, extra = '', tint = '') => `<div class="dk-border dk-r-8 dk-p-8-10 dk-mt-6${tint}"><p class="dk-m-0 dk-fs-12 dk-muted dk-fw-600">${label}</p><p class="dk-m-t4 dk-fs-13 dk-lh-15 dk-break">${body || '&nbsp;'}</p>${extra}</div>`;
const note = (s) => `<p class="dk-m-t4 dk-fs-12 dk-muted">${s}</p>`;
const LABEL = { running: 'Thinking…', done: 'Done', succeeded: 'Done', failed: 'Stopped', truncated: 'Connection lost', rejected: 'Stopped: the stream broke a rule' };

function runs(x) {
  const out = [];
  for (const p of x.parts) {
    const wrong = p.from !== x.owner;
    if (out.length && out[out.length - 1].wrong === wrong) out[out.length - 1].text += p.text;
    else out.push({ wrong, text: p.text });
  }
  return out.map((r) => (r.wrong ? `<strong class="dk-bad">${esc(r.text)}</strong>` : esc(r.text))).join('');
}

function drawBroken(events) {
  const b = newestBubble(events);
  return b.bubbles.map((x) => {
    if (x.kind === 'assistant') return card('Assistant', runs(x));
    if (x.kind === 'result') return card('Tool result', runs(x));
    return card(`Tool call: ${esc(x.name)}`, `<span class="dk-mono">${runs(x)}</span>`, note(`Arguments parse as JSON: ${parses(joined(x)) ? 'yes' : 'no'}`), ' dk-bg-surface-2');
  }).join('') + `<p class="dk-m-t8 dk-fs-13 dk-fw-600">${LABEL[b.status]}</p>`;
}

function drawFixed(events, ended) {
  const c = ended ? finish(byId(events)) : byId(events);
  const tools = (id) => c.toolCalls.filter((t) => t.parent === id).map((t) => {
    const open = c.open.has(`tool:${t.id}`);
    const extra = note(open ? 'Arguments still arriving; nothing acts on them before TOOL_CALL_END' : `Arguments parse as JSON: ${parses(t.args) ? 'yes' : 'no'}`) + (t.result ? note(`Result: ${esc(t.result)}`) : '');
    return card(`Tool call from this reply: ${esc(t.name)}`, `<span class="dk-mono">${esc(t.args)}</span>`, extra, ' dk-bg-surface-2');
  }).join('');
  const body = c.messages.filter((m) => m.role === 'assistant').map((m) => card('Assistant', esc(m.content)) + tools(m.id)).join('');
  const end = c.status === 'failed' ? `Stopped: ${esc(c.error)}. The text that arrived is kept.` : LABEL[c.status];
  return `${body}<p class="dk-m-t8 dk-fs-13 dk-fw-600">${end}</p>`;
}

function summary(mode, s, failing) {
  if (mode === 'broken') {
    if (failing) return `${status(`The run failed after ${s.n - 1} events, and the page still says Thinking…`, 'bad')} Nothing in this code treats RUN_ERROR as the end of a run.`;
    return `${status(`${s.misplaced} characters of the first reply landed in the tool call, and its arguments ${s.json ? 'parse' : "don't parse"} as JSON.`, 'bad')} ${s.n} events, all of them delivered in order.`;
  }
  if (failing) return `${status(`The run failed after ${s.n - 1} events, and the page says so.`, 'ok')} The ${s.lastChars} characters of the answer that arrived stay on screen.`;
  return `${status(`${s.misplaced} characters misplaced, and the arguments parse as JSON.`, 'ok')} The same ${s.n} events, each one matched to its message or tool call by id.`;
}

const timers = new WeakMap();
const stop = (vp) => { clearTimeout(timers.get(vp)); timers.delete(vp); };

function setup(vp, mode, reduced) {
  stop(vp);
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">${fixed
      ? 'This page finds every message and tool call by its id, and only RUN_FINISHED or RUN_ERROR ends a run.'
      : 'This page adds every piece of text to the newest bubble, and the run ends when RUN_FINISHED arrives.'}</p>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Stream the run', 'data-run', true)}${btn('Stream a run that fails', 'data-fail')}</div>
    <p class="dk-m-t10 dk-fs-12 dk-muted">You asked: ${ASK}</p>
    <div data-chat></div>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15" data-out role="status"></div>`;
  const chat = vp.querySelector('[data-chat]');
  const out = vp.querySelector('[data-out]');
  const play = (failing) => {
    stop(vp);
    const events = failing ? failingRun() : agentRun();
    const draw = (i) => { chat.innerHTML = fixed ? drawFixed(events.slice(0, i), i === events.length) : drawBroken(events.slice(0, i)); };
    const done = () => { draw(events.length); out.innerHTML = summary(mode, score(mode, events), failing); };
    out.textContent = '';
    if (reduced) return done();
    let i = 0;
    const tick = () => {
      i += 1;
      if (i >= events.length) return done();
      draw(i);
      timers.set(vp, setTimeout(tick, 35));
    };
    tick();
  };
  vp.querySelector('[data-run]').addEventListener('click', () => play(false));
  vp.querySelector('[data-fail]').addEventListener('click', () => play(true));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp, reduced) => setup(vp, 'broken', reduced),
    renderFixed: (vp, reduced) => setup(vp, 'fixed', reduced),
  });
}
