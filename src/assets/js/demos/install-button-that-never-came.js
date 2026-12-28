import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export const BROWSERS = {
  chrome: { label: 'Chrome on Android', event: true, help: '' },
  safari: { label: 'Safari on iPhone', event: false, help: 'Open the Share menu and choose Add to Home Screen.' },
  firefox: { label: 'Firefox on a Mac', event: false, help: 'This browser does not install web apps. Everything works in the tab.' },
};

// What the page shows for install, given whether the browser fired beforeinstallprompt.
export function installView(name, fixed) {
  const browser = BROWSERS[name];
  if (browser.event) return { button: true, text: '' };
  return { button: false, text: fixed ? browser.help : '' };
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">Pick a browser (a model: nothing is installed)</p>
      <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${Object.entries(BROWSERS).map(([key, b]) => btn(b.label, `data-browser="${key}" aria-pressed="false"`)).join('')}</div>
      <div class="dk-mt-8" data-view></div>`;
    const view = vp.querySelector('[data-view]');
    const show = (name) => {
      for (const button of vp.querySelectorAll('[data-browser]')) button.setAttribute('aria-pressed', String(button.dataset.browser === name));
      const state = installView(name, fixed);
      view.innerHTML = `<div class="dk-p-12 dk-border dk-r-8">
        <p class="dk-m-0 dk-fs-13 dk-lh-15">Get the app for quicker access.</p>
        ${state.button ? `<div class="dk-mt-8">${btn('Install', 'data-install', true)}</div>` : ''}
        <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status">${state.text}${!state.button && !state.text ? '<strong class="dk-bad">There is nothing to press, and nothing says why.</strong>' : ''}</p>
      </div>`;
      view.querySelector('[data-install]')?.addEventListener('click', () => {
        view.querySelector('[role="status"]').textContent = 'The browser would now show its install question.';
      });
    };
    for (const button of vp.querySelectorAll('[data-browser]')) button.addEventListener('click', () => show(button.dataset.browser));
    show('chrome');
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
