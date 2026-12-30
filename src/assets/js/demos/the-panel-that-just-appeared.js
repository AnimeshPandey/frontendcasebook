import { wireToggleDemo } from './_demo-utils.js';

const draw = (vp, starting) => {
  vp.innerHTML = `<style>
      .cbk-pop { display:none; margin-top:8px; padding:12px; border:1px solid var(--casebook-border); border-radius:8px; background:var(--casebook-surface); color:var(--casebook-ink); }
      .cbk-pop.is-open { display:block; }
      .cbk-pop.fades { opacity:0; transition:opacity .6s; }
      .cbk-pop.fades.is-open { opacity:1; }
      @starting-style { .cbk-pop.fades.is-open.from-nothing { opacity:0; } }
      @media (prefers-reduced-motion: reduce) { .cbk-pop.fades { transition:none; } }
    </style>
    <p class="dk-m-0 dk-fs-13 dk-lh-15">A filter panel that is meant to fade in over 0.6 seconds.</p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-open aria-expanded="false">Filters</button></p>
    <div class="cbk-pop fades${starting ? ' from-nothing' : ''}" data-panel>Price, size and colour.</div>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const button = vp.querySelector('[data-open]');
  const panel = vp.querySelector('[data-panel]');
  const status = vp.querySelector('[data-state]');
  let ran = false;
  let report;
  panel.addEventListener('transitionrun', () => { ran = true; });
  button.addEventListener('click', () => {
    const open = panel.classList.toggle('is-open');
    button.setAttribute('aria-expanded', String(open));
    status.textContent = '';
    status.className = '';
    clearTimeout(report);
    if (!open) return;
    ran = false;
    report = setTimeout(() => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        status.textContent = 'Your system asks for less motion, so neither version animates here.';
        return;
      }
      status.textContent = ran ? 'It faded in: a transition ran.' : 'It appeared at once: no transition ran.';
      status.className = ran ? 'dk-ok' : 'dk-bad';
    }, 150);
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
