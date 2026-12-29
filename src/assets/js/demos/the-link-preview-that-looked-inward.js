import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const LINKS = {
  article: 'A public article',
  inside: 'An address inside the network',
  redirect: 'A public link that redirects inside',
};

export function play({ checked, link }) {
  const steps = [];
  if (link === 'inside') steps.push(checked ? 'The address is inside. Refused before connecting.' : 'The server connects to the inside address.');
  else steps.push('The server connects to a public address.');
  if (link === 'redirect') {
    steps.push('The page answers: go to an inside address.');
    steps.push(checked ? 'The new address is checked and refused.' : 'The server follows without looking.');
  }
  const leaked = !checked && link !== 'article';
  const shown = link === 'article' ? 'How to brew tea' : leaked ? 'Admin: customer exports' : 'No preview';
  steps.push(`The user sees: ${shown}.`);
  return { steps, leaked, shown };
}

export function initDemo(root) {
  let link = 'redirect';
  let checked = true;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <fieldset class="dk-m-0"><legend>Paste</legend>${Object.entries(LINKS).map(([value, label]) => `
          <label class="dk-flex dk-items-center dk-gap-8 dk-mt-6 dk-pointer"><input type="radio" class="dk-accent dk-flex-none dk-m-0" name="preview-link" data-flag="${value}" value="${value}"${value === link ? ' checked' : ''}> <span>${label}</span></label>`).join('')}
        </fieldset>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.name !== 'preview-link') return;
        link = event.target.value;
        draw(vp);
      });
    }
    const { steps, leaked } = play({ checked, link });
    const summary = leaked ? 'Something internal reached the user.' : 'Nothing internal left the network.';
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${steps.map((step) => `<li>${step}</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10" role="status">${status(summary, leaked ? 'bad' : 'ok')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { checked = false; draw(vp); },
    renderFixed: (vp) => { checked = true; draw(vp); },
  });
}
