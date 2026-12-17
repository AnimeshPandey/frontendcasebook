/** Sign-in helpers shared by the browser and the unit tests. Links and sessions are made and checked only in workers/api. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.CasebookAuthCore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var AUTH_KEY = 'casebook-auth-v1';

  function normalizeEmail(email) {
    return String(email || '')
      .trim()
      .toLowerCase();
  }

  return {
    AUTH_KEY: AUTH_KEY,
    normalizeEmail: normalizeEmail,
  };
});
