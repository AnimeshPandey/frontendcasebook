import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const TOKENS = {
  billing: { label: 'A billing token', aud: 'billing', expired: false },
  newsletter: { label: 'A newsletter token', aud: 'newsletter', expired: false },
  old: { label: 'An expired billing token', aud: 'billing', expired: true },
};

export function play({ checked, token }) {
  const { aud, expired } = TOKENS[token];
  const steps = ['The signature is genuine.', expired ? 'The token has expired.' : 'The token is in date.'];
  if (checked && !expired) steps.push(`It says it is for ${aud}. This is billing.`);
  const let_in = !expired && (!checked || aud === 'billing');
  steps.push(let_in ? 'Billing returns the invoices.' : 'Billing refuses the request.');
  return { steps, letIn: let_in, wrong: let_in && aud !== 'billing' };
}

export function initDemo(root) {
  let token = 'newsletter';
  let checked = true;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <fieldset class="dk-m-0"><legend>Send to billing</legend>${Object.entries(TOKENS).map(([value, { label }]) => `
          <label class="dk-flex dk-items-center dk-gap-8 dk-mt-6 dk-pointer"><input type="radio" class="dk-accent dk-flex-none dk-m-0" name="sent-token" data-flag="${value}" value="${value}"${value === token ? ' checked' : ''}> <span>${label}</span></label>`).join('')}
        </fieldset>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.name !== 'sent-token') return;
        token = event.target.value;
        draw(vp);
      });
    }
    const { steps, wrong } = play({ checked, token });
    const summary = wrong ? 'Invoices went to a token meant for someone else.' : 'Only a billing token in date gets in.';
    const shown = !checked && !wrong && token === 'billing' ? 'This one was meant to get in.' : !checked && token === 'old' ? 'Expiry still holds.' : summary;
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${steps.map((step) => `<li>${step}</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10" role="status">${status(shown, wrong ? 'bad' : 'ok')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { checked = false; draw(vp); },
    renderFixed: (vp) => { checked = true; draw(vp); },
  });
}
