// Wires the /search/ page to the search engine and draws what it finds.
import './casebook-search.mjs';
import { detectPaste, words } from './search-engine.mjs';

(function initCasebookSearchPage() {
  'use strict';

  var input = document.getElementById('casebook-search-input');
  var list = document.getElementById('casebook-search-results');
  var empty = document.getElementById('casebook-search-empty');
  var emptyMsg = empty ? empty.querySelector('.hub-empty__msg') : null;
  var count = document.getElementById('casebook-search-count');
  if (!input || !list || !window.CasebookSearch) return;

  function caseyLine(path, vars) {
    if (!window.CaseyCompanion || !window.CaseyCompanion.lineAt) return '';
    var tier = window.CaseyCompanion.readTier ? window.CaseyCompanion.readTier() : 'junior';
    return window.CaseyCompanion.lineAt(path, tier, vars) || '';
  }

  // Track-affinity bubble shown before the reader has typed anything —
  // same "2+ completions in a track with an unread case still there"
  // signal casey-hub.js's greeting uses, but computed from the embedded
  // liveCases list directly instead of hub card DOM (this page has no
  // card grid to query).
  function renderIdleBubble() {
    var bubbleEl = document.getElementById('search-casey-bubble');
    if (!bubbleEl || !window.CaseyCompanion) return;
    if (window.CaseyCompanion.shouldShowCaseyBehavior && !window.CaseyCompanion.shouldShowCaseyBehavior('bubble')) return;
    var liveEl = document.getElementById('search-live-cases');
    var live = [];
    try { live = liveEl ? JSON.parse(liveEl.textContent) : []; } catch (e) { /* ignore */ }
    var state = window.CaseyCompanion.getState ? window.CaseyCompanion.getState() : { casesCompleted: [] };
    var completed = {};
    (state.casesCompleted || []).forEach(function (s) { completed[s] = true; });

    var doneCounts = {};
    var unreadByTrack = {};
    live.forEach(function (c) {
      if (completed[c.slug]) {
        doneCounts[c.track] = (doneCounts[c.track] || 0) + 1;
      } else if (!unreadByTrack[c.track]) {
        unreadByTrack[c.track] = c; // first unread case in that track
      }
    });
    var topTrack = null;
    var topCount = 1;
    Object.keys(doneCounts).forEach(function (t) {
      if (doneCounts[t] > topCount) { topCount = doneCounts[t]; topTrack = t; }
    });

    var text;
    if (topTrack && unreadByTrack[topTrack]) {
      var trackLabelText = topTrack.split('-').map(function (w) { return { css: 'CSS', ux: 'UX', ai: 'AI', dom: 'DOM', cwv: 'CWV', javascript: 'JavaScript' }[w] || w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
      text = caseyLine('search.trackAffinity', { track: trackLabelText, title: unreadByTrack[topTrack].title });
    }
    if (!text) text = caseyLine('search.idle');
    if (!text) return;

    var assetBase = (document.documentElement.dataset.assetBase || '/assets/casey/').replace(/\/?$/, '/');
    var reactionSrc = assetBase + 'brand/reactions/curious.png';
    var poseSrc =
      assetBase +
      (window.CaseyCompanion.readTier ? window.CaseyCompanion.readTier() : 'junior') +
      '/curious.webp';

    bubbleEl.innerHTML =
      '<div class="casey-about-bubble casey-reaction-chip" role="note">' +
      '<img class="casey-reaction-chip__img" src="' +
      reactionSrc +
      '" width="48" height="48" alt="" ' +
      'onerror="this.onerror=null;this.src=\'' +
      poseSrc +
      '\';this.className=\'casey-about-bubble__img\'" />' +
      '<p class="casey-about-bubble__text"></p>' +
      '</div>';
    bubbleEl.querySelector('.casey-about-bubble__text').textContent = text;
  }
  var initialQuery = new URLSearchParams(window.location.search).get('q');
  var idleBubble = document.getElementById('search-casey-bubble');
  if (idleBubble) idleBubble.hidden = !!initialQuery;
  renderIdleBubble();

  var TRACK_LABELS = {}; // populated lazily from data-track-label attrs if present

  function trackLabel(track) {
    if (!track) return '';
    return track.split('-').map(function (w) { return { css: 'CSS', ux: 'UX', ai: 'AI', dom: 'DOM', cwv: 'CWV', javascript: 'JavaScript' }[w] || w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
  }

  function escapeHTML(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Marks the words that matched, so the reader can see why a result is there.
  function marked(text, hits) {
    return String(text).split(/([\p{L}\p{N}_-]+)/u).map(function (part, i) {
      var hit = i % 2 && words(part).some(function (w) { return hits.indexOf(w) !== -1; });
      return hit ? '<mark>' + escapeHTML(part) + '</mark>' : escapeHTML(part);
    }).join('');
  }

  function metaFor(doc) {
    if (doc.type === 'case') return trackLabel(doc.track) + (doc.status === 'live' ? ' \u00b7 Case' : ' \u00b7 Planned, not yet published');
    if (doc.type === 'guide') return doc.area + ' \u00b7 Guide';
    if (doc.type === 'book') return 'Part ' + doc.part + ' \u00b7 The book';
    return (doc.company || '') + ' \u00b7 Reading library';
  }

  function resultHTML(r, extra) {
    var doc = r.doc;
    var inner =
      '<span class="casebook-search__result-title">' + escapeHTML(doc.title) + '</span>' +
      (r.symptom ? '<span class="casebook-search__result-symptom">' + marked(r.symptom, r.hits) + '</span>' : '') +
      '<span class="casebook-search__result-meta">' + escapeHTML(metaFor(doc)) + '</span>';
    if (!doc.url) {
      var planned = doc.type === 'case' ? ' casebook-search__result--planned' : '';
      return '<li><div class="casebook-search__result' + planned + '">' + inner + '</div></li>';
    }
    var rel = doc.type === 'library' ? ' rel="noopener noreferrer"' : '';
    return '<li><a class="casebook-search__result" href="' + escapeHTML(doc.url) + '"' + rel + '>' + inner + '</a>' + (extra || '') + '</li>';
  }

  function answerHTML(r) {
    var doc = r.doc;
    if (doc.type !== 'case' || !doc.url) return resultHTML(r);
    var extra =
      '<p class="casebook-search__why">' + ((doc.principle || '').length > 3 ? 'The idea behind it: ' + escapeHTML(doc.principle) + '. ' : '') +
      '<a href="' + escapeHTML(doc.url) + '#demo">See it break</a></p>';
    return resultHTML(r, extra).replace('<li>', '<li class="casebook-search__answer">');
  }

  function group(title, items) {
    if (!items.length) return '';
    return '<h2 class="casebook-search__group">' + title + '</h2><ul class="casebook-search__results" role="list">' + items.join('') + '</ul>';
  }

  var help = document.getElementById('casebook-search-help');
  var pasteNote = document.getElementById('casebook-search-paste');

  function render(found, query, pasted) {
    var bubbleEl = document.getElementById('search-casey-bubble');
    if (bubbleEl) bubbleEl.hidden = !!query; // idle suggestion only makes sense before a real search is active

    var tool = query ? detectPaste(pasted || query) : null;
    pasteNote.hidden = !tool;
    pasteNote.innerHTML = tool ? 'That looks like ' + escapeHTML(tool.label) + '. <a href="' + tool.url + '">Read it with the tool made for it</a>.' : '';

    var results = found ? found.results : [];
    help.hidden = !query || (found.strong && results.length > 0);
    if (!query) {
      list.innerHTML = '';
      empty.hidden = true;
      count.textContent = '';
      return;
    }
    var shown = '"' + (query.length > 80 ? query.slice(0, 80) + '\u2026' : query) + '"';
    if (!results.length) {
      list.innerHTML = '';
      empty.hidden = false;
      if (emptyMsg) {
        emptyMsg.textContent = caseyLine('search.zeroResults', { query: shown.slice(1, -1) }) || 'Nothing matches that search.';
      }
      count.textContent = 'No results for ' + shown;
      return;
    }
    empty.hidden = true;
    var many = results.length + ' result' + (results.length === 1 ? '' : 's');
    count.textContent = found.strong ? many + ' for ' + shown : 'No clear match for ' + shown + '. ' + many + ' to try, closest first.';

    var top = found.strong ? answerHTML(results[0]) : null;
    var rest = found.strong ? results.slice(1) : results;
    var pick = function (types) { return rest.filter(function (r) { return types.indexOf(r.doc.type) !== -1; }).map(function (r) { return resultHTML(r); }); };
    var cases = pick(['case']);
    list.innerHTML =
      (top ? group('Best match', [top]) : '') +
      group(found.strong ? 'More cases' : 'Closest guesses', cases) +
      group('Guides and the book', pick(['guide', 'book'])) +
      group('Elsewhere', pick(['library']));
  }

  var debounceTimer = null;
  var pastedText = '';
  var latest = 0;
  function onInput() {
    var query = input.value;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () {
      var mine = ++latest;
      var raw = pastedText && pastedText.replace(/\s+/g, ' ').indexOf(query.replace(/\s+/g, ' ').slice(0, 40)) !== -1 ? pastedText : '';
      window.CasebookSearch.find(raw || query, { limit: 30 }).then(function (found) {
        if (mine !== latest) return; // a newer keystroke has its own answer coming
        render(query.trim() ? found : null, query.trim(), raw);
        // Only a short one-line question goes in the address, so a pasted log never does.
        var share = !raw && query.length <= 120 ? query.trim() : '';
        history.replaceState(null, '', share ? '?q=' + encodeURIComponent(share) : location.pathname);
      });
    }, 120);
  }

  input.addEventListener('input', onInput);
  // A text field flattens line breaks, so keep what was really pasted.
  input.addEventListener('paste', function (event) {
    var text = event.clipboardData ? event.clipboardData.getData('text') : '';
    pastedText = /\n/.test(text.trim()) ? text.slice(0, 200000) : '';
  });

  function setQuery(value) {
    pastedText = '';
    input.value = value;
    onInput();
    input.focus();
  }
  help.addEventListener('click', function (event) {
    var button = event.target.closest('button[data-say], button[data-add]');
    if (!button) return;
    setQuery(button.dataset.say || (input.value.trim() + ' ' + button.dataset.add).trim());
  });

  // Arrow keys walk the results, Escape returns to an empty box.
  document.getElementById('search-page').addEventListener('keydown', function (event) {
    var links = Array.prototype.slice.call(list.querySelectorAll('a.casebook-search__result'));
    var at = links.indexOf(document.activeElement);
    if (event.key === 'Escape' && (event.target === input || at !== -1) && input.value) {
      event.preventDefault();
      setQuery('');
      return;
    }
    if (event.isComposing || (event.target !== input && at === -1) || !links.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      links[Math.min(at + 1, links.length - 1)].focus();
    } else if (event.key === 'ArrowUp' && at !== -1) {
      event.preventDefault();
      (at === 0 ? input : links[at - 1]).focus();
    } else if (event.key === 'Enter' && event.target === input) {
      event.preventDefault();
      links[0].click();
    }
  });

  // Support ?q= deep links (e.g. from the home page box).
  if (initialQuery) {
    input.value = initialQuery;
    onInput();
  }
}());
