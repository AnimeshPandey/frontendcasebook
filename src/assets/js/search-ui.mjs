// How a result looks and how the keyboard moves through results, shared by every search box.
import { words } from './search-engine.mjs';

export function escapeHTML(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Marks the words that matched, so the reader can see why a result is there.
function marked(text, hits) {
  return String(text).split(/([\p{L}\p{N}_-]+)/u).map((part, i) =>
    i % 2 && words(part).some((w) => hits.includes(w)) ? `<mark>${escapeHTML(part)}</mark>` : escapeHTML(part)).join('');
}

const CASED = { ai: 'AI', css: 'CSS', ux: 'UX', dom: 'DOM', cwv: 'CWV', javascript: 'JavaScript' };
const trackLabel = (track) => String(track || '').split('-').map((w) => CASED[w] || w).join(' ');

const OTHER = { tool: 'Tool', challenge: 'Challenge', post: 'Writing', term: 'Glossary term', tape: 'Broken stream tape' };

function metaFor(doc) {
  if (doc.type === 'case') return `${trackLabel(doc.track)}${doc.status === 'live' ? ' · Case' : ' · Planned, not yet published'}`;
  if (doc.type === 'guide') return `${doc.area} · Guide`;
  if (doc.type === 'drill') return `${trackLabel(doc.track)} · Exercise`;
  if (doc.type === 'book') return `Part ${doc.part} · The book`;
  if (OTHER[doc.type]) return OTHER[doc.type];
  return `${doc.company || ''} · Reading library`;
}

export function resultHTML(r, extra = '') {
  const { doc } = r;
  const inner =
    `<span class="casebook-search__result-title">${escapeHTML(doc.title)}</span>` +
    (r.symptom ? `<span class="casebook-search__result-symptom">${marked(r.symptom, r.hits)}</span>` : '') +
    `<span class="casebook-search__result-meta">${escapeHTML(metaFor(doc))}</span>`;
  if (!doc.url) {
    return `<li><div class="casebook-search__result${doc.type === 'case' ? ' casebook-search__result--planned' : ''}">${inner}</div></li>`;
  }
  const rel = doc.type === 'library' ? ' rel="noopener noreferrer"' : '';
  return `<li><a class="casebook-search__result" href="${escapeHTML(doc.url)}"${rel}>${inner}</a>${extra}</li>`;
}

// The best match answers: what the case says is wrong, then the way to the demo and the page.
export function answerHTML(r) {
  const { doc } = r;
  if (doc.type !== 'case' || !doc.url) return resultHTML(r);
  const why = doc.about || (doc.principle || '').length > 3 && `The idea behind it: ${doc.principle}.`;
  const url = escapeHTML(doc.url);
  const extra = (why ? `<p class="casebook-search__why">${escapeHTML(why)}</p>` : '') +
    `<p class="casebook-search__links"><a href="${url}#demo">See it break</a><a href="${url}">Open the case</a></p>`;
  return resultHTML(r, extra).replace('<li>', '<li class="casebook-search__answer">');
}

export const listHTML = (items) => `<ul class="casebook-search__results" role="list">${items.join('')}</ul>`;

// Arrow keys walk the results, typing goes back to the box, Escape empties it.
export function bindKeys(root, input, list, clear) {
  root.addEventListener('keydown', (event) => {
    const links = [...list.querySelectorAll('a.casebook-search__result')];
    const at = links.indexOf(document.activeElement);
    if (event.isComposing || (event.target !== input && at === -1)) return;
    if (event.key === 'Escape' && input.value) {
      event.preventDefault();
      clear();
      input.focus();
    } else if (event.key === 'ArrowDown' && links.length) {
      event.preventDefault();
      links[Math.min(at + 1, links.length - 1)].focus();
    } else if (event.key === 'ArrowUp' && at !== -1) {
      event.preventDefault();
      (at === 0 ? input : links[at - 1]).focus();
    } else if (at !== -1 && event.key.length === 1 && event.key !== ' ' && !event.metaKey && !event.ctrlKey) {
      input.focus();
    }
  });
}

// A short list that follows the typing, for the home box and the palette.
export function liveResults({ root, input, status, list, find, limit = 6 }) {
  let timer;
  let latest = 0;
  const show = () => {
    const mine = ++latest;
    const query = input.value.trim();
    if (!query) {
      status.textContent = '';
      list.innerHTML = '';
      return;
    }
    find(query, { limit }).then((found) => {
      if (mine !== latest) return;
      // A tool, challenge, post, term or tape named by the words goes after the cases and guides.
      const items = [...found.results, ...(found.more || []).slice(0, 2)];
      const n = items.length;
      const all = `<a class="search-all" href="/search/?q=${encodeURIComponent(query.slice(0, 120))}">Open the full search</a>`;
      status.textContent = !n ? 'No results. Try fewer or other words.' : found.strong ? `${n} ${n === 1 ? 'result' : 'results'}` : 'No clear match. Closest guesses:';
      list.innerHTML = listHTML(items.map((r, i) => (i === 0 && found.strong ? answerHTML(r) : resultHTML(r)))) + all;
    });
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(show, 120);
  });
  bindKeys(root, input, list, () => {
    input.value = '';
    show();
  });
}
