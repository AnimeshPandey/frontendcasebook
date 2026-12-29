import { wireToggleDemo } from './_demo-utils.js';

// What a word processor might put on the clipboard: the same words twice.
const CLIPBOARD = {
  'text/html': '<h2><i><u>Dock B is closed on Friday.</u></i></h2>',
  'text/plain': 'Dock B is closed on Friday.',
};

// Put plain text where the caret is, or at the end when the caret is elsewhere.
function insertText(box, text) {
  const selection = window.getSelection();
  if (!selection.rangeCount || !box.contains(selection.anchorNode)) {
    box.append(text);
    return;
  }
  const range = selection.getRangeAt(0);
  range.deleteContents();
  range.insertNode(document.createTextNode(text));
  range.collapse(false);
}

export function initDemo(root) {
  const draw = (vp, plainOnly) => {
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15" id="paste-label">Shift note</p>
      <div class="dk-mt-8 dk-fs-13 dk-lh-15 dk-p-8-10 dk-border dk-r-8 dk-break-word dk-min-h-2-6em" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="paste-label"></div>
      <button type="button" class="dk-mt-8 case-check__opt" data-sample>Paste the sample</button>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const box = vp.querySelector('[contenteditable]');
    const state = vp.querySelector('[data-state]');
    // Keep the line breaks of pasted text visible.
    box.style.whiteSpace = 'break-spaces';

    const report = () => {
      const styled = box.querySelectorAll('*:not(br, div), div[style]').length;
      state.textContent = styled ? `The note now carries ${styled} formatting element${styled === 1 ? '' : 's'} from elsewhere.` : 'The note holds text only.';
      state.className = styled ? 'dk-bad' : 'dk-ok';
    };

    box.addEventListener('paste', (event) => {
      if (!plainOnly) return; // the browser inserts the formatted version itself
      event.preventDefault();
      insertText(box, event.clipboardData.getData('text/plain'));
      report();
    });
    box.addEventListener('input', report);

    vp.querySelector('[data-sample]').addEventListener('click', () => {
      // A button cannot press Ctrl+V, so this does what each version would do with the sample.
      if (plainOnly) box.append(CLIPBOARD['text/plain']);
      else box.insertAdjacentHTML('beforeend', CLIPBOARD['text/html']);
      report();
    });
    report();
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
