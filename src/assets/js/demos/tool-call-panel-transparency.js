import { wireToggleDemo } from './_demo-utils.js';

const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const WAIT = 'color-mix(in srgb, #9A7A1A 70%, var(--casebook-ink))';
const QUESTION = 'My order 4821 arrived damaged. Can I get a refund?';
const ORDER = { order_id: '4821', total: '$64.00', delivered: '3 Dec', card: 'Visa ending 4242' };
const POLICY = { eligible: true, reason: 'damaged on arrival', window_days: 30 };
const REFUND_IN = { order_id: '4821', amount: '64.00', to: 'Visa ending 4242' };

let teardown = null;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const json = (o) => esc(JSON.stringify(o, null, 2));

function setup(vp, mode) {
  teardown?.();
  const timers = new Set();
  const ac = new AbortController();
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); timers.clear(); };
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;padding:12px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-surface-2);">
      <div style="align-self:flex-end;max-width:85%;padding:8px 12px;border-radius:12px;background:var(--casebook-bg);border:1px solid var(--casebook-border);font-size:13.5px;color:var(--casebook-ink);">${QUESTION}</div>
      <div data-thread style="display:flex;flex-direction:column;gap:8px;font-size:13.5px;color:var(--casebook-ink);"></div>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px;">
      <button type="button" data-ask style="${BTN}">Ask about a refund</button>
      <p data-live role="status" style="margin:0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>
    </div>
    <p data-hidden style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>`;

  const thread = vp.querySelector('[data-thread]');
  const live = vp.querySelector('[data-live]');
  const hidden = vp.querySelector('[data-hidden]');
  const ask = vp.querySelector('[data-ask]');
  const announce = (t) => { live.textContent = t; };
  const reply = (text) => {
    const p = document.createElement('p');
    p.style.cssText = 'margin:0;max-width:90%;padding:8px 12px;border-radius:12px;background:var(--casebook-bg);border:1px solid var(--casebook-border);';
    p.textContent = text;
    thread.append(p);
  };

  const runBroken = () => {
    const spin = document.createElement('p');
    spin.style.cssText = 'margin:0;color:var(--casebook-ink-muted);';
    thread.append(spin);
    const start = performance.now();
    const tick = () => {
      spin.textContent = `Thinking… ${((performance.now() - start) / 1000).toFixed(0)} s`;
      if (spin.isConnected && performance.now() - start < 5200) later(250, tick);
    };
    tick();
    announce('Thinking…');
    later(5200, () => {
      spin.remove();
      reply('Done! I\'ve refunded $64.00 to your card. Anything else?');
      announce('Reply received.');
      hidden.innerHTML = `<strong style="color:${BAD};">Hidden from the customer:</strong> 3 tool calls, 1 timeout and retry, and a $64.00 refund issued without asking.`;
      ask.disabled = false;
      ask.textContent = 'Ask again';
    });
  };

  const step = (summary) => {
    const d = document.createElement('details');
    d.style.cssText = 'border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-bg);padding:6px 10px;';
    d.innerHTML = `<summary style="cursor:pointer;"><span data-dot aria-hidden="true">●</span> <span data-sum>${esc(summary)}</span> <span data-st style="font-size:12px;font-weight:600;"></span></summary><div data-body style="${MONO}white-space:pre-wrap;color:var(--casebook-ink-muted);margin-top:6px;"></div>`;
    thread.append(d);
    const set = (status, color, body) => {
      d.querySelector('[data-st]').textContent = status;
      d.querySelector('[data-st]').style.color = color;
      d.querySelector('[data-dot]').style.color = color;
      if (body !== undefined) d.querySelector('[data-body]').innerHTML = body;
    };
    return { el: d, set };
  };

  const runFixed = () => {
    const lookup = step('Look up order 4821');
    lookup.set('Running', WAIT, `tool: lookup_order\ninput: ${json({ order_id: '4821' })}`);
    announce('Looking up order 4821.');
    later(900, () => {
      lookup.set('Done', OK, `tool: lookup_order\ninput: ${json({ order_id: '4821' })}\noutput: ${json(ORDER)}`);
      const policy = step('Check the refund policy');
      policy.set('Running', WAIT, `tool: check_refund_policy\ninput: ${json({ order_id: '4821', reason: 'damaged' })}`);
      announce('Checking the refund policy.');
      later(1100, () => {
        policy.set('Retrying (2 of 3)', WAIT, `tool: check_refund_policy\nattempt 1: timed out after 1 s\nattempt 2: running…`);
        policy.el.querySelector('[data-sum]').textContent = 'Check the refund policy (policy service didn\'t answer, trying again)';
        later(1000, () => {
          policy.el.querySelector('[data-sum]').textContent = 'Check the refund policy';
          policy.set('Done', OK, `tool: check_refund_policy\nattempt 1: timed out after 1 s\nattempt 2: ok\noutput: ${json(POLICY)}`);
          const refund = step('Refund $64.00 to Visa ending 4242');
          refund.set('Needs your approval', WAIT, `tool: issue_refund\ninput: ${json(REFUND_IN)}`);
          refund.el.open = true;
          const actions = document.createElement('div');
          actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px;';
          actions.innerHTML = `<span style="font-size:13px;">This can't be undone from here.</span><button type="button" data-approve style="${BTN}">Approve refund</button><button type="button" data-deny style="${BTN}">Deny</button>`;
          refund.el.append(actions);
          announce('Approval needed: refund $64.00 to Visa ending 4242.');
          const finish = (approved) => {
            actions.remove();
            if (!approved) {
              refund.set('Denied', BAD, `tool: issue_refund\ninput: ${json(REFUND_IN)}\nnot run: denied by you`);
              reply('No refund was issued. Your order qualifies for one within 30 days, or I can send a replacement instead.');
              announce('Refund denied. Reply received.');
              ask.disabled = false;
              ask.textContent = 'Ask again';
              return;
            }
            refund.set('Running', WAIT);
            announce('Issuing the refund.');
            later(900, () => {
              refund.set('Done', OK, `tool: issue_refund\ninput: ${json(REFUND_IN)}\noutput: ${json({ refund_id: 'rf_7Q2', status: 'pending', arrives: '3-5 business days' })}`);
              reply('Refunded $64.00 to your Visa ending 4242. It usually arrives in 3 to 5 business days.');
              announce('Refund issued. Reply received.');
              ask.disabled = false;
              ask.textContent = 'Ask again';
            });
          };
          actions.querySelector('[data-approve]').addEventListener('click', () => finish(true), { signal: ac.signal });
          actions.querySelector('[data-deny]').addEventListener('click', () => finish(false), { signal: ac.signal });
        });
      });
    });
  };

  ask.addEventListener('click', () => {
    timers.forEach(clearTimeout);
    timers.clear();
    thread.replaceChildren();
    hidden.textContent = '';
    ask.disabled = true;
    (fixed ? runFixed : runBroken)();
  }, { signal: ac.signal });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
