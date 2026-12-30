// The box a lesson or an SQL set is written in. A plain text box works at once. The code editor takes
// its place when the box comes near the screen, unless the reader is already in the text box: swapping
// then would take away the cursor, and on a phone the keyboard.
let boxes = 0;

// What a phone keyboard buries two taps deep. Tab types two spaces, the editor's own indent.
const KEYS = ['(', ')', '{', '}', '[', ']', "'", '"', '`', '=', '<', '>', ';', 'Tab'];

export function codeBox({ label, value, language, rows = 9, onInput = () => {}, onRun = () => {} }) {
  const id = `code-box-${(boxes += 1)}`;
  const area = Object.assign(document.createElement('textarea'), { id, rows, spellcheck: false, autocapitalize: 'off', autocomplete: 'off', value });
  area.setAttribute('autocorrect', 'off');
  const name = Object.assign(document.createElement('label'), { htmlFor: id, textContent: label });
  const el = document.createElement('div');
  el.className = 'lesson-editor';
  const keys = document.createElement('div');
  keys.className = 'lesson-keys';
  keys.setAttribute('role', 'group');
  keys.setAttribute('aria-label', `Symbols for ${label}`);
  el.append(name, keys, area);

  let text = value;
  let editor = null;
  let used = false;
  const typed = (next) => { text = next; onInput(next); };
  area.addEventListener('focus', () => { used = true; });
  area.addEventListener('input', () => typed(area.value));
  area.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); onRun(); }
  });

  const insert = (symbol) => {
    const typedText = symbol === 'Tab' ? '  ' : symbol;
    if (editor) { editor.insert(typedText); return; }
    used = true;
    area.setRangeText(typedText, area.selectionStart, area.selectionEnd, 'end');
    area.focus();
    typed(area.value);
  };
  // Shown on touch screens only. Out of the tab order: with a keyboard, the symbols are already there.
  keys.append(...KEYS.map((symbol) => Object.assign(document.createElement('button'), {
    type: 'button', className: 'lesson-key', textContent: symbol, tabIndex: -1,
    // Keeps the cursor where it is, and the on-screen keyboard open.
    onmousedown: (event) => event.preventDefault(),
    onclick: () => insert(symbol),
  })));

  const upgrade = async () => {
    const { createEditor } = await import('./challenges/editor.js');
    if (used) return;
    const host = document.createElement('div');
    host.className = 'ch-editor';
    // The editor is never shorter than the box it replaces, so nothing below it moves.
    host.style.setProperty('--code-box-height', `${area.offsetHeight}px`);
    editor = createEditor(host, {
      files: { [label]: text }, given: [], language,
      onChange: (_, next) => typed(next),
      onRun: () => { onRun(); return true; },
    });
    editor.show(label);
    area.replaceWith(host);
    name.removeAttribute('for');
    name.addEventListener('click', () => editor.focus());
  };

  // Tab still moves to the next control, as it did in the text box, so the keyboard is never trapped.
  const near = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    near.disconnect();
    // Offline or blocked: the text box stays, and does the same job.
    upgrade().catch(() => {});
  }, { rootMargin: '300px' });
  near.observe(area);

  return {
    el,
    get value() { return text; },
    set value(next) {
      text = next;
      if (editor) editor.load({ [label]: next });
      else area.value = next;
    },
  };
}
