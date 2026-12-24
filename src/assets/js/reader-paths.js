(function () {
  var done = [];
  try { done = (JSON.parse(localStorage.getItem('casebook-companion-v1')) || {}).casesCompleted || []; } catch (e) { /* no progress yet */ }
  if (!Array.isArray(done) || !done.length) return;

  var rows = [].slice.call(document.querySelectorAll('[data-path] [data-slug]'));
  var next = null, read = 0;
  rows.forEach(function (row) {
    if (done.indexOf(row.getAttribute('data-slug')) === -1) { next = next || row; return; }
    read++;
    row.classList.add('is-done');
    row.querySelector('[data-done]').hidden = false;
  });

  var line = document.querySelector('[data-path-progress]');
  if (line && read) {
    line.textContent = 'You have read ' + read + ' of ' + rows.length + ' on this device.';
    if (next) {
      var a = next.querySelector('a').cloneNode(true);
      a.querySelectorAll('.visually-hidden').forEach(function (s) { s.remove(); });
      line.append(' Next: ', a);
    }
    line.hidden = false;
  }

  document.querySelectorAll('[data-track-slugs]').forEach(function (el) {
    var slugs = el.getAttribute('data-track-slugs').trim().split(/\s+/);
    var n = slugs.filter(function (s) { return done.indexOf(s) !== -1; }).length;
    if (!n) return;
    el.textContent = n === slugs.length ? 'All ' + n + ' read' : n + ' of ' + slugs.length + ' read';
    el.hidden = false;
  });
})();
