/**
 * casebook-progress-store.js: storage adapter for the companion progress blob.
 * localStorage is always the working copy; casebook-sync.js copies it to the
 * account while signed in. Load this before casey-companion.js.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.CasebookProgressStore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var hasLocalStorage = typeof localStorage !== 'undefined';

  var localStorageAdapter = {
    get: function (key) {
      if (!hasLocalStorage) return null;
      try {
        return localStorage.getItem(key);
      } catch (e) {
        return null; // private/incognito mode, storage disabled, quota, etc.
      }
    },
    set: function (key, value) {
      if (!hasLocalStorage) return false;
      try {
        localStorage.setItem(key, value);
        return true;
      } catch (e) {
        return false;
      }
    },
    remove: function (key) {
      if (!hasLocalStorage) return;
      try {
        localStorage.removeItem(key);
      } catch (e) {
        /* ignore */
      }
    },
  };

  var activeAdapter = localStorageAdapter;

  return {
    get: function (key) {
      return activeAdapter.get(key);
    },
    set: function (key, value) {
      return activeAdapter.set(key, value);
    },
    remove: function (key) {
      return activeAdapter.remove(key);
    },
    /**
     * Swaps the backing store. An adapter must implement get(key),
     * set(key, value), remove(key) — the same three-method shape as
     * localStorageAdapter, so a future account-backed adapter can fall
     * back to it for anonymous/offline use. Invalid adapters are
     * rejected (silently ignored) rather than partially applied.
     */
    setAdapter: function (adapter) {
      if (
        adapter &&
        typeof adapter.get === 'function' &&
        typeof adapter.set === 'function' &&
        typeof adapter.remove === 'function'
      ) {
        activeAdapter = adapter;
        return true;
      }
      return false;
    },
    /** Resets to the default localStorage adapter — mainly for tests. */
    resetAdapter: function () {
      activeAdapter = localStorageAdapter;
    },
    localStorageAdapter: localStorageAdapter,
  };
});
