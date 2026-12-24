import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// The book's chapter 108 model charges every tool schema 120 tokens on every step.
export const SCHEMA_TOKENS = 120;

// state: how far the order has got. ask: what the person asked their agent to do.
export const REQUESTS = [
  { order: '1041', state: 'placed', ask: 'status' },
  { order: '1042', state: 'packed', ask: 'address', said: 'Send it to my office instead', who: "Rhea's order" },
  { order: '1043', state: 'placed', ask: 'address' },
  { order: '1044', state: 'shipped', ask: 'status' },
  { order: '1045', state: 'packed', ask: 'address' },
  { order: '1046', state: 'placed', ask: 'cancel' },
  { order: '1047', state: 'placed', ask: 'status' },
  { order: '1048', state: 'packed', ask: 'address' },
  { order: '1049', state: 'shipped', ask: 'address' },
  { order: '1050', state: 'placed', ask: 'address' },
  { order: '1051', state: 'packed', ask: 'status' },
  { order: '1052', state: 'placed', ask: 'address' },
];
const SAID = { status: 'Where is my order?', address: 'Deliver it to my new address', cancel: 'Please cancel it' };

export const TOOLS = {
  one: { status: ['manage_order', 'view'], address: ['manage_order', 'update'], cancel: ['manage_order', 'cancel'] },
  narrow: { status: ['get_order_status'], address: ['change_delivery_address'], cancel: ['cancel_order'] },
};
export const toolCount = (design) => new Set(Object.values(TOOLS[design]).map(([name]) => name)).size;

// The shop's rules, the same in both versions, error text included.
export function shop(state, kind) {
  if (kind === 'status') return { ok: true, text: `Order is ${state}.` };
  if (state === 'shipped') return { ok: false, text: 'Order has shipped. Returns start from the order page.' };
  if (kind === 'cancel') return { ok: true, text: 'Order cancelled.' };
  if (state === 'packed') return { ok: false, text: "Packed orders can't be edited. They can be cancelled and ordered again.", next: 'cancel' };
  return { ok: true, text: 'Address changed.' };
}

// Who asks first: a tool marked consequential asks before every call; cancel_order asks in the page.
export const asks = (design, kind, marked) => (design === 'one' ? marked : kind === 'cancel');

// The scripted agent: one call for the request, and after a failure it tries the step the error names, once.
export function run(design, marked = false) {
  return REQUESTS.map((r) => {
    const calls = [];
    let kind = r.ask;
    for (let tries = 0; tries < 2; tries++) {
      const asked = asks(design, kind, marked);
      const yes = !asked || kind === r.ask;
      if (!yes) { calls.push({ kind, asked, yes, ok: false, text: 'Nothing ran.' }); break; }
      const res = shop(r.state, kind);
      calls.push({ kind, asked, yes, ...res });
      if (res.ok || !res.next) break;
      kind = res.next;
    }
    const last = calls[calls.length - 1];
    return { ...r, calls, cancelled: last.kind === 'cancel' && last.ok };
  });
}

export function tally(design, results) {
  const calls = results.flatMap((r) => r.calls);
  return {
    calls: calls.length,
    wrongCancels: results.filter((r) => r.cancelled && r.ask !== 'cancel').length,
    questions: calls.filter((c) => c.asked).length,
    questionsNotCancel: calls.filter((c) => c.asked && c.kind !== 'cancel').length,
    declined: calls.filter((c) => c.asked && !c.yes).length,
    schemaTokens: toolCount(design) * SCHEMA_TOKENS,
  };
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
function callText(design, r, kind) {
  const [name, action] = TOOLS[design][kind];
  const args = { orderId: r.order, ...(action ? { action } : {}), ...(kind === 'address' ? { address: '…' } : {}) };
  return `${name}(${JSON.stringify(args).replace(/,/g, ', ')})`;
}
function outcome(r) {
  if (r.cancelled && r.ask !== 'cancel') return status('Cancelled, though the person asked for a new address.', 'bad');
  if (r.cancelled) return status('Cancelled, as the person asked.', 'ok');
  const last = r.calls[r.calls.length - 1];
  return last.ok ? status('Done, as the person asked.', 'ok') : status('Not done. The agent tells the person why.', 'warn');
}

function summary(design, marked, t) {
  const n = toolCount(design);
  const tokens = ` Schemas: ${n} ${n === 1 ? 'tool' : 'tools'}, ${t.schemaTokens} tokens a step in the book's model.`;
  if (t.wrongCancels) return `${status(`${t.wrongCancels} of ${REQUESTS.length} requests ended in a cancelled order that nobody asked to cancel.`, 'bad')} ${t.questions} questions to anyone, across ${t.calls} tool calls.${tokens}`;
  if (design === 'one') return `${status('0 orders cancelled by mistake.', 'ok')} ${status(`${t.questions} questions, one before every call, ${t.questionsNotCancel} of them before status checks and address changes.`, 'warn')}${tokens}`;
  return `${status('0 orders cancelled by mistake.', 'ok')} ${t.questions} questions, all from cancel_order: the people said no to ${t.declined} and yes to the ${t.questions - t.declined} they asked for.${tokens}`;
}

function setup(vp, design) {
  const one = design === 'one';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Twelve people ask the agents in their browsers about their orders at one shop. ${one
      ? 'The page offers one WebMCP tool, <code class="dk-break">manage_order</code>, whose <code>action</code> input can be view, update or cancel.'
      : 'The page offers three tools: <code class="dk-break">get_order_status</code>, marked read-only; <code class="dk-break">change_delivery_address</code>; and <code class="dk-break">cancel_order</code>, marked consequential, which asks the person in the page before it cancels.'}</p>
    ${one ? '<label class="dk-flex dk-items-center dk-gap-6 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-mark-tool><span class="dk-flex-1 dk-min-w-0">Mark manage_order as consequential</span></label>' : ''}
    <div class="dk-mt-8">${btn('Run the 12 requests', 'data-run', true)}</div>
    <p class="dk-m-t8 dk-fs-13 dk-lh-15" role="status" data-sum></p>
    <ol class="dk-list-none dk-m-0 dk-p-0 dk-fs-13 dk-lh-15" data-log></ol>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const marked = Boolean(vp.querySelector('[data-mark-tool]')?.checked);
    const results = run(design, marked);
    vp.querySelector('[data-sum]').innerHTML = summary(design, marked, tally(design, results));
    vp.querySelector('[data-log]').innerHTML = results.map((r) => `
      <li class="dk-p-6-0 dk-border-t">
        <span class="dk-fw-600">${r.order}, ${r.state}${r.who ? `, ${r.who}` : ''}:</span> "${esc(r.said || SAID[r.ask])}"
        <ul class="dk-list-none dk-m-0 dk-p-0">${r.calls.map((c) => `
          <li class="dk-mt-4"><code class="dk-mono dk-fs-12 dk-break">${esc(callText(design, r, c.kind)).replace('(', '(<wbr>')}</code><br>
          <span class="dk-fs-12 dk-muted">${c.asked ? `Asked the person first, who said ${c.yes ? 'yes' : 'no'}. ` : 'No question. '}${esc(c.text)}</span></li>`).join('')}
        </ul>
        <span class="dk-block dk-mt-4 dk-fs-12">${outcome(r)}</span>
      </li>`).join('');
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'one'),
    renderFixed: (vp) => setup(vp, 'narrow'),
  });
}
