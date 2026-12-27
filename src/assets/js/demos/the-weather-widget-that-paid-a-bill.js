import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const SANDBOX = 'https://widgets.example';
const TOOLS = { bank: ['pay_bill'], weather: ['get_forecast'] };

export const MESSAGES = {
  pay: { label: 'Bank widget pays', from: 'bank', origin: SANDBOX, tool: 'pay_bill' },
  forecast: { label: 'Weather asks for rain', from: 'weather', origin: SANDBOX, tool: 'get_forecast' },
  cross: { label: 'Weather widget pays', from: 'weather', origin: SANDBOX, tool: 'pay_bill' },
  ad: { label: 'An ad frame pays', from: 'ad', origin: 'https://ads.example', tool: 'pay_bill' },
};

// What the chat host does with one message. byFrame decides which rule it uses.
export function deliver(key, byFrame) {
  const message = MESSAGES[key];
  if (message.origin !== SANDBOX) return { ran: false, server: null };
  const server = byFrame
    ? (TOOLS[message.from]?.includes(message.tool) ? message.from : null) // the frame says who, its list says what
    : Object.keys(TOOLS).find((name) => TOOLS[name].includes(message.tool)) ?? null; // any server that has the tool
  return { ran: server !== null, server };
}

export function initDemo(root) {
  let key = 'cross';
  let byFrame = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">A chat shows two widgets, one from a bank server and one from a weather server. Both are served from <code>widgets.example</code>.</p>
        <div role="group" aria-label="Which message arrives" class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${Object.entries(MESSAGES)
          .map(([id, m]) => btn(m.label, `data-key="${id}"`))
          .join('')}</div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-key]');
        if (!button) return;
        key = button.dataset.key;
        draw(vp);
      });
    }
    for (const button of vp.querySelectorAll('button[data-key]')) {
      const on = button.dataset.key === key;
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('dk-btn--primary', on);
    }
    const message = MESSAGES[key];
    const { ran, server } = deliver(key, byFrame);
    const said = !ran
      ? status(`Refused. Nothing ran.`, 'warn')
      : server === message.from
        ? status(`Ran ${message.tool} on the ${server} server.`, 'ok')
        : status(`Ran ${message.tool} on the ${server} server, asked by the ${message.from} widget.`, 'bad');
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0 dk-break-word">The message asks for <code>${message.tool}</code>. Its origin is <code>${message.origin}</code>.</p>
      <p class="dk-m-t6" role="status">${said}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { byFrame = false; draw(vp); },
    renderFixed: (vp) => { byFrame = true; draw(vp); },
  });
}
