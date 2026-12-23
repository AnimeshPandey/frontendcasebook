export function probe({ max = 2000 } = {}) {
  const api = window.__names;
  if (!api) throw new Error('the name engine did not load');
  const { computeAccessibleName, getRole, isInaccessible } = api;
  const label = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + [...el.classList].slice(0, 3).map((c) => `.${c}`).join('');
  const path = (el) => {
    const out = [];
    for (let p = el; p && p !== document.body && out.length < 4; p = p.parentElement) out.unshift(label(p));
    return out.join(' > ');
  };
  const flat = (t) => (t || '').replace(/\s+/g, ' ').trim();
  const NATIVE = 'a[href], area[href], button, input:not([type=hidden]), select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable=false])';
  const TEXTY = /^(text|search|url|tel|email|password|number)$/;
  const all = [...document.body.querySelectorAll('*')].filter((el) => !/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(el.tagName));
  const items = [];
  let hidden = 0;
  for (const el of all) {
    if (items.length >= max) break;
    const tag = el.tagName.toLowerCase();
    const role = getRole(el) || '';
    const tabindex = el.getAttribute('tabindex');
    const focusable = (el.matches(NATIVE) || (tabindex !== null && /^\s*-?\d/.test(tabindex))) && !el.matches(':disabled');
    const listed = focusable || /^(img|svg|input|select|textarea|button|meter|progress|output)$/.test(tag) || el.hasAttribute('role') || /^h[1-6]$/.test(tag) || /^(main|nav|header|footer|aside|form|section|search)$/.test(tag);
    if (!listed) continue;
    if (isInaccessible(el)) {
      hidden++;
      continue;
    }
    let name = flat(computeAccessibleName(el));
    let source = '';
    const attr = (n) => flat(el.getAttribute(n));
    const ids = (el.getAttribute('aria-labelledby') || '').trim().split(/\s+/).filter(Boolean);
    const found = ids.filter((id) => document.getElementById(id));
    const textField = (tag === 'input' && TEXTY.test(el.type)) || tag === 'textarea';
    // HTML-AAM's last step, placeholder; the vendored library skips it.
    if (!name && textField && (attr('placeholder') || attr('aria-placeholder'))) {
      name = attr('placeholder') || attr('aria-placeholder');
      source = attr('placeholder') ? 'placeholder' : 'aria-placeholder';
    }
    const labels = el.labels ? [...el.labels] : [];
    const own = flat(el.innerText);
    if (!source && name) {
      if (found.length) source = 'aria-labelledby';
      else if (attr('aria-label')) source = 'aria-label';
      else if (labels.length && flat(labels.map((l) => l.textContent).join(' '))) source = 'label';
      else if ((tag === 'img' || tag === 'area' || (tag === 'input' && el.type === 'image')) && attr('alt')) source = 'alt';
      else if (tag === 'input' && /^(submit|reset|button)$/.test(el.type)) source = el.hasAttribute('value') ? 'value' : 'default';
      else if (tag === 'fieldset' && el.querySelector(':scope > legend')) source = 'legend';
      else if (tag === 'table' && el.querySelector(':scope > caption')) source = 'caption';
      else if (tag === 'svg' && el.querySelector(':scope > title')) source = 'svg-title';
      else if (attr('title') && name === attr('title') && !flat(el.textContent)) source = 'title';
      else if (flat(el.textContent) || own || el.children.length) source = 'contents';
      else if (attr('title') === name) source = 'title';
      else source = 'other';
    }
    if (source === 'aria-label' && name !== attr('aria-label')) source = 'other';
    const visible = labels.length ? flat(labels.map((l) => l.innerText).join(' ')) : /^(input|select|textarea)$/.test(tag) ? '' : own;
    items.push({
      i: items.length,
      label: label(el),
      path: path(el),
      tag,
      role,
      name,
      source,
      focusable,
      visible: visible.slice(0, 300),
      ids,
      missing: ids.filter((id) => !document.getElementById(id)),
      href: tag === 'a' ? el.getAttribute('href') : null,
      alt: el.hasAttribute('alt'),
      type: tag === 'input' ? el.type : '',
      presentational: /^(presentation|none)$/.test(role),
    });
  }
  const orphans = [...document.querySelectorAll('[aria-labelledby]')]
    .filter((el) => !isInaccessible(el))
    .map((el) => ({ label: label(el), path: path(el), missing: el.getAttribute('aria-labelledby').trim().split(/\s+/).filter((id) => id && !document.getElementById(id)) }))
    .filter((x) => x.missing.length);
  return { items, hidden, orphans, total: all.length, capped: items.length >= max };
}

