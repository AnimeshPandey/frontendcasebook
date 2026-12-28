import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

export const SPACED = '{ "id": "evt_1", "type": "payment.succeeded", "amount": 10.00 }';
export const COMPACT = '{"id":"evt_1","type":"payment.succeeded","amount":10}';
const SENT_AT = 1000;

// A stand in for HMAC with the endpoint secret. It is not cryptography.
export function sign(text) {
  let hash = 2166136261;
  for (const char of `secret.${text}`) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

export function play({ raw, compact = false, late = false }) {
  const body = compact ? COMPACT : SPACED;
  const signed = raw ? body : JSON.stringify(JSON.parse(body));
  const valid = sign(`${SENT_AT}.${signed}`) === sign(`${SENT_AT}.${body}`);
  const age = late ? 3600 : 2;
  const fresh = !raw || age <= 300;
  return { body, signed, age, accepted: valid && fresh, valid };
}

export function initDemo(root) {
  let compact = false;
  let late = false;
  let raw = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="compact"> <span>Sender writes compact JSON</span></label></div>
        <div><label class="dk-check dk-m-t6"><input type="checkbox" data-flag="late"> <span>Replay the same request an hour later</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag === 'compact') compact = event.target.checked;
        else if (event.target.dataset?.flag === 'late') late = event.target.checked;
        else return;
        draw(vp);
      });
    }
    const { body, signed, age, accepted, valid } = play({ raw, compact, late });
    let verdict = status('Accepted.', age > 300 ? 'bad' : 'ok');
    if (age > 300) verdict = accepted ? status('An old delivery was accepted again.', 'bad') : status('Refused: too old.', 'ok');
    if (!valid) verdict = status('Rejected: the signature does not match.', 'bad');
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0 dk-break-word">The sender signed <code>${body}</code></p>
      <p class="dk-m-0 dk-mt-10 dk-break-word">The handler checked <code>${signed}</code></p>
      <p class="dk-m-0 dk-mt-10" role="status">${verdict}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { raw = false; draw(vp); },
    renderFixed: (vp) => { raw = true; draw(vp); },
  });
}
