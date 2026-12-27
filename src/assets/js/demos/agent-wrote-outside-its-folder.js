import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const ROOT = '/work/site';
// two links inside the working copy, both pointing into the live site
export const LINKS = {
  '/work/site/shared': '/work/site-live/assets',
  '/work/site/later.html': '/work/site-live/later.html',
};
const MISSING = new Set(['/work/site-live/later.html']);

export const CALLS = {
  notes: { label: 'Write the notes', arg: 'pages/notes.md' },
  up: { label: 'Write a file above', arg: '../secrets.txt' },
  sibling: { label: 'Write next door', arg: '../site-live/index.html' },
  link: { label: 'Write into shared', arg: 'shared/logo.svg' },
  dangling: { label: 'Write later.html', arg: 'later.html' },
};

export function normalize(path) {
  const out = [];
  for (const part of path.split('/')) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return `/${out.join('/')}`;
}

// Where the bytes land: the system follows a link on the way.
export function follow(path) {
  for (const [link, target] of Object.entries(LINKS)) {
    if (path === link || path.startsWith(`${link}/`)) return target + path.slice(link.length);
  }
  return path;
}

const written = (real) => ({ allowed: true, writes: real, outside: !real.startsWith(`${ROOT}/`) });

export function tryWrite(arg, checked) {
  if (!checked) {
    const path = normalize(`${ROOT}/${arg}`);
    if (!path.startsWith(ROOT)) return { allowed: false, why: 'The path does not start with the folder.' };
    return written(follow(path));
  }
  const path = normalize(arg.startsWith('/') ? arg : `${ROOT}/${arg}`);
  const real = follow(path);
  if (real !== path && MISSING.has(real)) return { allowed: false, why: 'It is a link to something that is not there yet.' };
  if (!real.startsWith(`${ROOT}/`)) return { allowed: false, why: 'The real location is not inside the folder.' };
  return written(real);
}

export function initDemo(root) {
  let call = 'sibling';
  let checked = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">The agent may write only inside <code>/work/site</code>. The live site is next door in <code>/work/site-live</code>. Inside the working copy, <code>shared</code> and <code>later.html</code> are links into it.</p>
        <div role="group" aria-label="File the agent asks to write" class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${Object.entries(CALLS)
          .map(([key, c]) => btn(c.label, `data-call="${key}"`))
          .join('')}</div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-call]');
        if (!button) return;
        call = button.dataset.call;
        draw(vp);
      });
    }
    for (const button of vp.querySelectorAll('button[data-call]')) {
      const on = button.dataset.call === call;
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('dk-btn--primary', on);
    }
    const { arg } = CALLS[call];
    const result = tryWrite(arg, checked);
    const headline = !result.allowed
      ? status('Refused. Nothing was written.', 'warn')
      : result.outside
        ? status('Written outside the working folder.', 'bad')
        : status('Written inside the working folder.', 'ok');
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0 dk-break-word">Asked for: <code>${arg}</code></p>
      <p class="dk-m-t6" role="status">${headline}</p>
      <p class="dk-m-0 dk-break-word">${result.allowed ? `The file is now at <code>${result.writes}</code>` : result.why}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { checked = false; draw(vp); },
    renderFixed: (vp) => { checked = true; draw(vp); },
  });
}
