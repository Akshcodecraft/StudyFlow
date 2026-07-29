/* ==========================================================================
   storage.js — Centralized LocalStorage access layer
   All other modules read/write data through this object so persistence
   logic (serialization, error handling, namespacing) lives in one place.
   ========================================================================== */

const Storage = (() => {
  const PREFIX = "studyflow:";

  /** Build the namespaced key used in localStorage. */
  function key(name) {
    return PREFIX + name;
  }

  /**
   * Read and parse JSON from localStorage.
   * @param {string} name - logical key name (without prefix)
   * @param {*} fallback - value returned if key is missing or parsing fails
   */
  function get(name, fallback) {
    try {
      const raw = localStorage.getItem(key(name));
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      console.error(`Storage.get failed for "${name}":`, err);
      return fallback;
    }
  }

  /**
   * Serialize and write a value to localStorage.
   * @returns {boolean} whether the write succeeded
   */
  function set(name, value) {
    try {
      localStorage.setItem(key(name), JSON.stringify(value));
      return true;
    } catch (err) {
      console.error(`Storage.set failed for "${name}":`, err);
      return false;
    }
  }

  /** Remove a single namespaced key. */
  function remove(name) {
    try {
      localStorage.removeItem(key(name));
    } catch (err) {
      console.error(`Storage.remove failed for "${name}":`, err);
    }
  }

  /** Remove every StudyFlow key from localStorage (used by "Reset all data"). */
  function clearAll() {
    try {
      const toDelete = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) toDelete.push(k);
      }
      toDelete.forEach((k) => localStorage.removeItem(k));
      return true;
    } catch (err) {
      console.error("Storage.clearAll failed:", err);
      return false;
    }
  }

  /** Generate a reasonably unique id for list items (tasks, notes, etc). */
  function generateId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }

  return { get, set, remove, clearAll, generateId };
})();
