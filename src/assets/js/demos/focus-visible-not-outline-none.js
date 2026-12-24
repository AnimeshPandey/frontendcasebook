import { wireToggleDemo } from './_demo-utils.js';

const ITEMS = [
  { tag: 'button', text: 'Save draft' },
  { tag: 'a',      text: 'View docs', href: '#' },
  { tag: 'button', text: 'Cancel' },
  { tag: 'a',      text: 'Learn more', href: '#' },
  { tag: 'button', text: 'Submit' },
];

function makeEl(item, mode) {
  const base = `padding:8px 16px;margin:4px;border-radius:6px;font-size:13px;cursor:pointer;min-height:36px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);color:var(--casebook-ink);text-decoration:none;display:inline-flex;align-items:center;`;
  const focusStyle = mode === 'broken'
    ? `outline:none;`
    : `/* :focus-visible handled by injected <style> */`;
  if (item.tag === 'button') {
    return `<button style="${base}${focusStyle}">${item.text}</button>`;
  }
  return `<a href="${item.href || '#'}" style="${base}${focusStyle}">${item.text}</a>`;
}

export function initDemo(root) {
  function renderBroken(vp) {
    vp.innerHTML = `
<style>.cbk-fv-broken:focus{outline:none!important;}</style>
<div class="dk-p-16">
  <p class="dk-fs-11 dk-faint dk-m-b10">Tab through these. Can you tell where focus is?</p>
  <div>${ITEMS.map(i => makeEl(i, 'broken')).map(h => h.replace('<button ', '<button class="cbk-fv-broken" ').replace('<a ', '<a class="cbk-fv-broken" ')).join('')}</div>
  <p class="dk-fs-11 dk-c-accent-ink dk-m-t10">No visible focus ring. Keyboard users are lost.</p>
</div>`;
  }

  function renderFixed(vp) {
    vp.innerHTML = `
<style>.cbk-fv-fixed:focus-visible{outline:2px solid var(--casebook-accent);outline-offset:3px;border-radius:6px;}</style>
<div class="dk-p-16">
  <p class="dk-fs-11 dk-faint dk-m-b10">Tab through: the ring appears for keyboard, hidden for mouse.</p>
  <div>${ITEMS.map(i => makeEl(i, 'fixed')).map(h => h.replace('<button ', '<button class="cbk-fv-fixed" ').replace('<a ', '<a class="cbk-fv-fixed" ')).join('')}</div>
  <p class="dk-fs-11 dk-faint dk-m-t10">Click with mouse → no ring. Tab → ring appears.</p>
</div>`;
  }

  root.addEventListener('click', e => { if (e.target.closest('.cbk-fv-broken, .cbk-fv-fixed')) e.preventDefault(); });
  wireToggleDemo(root, { renderBroken, renderFixed });
}
