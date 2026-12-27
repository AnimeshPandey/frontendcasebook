// Ctrl K or Cmd K searches from any page. The engine and index load on first use.
let dialog;
// On a Mac, Ctrl K in a text field already deletes to the end of the line.
const mac = /Mac|iP(hone|ad|od)/.test(navigator.platform);

async function build() {
  const [{ createSearch }, { liveResults }] = await Promise.all([import('./casebook-search.mjs'), import('./search-ui.mjs')]);
  const el = document.createElement('dialog');
  el.className = 'search-palette';
  el.setAttribute('aria-label', 'Search');
  el.innerHTML =
    '<div class="search-palette__row">' +
    '<input class="casebook-search__input" type="search" autocomplete="off" spellcheck="false" aria-label="Paste an error or say what you see" placeholder="Paste an error or say what you see">' +
    '<button type="button" class="casebook-search__chip">Close</button></div>' +
    '<p class="casebook-search__count" role="status"></p><div class="search-palette__results"></div>';
  document.body.append(el);
  el.querySelector('button').addEventListener('click', () => el.close());
  // A click on the backdrop lands on the dialog itself.
  el.addEventListener('click', (event) => { if (event.target === el) el.close(); });
  liveResults({
    root: el,
    input: el.querySelector('input'),
    status: el.querySelector('[role="status"]'),
    list: el.querySelector('.search-palette__results'),
    find: createSearch((url) => fetch(url)).find,
    limit: 8,
  });
  return el;
}

if (mac) document.querySelectorAll('[data-mod-k]').forEach((key) => { key.textContent = '\u2318 K'; });

document.addEventListener('keydown', async (event) => {
  if (event.defaultPrevented || event.repeat || event.altKey || event.shiftKey || !(mac ? event.metaKey : event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
  event.preventDefault();
  dialog ??= build();
  const el = await dialog;
  if (el.open) el.close();
  else {
    el.showModal();
    el.querySelector('input').select();
  }
});
