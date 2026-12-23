import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const PEOPLE = ['Aaron', 'Abby', 'Adele', 'Ahmed', 'Aiko', 'Alma', 'Amara', 'Ana', 'Anil', 'Arjun', 'Bea', 'Ben', 'Bilal', 'Bruno', 'Carla', 'Chen', 'Chloe', 'Dara', 'Dev', 'Diego', 'Elif', 'Emil', 'Esme', 'Farah', 'Felix', 'Gita', 'Hana', 'Hugo', 'Ines', 'Ivan', 'Jade', 'Jonas', 'Kai', 'Kemi', 'Lars', 'Lena', 'Luca', 'Maya', 'Mei', 'Nadia', 'Nils', 'Noor', 'Omar', 'Oscar', 'Priya', 'Rafa', 'Rosa', 'Sami', 'Tariq', 'Zoe'];
export const PAGE = 10;

export const NAVS = [
  { how: 'Every option a tab stop', tabStops: true, homeEnd: false, page: 0 },
  { how: 'Arrow keys only', tabStops: false, homeEnd: false, page: 0 },
  { how: 'Arrows, Home and End', tabStops: false, homeEnd: true, page: 0 },
  { how: 'Arrows, Home, End, Page Up and Page Down', tabStops: false, homeEnd: true, page: PAGE },
];

// Shortest key path; the first press is the Tab into the list.
export function keyCosts(n, nav) {
  const dist = Array(n).fill(Infinity);
  dist[0] = 1;
  const queue = [0];
  for (const i of queue) {
    const next = [i - 1, i + 1];
    if (nav.homeEnd) next.push(0, n - 1);
    if (nav.page) next.push(Math.max(0, i - nav.page), Math.min(n - 1, i + nav.page));
    for (const j of next) {
      if (j < 0 || j >= n || dist[j] !== Infinity) continue;
      dist[j] = dist[i] + 1;
      queue.push(j);
    }
  }
  return dist;
}

export function reachCost(n, nav) {
  const dist = keyCosts(n, nav);
  const mean = dist.reduce((a, b) => a + b, 0) / n;
  return { meanKeys: Math.round(mean * 10) / 10, worstKeys: Math.max(...dist), passKeys: nav.tabStops ? n + 1 : 2 };
}

export function nextIndex(key, i, n, page = PAGE) {
  const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: n - 1, PageDown: i + page, PageUp: i - page }[key];
  return to === undefined ? null : Math.min(n - 1, Math.max(0, to));
}

export function tabIndexes(n, active, roving) {
  return Array.from({ length: n }, (_, i) => (!roving || i === active ? 0 : -1));
}

