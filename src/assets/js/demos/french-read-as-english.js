import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export const languageOf = (element) => element.closest('[lang]')?.getAttribute('lang') || 'unknown';

export function initDemo(root) {
  const draw = (vp, fixed) => {
    // The broken side copies a template that says English around French text.
    vp.innerHTML = `
      <div>
      <div class="dk-border dk-p-8" lang="${fixed ? 'fr' : 'en'}" data-article>
        <p class="dk-m-0">Le chef a dit <q>bienvenue</q>. L’établissement est exceptionnellement fermé aujourd’hui.</p>
      </div>
      </div>
      <div class="dk-mt-8">${btn('What language is this marked as?', 'data-ask', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    vp.querySelector('[data-ask]').addEventListener('click', () => {
      const code = languageOf(vp.querySelector('[data-article] p'));
      vp.querySelector('[data-out]').innerHTML = `Marked as <code>${code}</code>. `
        + (code === 'fr'
          ? '<strong class="dk-ok">Software can now use French rules for voice, quote marks and hyphens.</strong>'
          : '<strong class="dk-bad">French words, read and styled as English.</strong>');
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
