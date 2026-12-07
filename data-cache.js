/* Session-only request cache. A credential change or logout cancels all previous reads. */
((root) => {
  'use strict';
  function create(credential, { now = Date.now, limit = 32 } = {}) {
    let owner = null;
    const entries = new Map();
    const clone = value => typeof structuredClone === 'function'
      ? structuredClone(value) : JSON.parse(JSON.stringify(value));
    const clear = () => {
      for (const entry of entries.values()) entry.controller?.abort();
      entries.clear();
    };
    function sync() {
      const current = credential();
      if (current !== owner) { clear(); owner = current; }
      return owner;
    }
    function invalidate(scope) {
      for (const [key, entry] of entries) if (entry.scope === scope) {
        entry.controller?.abort();
        entries.delete(key);
      }
    }
    function get(scope, params, fetcher, { ttl = 0, force = false, timeout = 0 } = {}) {
      const code = sync();
      const key = JSON.stringify([scope, Object.entries(params).sort(([a], [b]) => a.localeCompare(b))]);
      let entry = entries.get(key);
      if (entry?.promise) return entry.promise.then(clone);
      if (!force && entry && entry.until > now()) return Promise.resolve(clone(entry.value));
      // Touch the key on refresh. Limit data copies and never keep credentials in cache keys.
      entries.delete(key);
      const controller = new AbortController();
      entry = { scope, controller, promise: null };
      entries.set(key, entry);
      if (entries.size > limit) {
        for (const [old, e] of entries) if (!e.promise && e !== entry) {
          entries.delete(old); if (entries.size <= limit) break;
        }
      }
      const timer = timeout ? setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), timeout) : null;
      entry.promise = Promise.resolve().then(() => fetcher(controller.signal)).then(value => {
        if (credential() !== code || controller.signal.aborted) throw controller.signal.reason || new DOMException('Session changed', 'AbortError');
        if (entries.get(key) === entry && ttl > 0 && code) {
          entry.value = clone(value); entry.until = now() + ttl; entry.controller = null; entry.promise = null;
        } else if (entries.get(key) === entry) entries.delete(key);
        return value;
      }).catch(error => {
        if (entries.get(key) === entry) entries.delete(key);
        throw error;
      }).finally(() => { if (timer) clearTimeout(timer); });
      return entry.promise.then(clone);
    }
    return { get, invalidate, clear };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { create };
  else root.ArskinReadCache = { create };
})(globalThis);
