import { wireToggleDemo } from './_demo-utils.js';

const LATER = 150;

const draw = (vp, transition) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">A search box over a list that takes a moment to draw. Press a button, or type yourself.</p>
    <label class="dk-block dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15">Search <input type="text" class="dk-p-8 dk-border dk-r-8 dk-max-w-full" data-field autocomplete="off"></label>
    <p class="dk-flex dk-wrap dk-gap-8 dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-type>Type "keyboard" quickly</button><button type="button" class="dk-btn dk-btn--primary" data-insert>Fix the typo in "helo"</button></p>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const field = vp.querySelector('[data-field]');
  const status = vp.querySelector('[data-state]');
  const buttons = [...vp.querySelectorAll('button')];
  let state = '';
  let timer;
  let typing;
  let lost = 0;
  let pending = false;
  const say = (line, good) => {
    status.textContent = line;
    status.className = good ? 'dk-ok' : 'dk-bad';
  };
  const commit = (value) => {
    state = value;
    pending = false;
    // Writing a different string into an input puts its cursor at the end.
    if (field.value !== value) field.value = value;
  };
  field.addEventListener('input', () => {
    const typed = field.value;
    const wanted = field.selectionStart;
    if (!transition) {
      commit(typed);
      say(`The box holds "${typed}" and the cursor is at position ${wanted}, where you were typing.`, true);
      return;
    }
    // What React does for a controlled input whose state has not changed yet: put the old value back.
    // A key pressed before the update lands is added to that old value, and replaces the waiting one.
    if (pending) lost += 1;
    pending = true;
    field.value = state;
    clearTimeout(timer);
    timer = setTimeout(() => {
      commit(typed);
      const at = field.selectionStart;
      if (lost) say(`The box holds "${typed}". ${lost} ${lost === 1 ? 'keystroke' : 'keystrokes'} got lost.`, false);
      else if (at !== wanted) say(`The cursor jumped from position ${wanted} to position ${at}, the end.`, false);
      else say(`The box holds "${typed}". Typing slowly at the end, nothing looks wrong.`, true);
      lost = 0;
    }, LATER);
  });
  const reset = (value) => {
    clearTimeout(timer);
    clearInterval(typing);
    lost = 0;
    commit(value);
  };
  const press = (letter) => {
    const at = field.selectionStart;
    field.setRangeText(letter, at, field.selectionEnd, 'end');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  };
  vp.querySelector('[data-type]').addEventListener('click', () => {
    reset('');
    field.focus();
    status.textContent = 'Typing...';
    status.className = '';
    buttons.forEach((button) => { button.disabled = true; });
    const word = 'keyboard';
    let i = 0;
    typing = setInterval(() => {
      if (!field.isConnected) return clearInterval(typing);
      press(word[i]);
      i += 1;
      if (i === word.length) {
        clearInterval(typing);
        buttons.forEach((button) => { button.disabled = false; });
      }
    }, 60);
  });
  vp.querySelector('[data-insert]').addEventListener('click', () => {
    reset('helo');
    field.focus();
    field.setSelectionRange(3, 3);
    press('l');
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, true),
    renderFixed: (vp) => draw(vp, false),
  });
}
