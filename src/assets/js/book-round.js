(function () {
  var btn = document.querySelector('[data-clock-start]'), out = document.querySelector('[data-clock-time]');
  if (!btn) return;
  var t0, timer;
  function tick() {
    var s = Math.floor((Date.now() - t0) / 1000), left = 45 * 60 - s;
    out.textContent = left > 0 ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + ' left' : 'Time. Wrap up and reveal the rest.';
    if (left <= 0) clearInterval(timer);
  }
  btn.addEventListener('click', function () {
    if (timer) { clearInterval(timer); timer = null; btn.textContent = 'Start the 45-minute clock'; out.hidden = true; return; }
    t0 = Date.now(); out.hidden = false; tick(); timer = setInterval(tick, 1000);
    btn.textContent = 'Stop the clock';
  });
})();
