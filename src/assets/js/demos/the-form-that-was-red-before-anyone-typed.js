import { wireToggleDemo } from './_demo-utils.js';

const draw = (vp, state) => {
  vp.innerHTML = `<div data-host></div>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const host = vp.querySelector('[data-host]').attachShadow({ mode: 'open' });
  // The only difference between the two versions is this selector.
  host.innerHTML = `<style>
      label { display: block; margin-bottom: 4px; font-weight: 600; }
      input { display: block; box-sizing: border-box; width: 100%; min-height: 44px; padding: 6px 10px; font: inherit; color: inherit; background: transparent; border: 2px solid var(--casebook-border); border-radius: 6px; }
      .msg { display: none; margin: 4px 0 0; color: var(--casebook-critical); }
      input${state} { border-color: var(--casebook-critical); }
      input${state} + span > .msg { display: block; }
      p.row { margin: 0 0 10px; }
      button { min-height: 44px; padding: 6px 18px; font: inherit; font-weight: 700; color: inherit; background: transparent; border: 2px solid currentColor; border-radius: 8px; cursor: pointer; }
    </style>
    <form class="f">
      <p class="row"><label for="n">Name</label><input id="n" name="name" required autocomplete="off" aria-describedby="nm"><span id="nm"><span class="msg">Enter your name.</span></span></p>
      <p class="row"><label for="e">Email</label><input id="e" name="email" type="email" required autocomplete="off" aria-describedby="em"><span id="em"><span class="msg">Enter an email like ana@example.com.</span></span></p>
      <button>Create account</button>
    </form>`;
  const status = vp.querySelector('[data-state]');
  const fields = [...host.querySelectorAll('input')];
  const count = () => {
    const wrong = fields.filter((field) => field.matches(state)).length;
    status.textContent = `Fields marked wrong: ${wrong} of ${fields.length}.`;
    status.className = wrong ? 'dk-bad' : 'dk-ok';
  };
  // The browser updates the pseudo-class after these events, so count on the next tick.
  const later = () => setTimeout(count);
  for (const field of fields) {
    for (const type of ['input', 'change', 'blur', 'invalid']) field.addEventListener(type, later);
  }
  host.querySelector('form').addEventListener('submit', (event) => event.preventDefault());
  count();
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, ':invalid'),
    renderFixed: (vp) => draw(vp, ':user-invalid'),
  });
}