const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;
const COUNTED = new Set(['Tab', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp']);

function summary(n, stops) {
  const g = PEOPLE.indexOf('Gita');
  if (stops > 1) {
    const r = reachCost(n, NAVS[0]);
    return `<p style="margin:0;">${status(`${plural(stops, 'tab stop', 'tab stops')} in this list, counted in the page. Getting from Task title to Save takes ${r.passKeys} presses of Tab.`, 'bad')}</p>
      <p style="margin:6px 0 0;">Reaching one teammate takes ${r.meanKeys} presses on average and ${r.worstKeys} at worst. Gita, option ${g + 1} of ${n}, takes ${keyCosts(n, NAVS[0])[g]}. The arrow keys only scroll the box.</p>`;
  }
  const r = reachCost(n, NAVS[3]);
  const rows = NAVS.slice(1).map((nav) => {
    const c = reachCost(n, nav);
    return `<li style="padding:4px 0;border-top:1px solid var(--casebook-border);">${nav.how}: ${c.meanKeys} on average, ${c.worstKeys} at worst, ${keyCosts(n, nav)[g]} for Gita</li>`;
  }).join('');
  return `<p style="margin:0;">${status(`${plural(stops, 'tab stop', 'tab stops')} in this list, counted in the page. Getting from Task title to Save takes ${r.passKeys} presses of Tab.`, 'ok')}</p>
    <p style="margin:6px 0 4px;">Key presses to reach one of ${n} teammates, from the control before the list. Gita is option ${g + 1}, in the middle:</p>
    <ul style="list-style:none;margin:0;padding:0;">${rows}</ul>`;
}

function setup(vp, mode) {
  const roving = mode === 'fixed';
  const tabs = tabIndexes(PEOPLE.length, 0, roving);
  vp.innerHTML = `
    <style>.rts-opt{padding:6px 10px;border-top:1px solid var(--casebook-border);cursor:pointer;overflow-wrap:anywhere;}.rts-opt:first-child{border-top:0;}.rts-opt:focus-visible{outline:3px solid var(--casebook-accent);outline-offset:-3px;}.rts-opt[aria-selected="true"]{font-weight:700;background:var(--casebook-surface-2);}</style>
    <div data-form style="font-size:13px;line-height:1.5;">
      <p style="margin:0;">${roving
        ? 'One teammate at a time has tabindex="0". Arrow keys, Home, End, Page Up and Page Down move it, ten at a time for paging. Enter or Space assigns.'
        : 'Every teammate has tabindex="0", so each one is a stop for the Tab key. Enter or Space assigns.'}</p>
      <label for="rts-title" style="display:block;margin-top:10px;font-weight:700;">Task title</label>
      <input id="rts-title" type="text" value="Fix the sign-up form" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-bg);color:var(--casebook-ink);font:inherit;">
      <p id="rts-label" style="margin:10px 0 4px;font-weight:700;">Assign to</p>
      <div role="listbox" aria-labelledby="rts-label" data-list style="max-height:180px;overflow-y:auto;border:1px solid var(--casebook-border);border-radius:6px;">
        ${PEOPLE.map((p, i) => `<div role="option" class="rts-opt" id="rts-${i}" tabindex="${tabs[i]}" aria-selected="false">${p}</div>`).join('')}
      </div>
      <div class="dk-mt-8">${btn('Save', 'data-save')}</div>
      <p data-keys style="margin:8px 0 0;color:var(--casebook-ink-muted);"></p>
      <div class="dk-mt-8">${btn('Count the key presses', 'data-run', true)}</div>
      <div data-out role="status" style="margin-top:8px;"></div>
    </div>`;

  const form = vp.querySelector('[data-form]');
  const list = vp.querySelector('[data-list]');
  const options = [...list.querySelectorAll('[role="option"]')];
  const keysLine = vp.querySelector('[data-keys]');
  let active = 0;
  let keys = 0;
  let counting = false;
  let note = 'Click in Task title, then press Tab until you reach Save.';

  const report = (msg = note) => {
    note = msg;
    const stops = list.querySelectorAll('[tabindex="0"]').length;
    keysLine.textContent = `Tab stops in the list: ${stops}${roving ? `, on ${PEOPLE[active]}` : ''}. ${msg}`;
  };
  const moveTo = (i) => {
    if (roving) {
      options[active].tabIndex = -1;
      options[i].tabIndex = 0;
    }
    active = i;
    options[i].focus();
    report();
  };
  const select = (i) => options.forEach((o, j) => o.setAttribute('aria-selected', String(j === i)));

  vp.querySelector('#rts-title').addEventListener('focus', () => {
    keys = 0;
    counting = true;
    report('Key presses since Task title: 0.');
  });
  form.addEventListener('keydown', (e) => {
    const inList = e.target.getAttribute('role') === 'option';
    if (inList && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      select(options.indexOf(e.target));
      return;
    }
    if (inList && roving) {
      const next = nextIndex(e.key, options.indexOf(e.target), options.length);
      if (next !== null) {
        e.preventDefault();
        moveTo(next);
      }
    }
    if (counting && (e.key === 'Tab' || (inList && COUNTED.has(e.key)))) {
      keys += 1;
      report(`Key presses since Task title: ${keys}.`);
    }
  });
  list.addEventListener('click', (e) => {
    const i = options.indexOf(e.target.closest('[role="option"]'));
    if (i < 0) return;
    moveTo(i);
    select(i);
  });
  vp.querySelector('[data-save]').addEventListener('focus', () => {
    if (!counting) return;
    counting = false;
    report(`You reached Save after ${plural(keys, 'key press', 'key presses')}.`);
  });
  vp.querySelector('[data-save]').addEventListener('click', () => {
    const chosen = options.find((o) => o.getAttribute('aria-selected') === 'true');
    report(chosen ? `Saved, assigned to ${chosen.textContent}.` : 'Saved, with nobody assigned.');
  });
  vp.querySelector('[data-run]').addEventListener('click', () => {
    vp.querySelector('[data-out]').innerHTML = summary(options.length, list.querySelectorAll('[tabindex="0"]').length);
  });
  report();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
