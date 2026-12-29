import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

// What each server presents: who signed it, and whether it has expired.
const ORDERS = { to: 'Order system', signer: 'customer', expired: false, real: true };
const STRANGER = { to: 'Order system address', signer: 'stranger', expired: false, real: false };
const PAYMENTS = { to: 'Payment provider', signer: 'public', expired: true, real: true };

export function play({ checksOff = false, addCustomer = false, stranger = false }) {
  const trusted = addCustomer ? ['public', 'customer'] : ['public'];
  const rows = [stranger ? STRANGER : ORDERS, PAYMENTS].map((server) => ({
    ...server,
    accepted: checksOff || (trusted.includes(server.signer) && !server.expired),
  }));
  // A call goes wrong when a good server is refused or a bad one is accepted.
  const bad = rows.filter((row) => row.accepted !== (row.real && !row.expired)).length;
  return { rows, bad };
}

const describe = (row) => {
  const who = row.real ? (row.expired ? 'expired certificate' : 'real certificate') : 'signed by a stranger';
  return `${row.to}, ${who}: <strong>${row.accepted ? 'accepted' : 'refused'}</strong>.`;
};

export function initDemo(root) {
  let stranger = false;
  let checksOff = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="stranger"> <span>A stranger answers at the order system's address</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'stranger') return;
        stranger = event.target.checked;
        draw(vp);
      });
    }
    const { rows, bad } = play({ checksOff, addCustomer: !checksOff, stranger });
    const summary = bad ? `${bad} of 2 calls believed something they should not.` : 'Good certificates accepted, bad ones refused.';
    vp.querySelector('[data-out]').innerHTML = `
      <ul class="dk-m-0">${rows.map((row) => `<li>${describe(row)}</li>`).join('')}</ul>
      <p class="dk-m-0 dk-mt-10" role="status">${status(summary, bad ? 'bad' : 'ok')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { checksOff = true; draw(vp); },
    renderFixed: (vp) => { checksOff = false; draw(vp); },
  });
}