export const LANDMARKS = new Set(['banner', 'complementary', 'contentinfo', 'form', 'main', 'navigation', 'region', 'search']);
// ARIA 1.2 roles that require a name, plus link and button.
export const INTERACTIVE = new Set(['button', 'link', 'checkbox', 'radio', 'switch', 'textbox', 'searchbox', 'combobox', 'listbox', 'slider', 'spinbutton', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'tab', 'treeitem', 'option', 'meter', 'progressbar']);
const NO_DUPES = new Set(['radio', 'option', 'menuitemradio', 'treeitem', 'meter', 'progressbar']);

export const kind = (it) => {
  if (LANDMARKS.has(it.role)) return 'landmark';
  if (it.role === 'heading') return 'heading';
  if (it.tag === 'img' || it.role === 'img' || it.role === 'image' || it.tag === 'svg' || it.presentational && it.tag === 'img') return 'image';
  if (INTERACTIVE.has(it.role)) return 'control';
  return it.focusable ? 'focusable' : 'other';
};

const spoken = (t) => t.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[\p{P}\p{S}]+/gu, ' ').replace(/\s+/g, ' ').trim();

// WCAG 2.5.3 ignores case and punctuation; a lone symbol is no label.
export function labelInName(visible, name) {
  const v = spoken(visible);
  if (!v || !/[\p{L}\p{N}]/u.test(v)) return true;
  return ` ${spoken(name)} `.includes(` ${v} `);
}

export function explainNames({ items, orphans }) {
  const list = items.map((it) => ({ ...it, kind: kind(it), findings: [] }));
  const found = {};
  const add = (id, it) => {
    (found[id] ||= []).push(it.i);
    it.findings.push(id);
  };
  for (const it of list) {
    const needs = it.kind === 'control' || (it.kind === 'image' && it.role === 'img' && it.tag !== 'img');
    if (it.tag === 'img' && !it.alt && !it.presentational && !['aria-label', 'aria-labelledby'].includes(it.source)) add('img-no-alt', it);
    else if (needs && !it.name) add('no-name', it);
    if (needs || (it.tag === 'img' && it.alt)) {
      if (it.source === 'title') add('title-only', it);
      if (it.source === 'placeholder' || it.source === 'aria-placeholder') add('placeholder-only', it);
    }
    if (it.kind === 'control' && it.name && ['aria-label', 'aria-labelledby', 'title'].includes(it.source) && it.visible && !labelInName(it.visible, it.name)) add('label-in-name', it);
  }
  const groups = new Map();
  for (const it of list) {
    if (it.kind !== 'control' || !it.name || NO_DUPES.has(it.role)) continue;
    const key = `${it.role}\u0000${it.name.toLowerCase()}`;
    groups.set(key, [...(groups.get(key) || []), it]);
  }
  const dupes = [...groups.values()].filter((g) => g.length > 1 && !(g[0].role === 'link' && new Set(g.map((x) => x.href)).size === 1));
  for (const g of dupes) for (const it of g) it.findings.push('duplicate');
  if (dupes.length) found.duplicate = dupes.map((g) => g.map((x) => x.i));
  if (orphans.length) found['labelledby-missing'] = orphans;
  return { items: list, found, dupes: dupes.map((g) => ({ role: g[0].role, name: g[0].name, items: g.map((x) => x.i) })) };
}

export const ORDER = ['no-name', 'img-no-alt', 'labelledby-missing', 'label-in-name', 'duplicate', 'placeholder-only', 'title-only'];
