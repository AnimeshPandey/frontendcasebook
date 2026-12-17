/* Email-link sign-in. The session is an HttpOnly cookie on the API; localStorage keeps only the email to show. */
(function initCasebookAuth() {
  'use strict';

  var core = window.CasebookAuthCore;
  if (!core) {
    console.warn('[casebook-auth] CasebookAuthCore missing: load casebook-auth-core.js first');
    return;
  }

  var API = document.documentElement.dataset.api || '';
  var NETWORK_ERROR = "Couldn't reach the Casebook. Check your connection and try again.";
  var linkError = '';

  function loadAuth() {
    if (!API) return null;
    try {
      return JSON.parse(localStorage.getItem(core.AUTH_KEY));
    } catch (e) {
      return null;
    }
  }

  function setAuth(profile) {
    var before = loadAuth();
    try {
      if (profile) localStorage.setItem(core.AUTH_KEY, JSON.stringify({ email: profile.email, entitlements: profile.entitlements || [] }));
      else ['casebook-sync-v1', core.AUTH_KEY].forEach(function (key) { localStorage.removeItem(key); });
    } catch (e) { /* private mode: signed in for this page only */ }
    if (JSON.stringify(before) === JSON.stringify(loadAuth())) return;
    document.dispatchEvent(new CustomEvent('casebook-auth-change', { detail: profile }));
  }

  function api(method, path, body) {
    var options = { method: method, credentials: 'include' };
    if (method !== 'GET') {
      options.headers = { 'Content-Type': 'application/json' };
      options.body = JSON.stringify(body || {});
      options.keepalive = options.body.length < 60000; // browsers refuse larger ones
    }
    return fetch(API + path, options).then(function (res) {
      if (res.status === 401) setAuth(null);
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function takeTokenFromUrl() {
    var match = location.hash.match(/^#token=([\w-]+)$/);
    if (!match) return null;
    history.replaceState(null, '', location.pathname + location.search);
    return match[1];
  }

  function start() {
    if (!API) return Promise.resolve();
    var token = takeTokenFromUrl();
    if (!token && !loadAuth()) return Promise.resolve();
    return (token ? api('POST', '/auth/verify', { token: token }) : api('GET', '/me')).then(function (res) {
      if (res.ok) setAuth(res.data);
      else if (token) linkError = res.data.error || NETWORK_ERROR;
    }).catch(function () {
      if (token) linkError = NETWORK_ERROR;
    });
  }

  function sync() {
    if (!loadAuth()) return;
    import('./casebook-sync.js').then(function (m) { return m.sync(); }).catch(function () { /* offline: the next page view tries again */ });
  }

  function poseCasey() {
    var img = document.getElementById('account-casey-img');
    var note = document.getElementById('account-casey-milestone');
    if (!img || !note) return;
    var completed = 0;
    try {
      completed = (JSON.parse(localStorage.getItem('casebook-companion-v1')).casesCompleted || []).length;
    } catch (e) { /* no progress yet */ }
    var pose = completed >= 5 ? 'celebrate' : completed ? 'proud' : 'wave';
    img.src = (document.documentElement.dataset.assetBase || '/assets/casey/') + 'junior/' + pose + '.webp';
    img.alt = completed ? 'Casey celebrating your progress' : 'Casey waving hello';
    note.hidden = false;
    note.textContent = completed >= 5 ? completed + ' cases completed: nice streak.'
      : completed ? completed + ' case' + (completed === 1 ? '' : 's') + ' under your belt.'
        : 'Pick a case on the hub to get started.';
  }

  function bindAccountPage() {
    var form = document.getElementById('account-email-form');
    if (!form || !API) return;
    var $ = function (id) { return document.getElementById(id); };
    var email = $('account-email');
    var submit = form.querySelector('button[type="submit"]');

    function refresh() {
      var auth = loadAuth();
      $('account-closed').hidden = true;
      $('account-signed-in').hidden = !auth;
      $('account-signed-out').hidden = !!auth;
      $('account-error').textContent = linkError;
      if (auth) {
        $('account-signed-in-email').textContent = auth.email;
        poseCasey();
      }
    }

    function sayError(id, message) { $(id).textContent = message; }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var address = core.normalizeEmail(email.value);
      linkError = '';
      sayError('account-error', '');
      $('account-sent').textContent = '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
        sayError('account-error', 'Enter a valid email address, like you@example.com.');
        email.focus();
        return;
      }
      submit.disabled = true;
      submit.textContent = 'Sending…';
      api('POST', '/auth/send', { email: address }).then(function (res) {
        if (res.ok) $('account-sent').textContent = 'Check your email: we sent a link to ' + address + '. It works once, for 15 minutes.';
        else sayError('account-error', res.data.error || "Couldn't send the sign-in link. Try again.");
      }).catch(function () {
        sayError('account-error', NETWORK_ERROR);
      }).then(function () {
        submit.disabled = false;
        submit.textContent = 'Send sign-in link';
      });
    });

    function leave(method, path, failed) {
      sayError('account-signed-in-error', '');
      api(method, path).then(function (res) {
        if (!res.ok && res.status !== 401) return sayError('account-signed-in-error', failed);
        setAuth(null);
        refresh();
        email.focus();
      }).catch(function () {
        sayError('account-signed-in-error', NETWORK_ERROR);
      });
    }

    $('account-sign-out').addEventListener('click', function () {
      leave('POST', '/auth/signout', "Couldn't sign you out. Try again.");
    });
    $('account-delete').addEventListener('click', function () {
      if (!confirm('Delete your account? This removes your email address and saved progress from our server. Progress in this browser stays.')) return;
      leave('DELETE', '/me', "Couldn't delete the account. Try again.");
    });

    document.addEventListener('casebook-auth-change', refresh);
    document.addEventListener('casebook-progress-sync', refresh);
    refresh();
    return refresh;
  }

  function updateNavLabels() {
    var label = !API || loadAuth() ? 'Account' : 'Sign in';
    document.querySelectorAll('[data-casebook-auth-label], .hub-progress__account-link').forEach(function (el) {
      el.textContent = label;
    });
  }

  document.addEventListener('casebook-auth-change', updateNavLabels);
  updateNavLabels();
  var refreshPage = bindAccountPage();
  function run() { return start().then(function () { if (refreshPage) refreshPage(); sync(); }); }
  var ready = run();
  window.addEventListener('hashchange', function () { if (/^#token=/.test(location.hash)) run(); });

  document.addEventListener('visibilitychange', function () { if (document.hidden) sync(); });
  document.addEventListener('casebook-progress-reset', sync);

  window.CasebookAuth = { load: loadAuth, api: api, ready: ready };
}());
