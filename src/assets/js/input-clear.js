(function () {
  'use strict';
  document.querySelectorAll('input[data-clearable]').forEach(function (input) {
    var wrap = document.createElement('span');
    wrap.className = 'cb-clear-wrap';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cb-clear';
    btn.setAttribute('aria-label', input.dataset.clearable || 'Clear');
    btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
    wrap.appendChild(btn);
    function sync() { wrap.classList.toggle('has-value', input.value !== ''); }
    input.addEventListener('input', sync);
    btn.addEventListener('click', function () {
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    });
    sync();
  });
})();
