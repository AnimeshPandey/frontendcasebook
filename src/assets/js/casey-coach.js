/**
 * casey-coach.js — case surface; delegates to CaseyCompanion.
 */
(function initCaseyCoach() {
  var dataEl = document.getElementById('casey-data');
  if (!dataEl) return;
  var caseyData;
  try {
    caseyData = JSON.parse(dataEl.textContent);
  } catch (e) {
    return;
  }
  if (!window.CaseyCompanion) return;
  window.CaseyCompanion.init({ surface: 'case', caseyData: caseyData });

  // CaseyGuide: set a smarter opening bubble based on the user's progress context.
  if (window.CaseyGuide) {
    CaseyGuide.recordEvent('case-started');
    var startSuggestion = CaseyGuide.suggest('case-start');
    if (startSuggestion && startSuggestion.line) {
      document.querySelectorAll('.casey-coach__bubble').forEach(function (el) {
        el.textContent = startSuggestion.line;
      });
    }
  }

  initDock();

  // Listen for case completion and forward to CaseyGuide.
  document.addEventListener('case-case-completed', function () {
    if (window.CaseyGuide) {
      CaseyGuide.recordEvent('case-completed');
    }
  });

  function initDock() {
    var dock = document.getElementById('casey-dock');
    if (!dock) return;
    var toggle = dock.querySelector('.casey-coach__toggle');
    var isOpen = false;
    var openedAt = 0;

    function setOpen(open) {
      isOpen = open;
      openedAt = window.scrollY;
      dock.classList.toggle('casey-coach--open', open);
      toggle.setAttribute('aria-expanded', String(open));
    }

    toggle.addEventListener('click', function () { setOpen(!isOpen); });
    dock.addEventListener('click', function (e) {
      if (e.target.closest('a, .casey-coach__chip, .casey-coach__settings')) setOpen(false);
    }, true);
    document.addEventListener('pointerdown', function (e) {
      if (isOpen && !dock.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !isOpen) return;
      setOpen(false);
      toggle.focus();
    });
    window.addEventListener('scroll', function () {
      if (isOpen && Math.abs(window.scrollY - openedAt) > 240) setOpen(false);
    }, { passive: true });

    if (!window.ResizeObserver) return;
    var more = dock.querySelector('.casey-coach__more');
    var dockH = '';
    new ResizeObserver(function () {
      // Mid-close heights would restyle the whole page on every frame.
      if (isOpen || (more && more.offsetHeight)) return;
      var h = dock.offsetHeight + 'px';
      if (h === dockH) return;
      dockH = h;
      document.documentElement.style.setProperty('--casey-dock-h', h);
    }).observe(dock);
  }
}());
