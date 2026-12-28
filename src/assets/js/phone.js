(function () {
  var root = document.querySelector('.phone');
  if (!root) return;
  var mq = function (q) { return matchMedia(q).matches; };
  var probe = function (css) {
    var el = document.createElement('div');
    el.style.cssText = 'position:fixed;top:0;left:0;width:1px;visibility:hidden;pointer-events:none;' + css;
    el.setAttribute('aria-hidden', 'true');
    root.appendChild(el);
    return el;
  };
  var units = ['100vh', '100svh', '100lvh', '100dvh'].map(function (u) { return [u, probe('height:' + u)]; });
  var safe = probe('padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)');
  var zoomed = { 15: 'not tried yet', 16: 'not tried yet' };
  var vv = window.visualViewport;
  var restored = false;

  function px(n) { return Math.round(n) + ' px'; }
  function yes(v) { return v ? 'yes' : 'no'; }
  function first(feature, values, none) {
    return values.filter(function (v) { return mq('(' + feature + ': ' + v + ')'); }).join(', ') || none;
  }

  function read() {
    var s = getComputedStyle(safe);
    var scale = vv ? vv.scale : 1;
    var rows = {
      viewport: units.map(function (u) { return [u[0], u[1].offsetHeight ? px(u[1].offsetHeight) : 'not supported']; })
        .concat([['Window inner height', px(innerHeight)]]),
      keyboard: vv ? [
        ['Page (layout) viewport', Math.round(innerWidth) + ' × ' + px(innerHeight)],
        ['Visible viewport', Math.round(vv.width) + ' × ' + px(vv.height)],
        ['Hidden at the bottom', px(Math.max(0, innerHeight - vv.height * scale - vv.offsetTop))],
        ['Zoom', scale.toFixed(2)],
      ] : [['Visible viewport', 'this browser does not report it']],
      safe: ['Top', 'Right', 'Bottom', 'Left'].map(function (side) { return [side, px(parseFloat(s['padding' + side]))]; }),
      pointer: [
        ['Main pointer', first('pointer', ['coarse', 'fine'], 'none')],
        ['Can hover', yes(mq('(hover: hover)'))],
        ['Any pointer', first('any-pointer', ['coarse', 'fine'], 'none')],
        ['Touch points', String(navigator.maxTouchPoints || 0)],
      ],
      screen: [
        ['Screen', screen.width + ' × ' + px(screen.height)],
        ['Device pixel ratio', String(Math.round(devicePixelRatio * 100) / 100)],
        ['Widest colour gamut', ['rec2020', 'p3', 'srgb'].filter(function (g) { return mq('(color-gamut: ' + g + ')'); })[0] || 'unknown'],
      ],
      install: [
        ['Opened as', ['fullscreen', 'standalone', 'minimal-ui'].filter(function (m) { return mq('(display-mode: ' + m + ')'); })[0] || (navigator.standalone ? 'standalone' : 'a browser tab')],
        ['Install prompt event', yes('onbeforeinstallprompt' in window)],
        ['Service workers', yes('serviceWorker' in navigator)],
        ['Push', yes('PushManager' in window)],
        ['Notification permission', window.Notification ? Notification.permission : 'not available here'],
        ['App icon badge', yes('setAppBadge' in navigator)],
        ['Back and forward cache', restored ? 'this view came from it' : 'go to another page and back to test'],
      ],
      settings: [
        ['Reduce motion', yes(mq('(prefers-reduced-motion: reduce)'))],
        ['Contrast', first('prefers-contrast', ['more', 'less', 'custom'], 'no preference')],
        ['Colour scheme', first('prefers-color-scheme', ['dark', 'light'], 'no preference')],
        ['Forced colours', yes(mq('(forced-colors: active)'))],
        ['Reduce transparency', yes(mq('(prefers-reduced-transparency: reduce)'))],
      ],
    };
    rows.keyboard.push(['15 px input', zoomed[15]], ['16 px input', zoomed[16]]);
    return rows;
  }

  function draw() {
    var rows = read();
    Object.keys(rows).forEach(function (key) {
      var list = root.querySelector('[data-readout="' + key + '"] dl');
      rows[key].forEach(function (row, i) {
        var dd = list.children[i] && list.children[i].lastElementChild;
        if (!dd) {
          var pair = document.createElement('div');
          var dt = document.createElement('dt');
          dt.textContent = row[0];
          dd = document.createElement('dd');
          pair.append(dt, dd);
          list.append(pair);
        }
        if (dd.textContent !== row[1]) dd.textContent = row[1];
      });
    });
  }

  var queued = false;
  function later() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; draw(); });
  }

  window.addEventListener('pageshow', function (event) {
    if (!event.persisted) return;
    restored = true;
    draw();
  });

  [window, vv].forEach(function (target) {
    if (!target) return;
    target.addEventListener('resize', later);
    target.addEventListener('scroll', later, { passive: true });
  });
  ['(pointer: coarse)', '(hover: hover)', '(prefers-reduced-motion: reduce)', '(prefers-color-scheme: dark)', '(forced-colors: active)'].forEach(function (q) {
    var list = matchMedia(q);
    if (list.addEventListener) list.addEventListener('change', later);
  });

  root.querySelectorAll('[data-zoom]').forEach(function (input) {
    input.addEventListener('focus', function () {
      var before = vv ? vv.scale : 1;
      setTimeout(function () {
        zoomed[input.dataset.zoom] = vv && vv.scale > before + 0.01 ? 'zoomed the page' : 'no zoom';
        draw();
      }, 500);
    });
  });

  var status = root.querySelector('[data-status]');
  var fallback = root.querySelector('[data-fallback]');
  root.querySelector('[data-copy]').addEventListener('click', function () {
    draw();
    var text = Array.from(root.querySelectorAll('[data-readout]'), function (section) {
      var values = Array.from(section.querySelectorAll('dt'), function (dt) { return dt.textContent + ': ' + dt.nextElementSibling.textContent; });
      return [section.querySelector('h2').textContent].concat(values).join('\n');
    }).concat(navigator.userAgent).join('\n\n');
    var byHand = function () {
      fallback.hidden = false;
      fallback.value = text;
      fallback.select();
      status.textContent = 'Copying was blocked. Select the text and copy it.';
    };
    if (!navigator.clipboard) return byHand();
    navigator.clipboard.writeText(text).then(function () { status.textContent = 'Copied.'; }, byHand);
  });

  draw();
})();
