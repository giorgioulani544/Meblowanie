// IndexedDB: projekty, zapisane wersje (historia zmian) i ustawienia.
// Gdy IndexedDB jest niedostępne (np. tryb prywatny), działa zapas w pamięci + localStorage.

const DB_NAME = 'meblowanie';
const DB_VER = 1;
let dbp = null;
let fallback = false;
const mem = { projects: new Map(), versions: new Map(), kv: new Map() };

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    const useFallback = () => {
      fallback = true;
      loadFallback();
      resolve(null);
    };
    if (!('indexedDB' in window)) return useFallback();
    let req;
    try {
      req = indexedDB.open(DB_NAME, DB_VER);
    } catch (e) {
      return useFallback();
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('versions')) {
        const v = db.createObjectStore('versions', { keyPath: 'id' });
        v.createIndex('projectId', 'projectId');
      }
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'k' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => useFallback();
  });
  return dbp;
}

function loadFallback() {
  try {
    const raw = localStorage.getItem('meblowanie-fallback');
    if (raw) {
      const o = JSON.parse(raw);
      for (const p of o.projects || []) mem.projects.set(p.id, p);
      for (const v of o.versions || []) mem.versions.set(v.id, v);
      for (const k of o.kv || []) mem.kv.set(k.k, k);
    }
  } catch (e) {
    /* brak */
  }
}
function saveFallback() {
  try {
    localStorage.setItem(
      'meblowanie-fallback',
      JSON.stringify({ projects: [...mem.projects.values()], versions: [...mem.versions.values()].slice(-30), kv: [...mem.kv.values()] }),
    );
  } catch (e) {
    /* przepełnienie */
  }
}

async function tx(store, mode, fn) {
  const db = await open();
  if (!db) {
    const r = fn(null, mem[store]);
    if (mode === 'readwrite') saveFallback();
    return r;
  }
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    const req = fn(s);
    if (req && 'onsuccess' in req) req.onsuccess = () => (result = req.result);
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const db = {
  onChange: null, // (id, usunięty) po każdej zmianie projektu zrobionej na tym urządzeniu
  get isFallback() {
    return fallback;
  },
  async allProjects() {
    const r = await tx('projects', 'readonly', (s, m) => (s ? s.getAll() : [...m.values()]));
    return (r || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  },
  getProject(id) {
    return tx('projects', 'readonly', (s, m) => (s ? s.get(id) : m.get(id)));
  },
  async putProject(p, { quiet = false } = {}) {
    await tx('projects', 'readwrite', (s, m) => (s ? s.put(p) : m.set(p.id, p)));
    if (!quiet) this.onChange?.(p.id, false);
  },
  async deleteProject(id, { quiet = false } = {}) {
    await tx('projects', 'readwrite', (s, m) => (s ? s.delete(id) : m.delete(id)));
    if (!quiet) this.onChange?.(id, true);
  },
  async versions(projectId) {
    const db_ = await open();
    let r;
    if (!db_) r = [...mem.versions.values()].filter((v) => v.projectId === projectId);
    else
      r = await new Promise((resolve, reject) => {
        const t = db_.transaction('versions', 'readonly');
        const req = t.objectStore('versions').index('projectId').getAll(projectId);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    return r.sort((a, b) => b.createdAt - a.createdAt);
  },
  putVersion(v) {
    return tx('versions', 'readwrite', (s, m) => (s ? s.put(v) : m.set(v.id, v)));
  },
  deleteVersion(id) {
    return tx('versions', 'readwrite', (s, m) => (s ? s.delete(id) : m.delete(id)));
  },
  async getKV(k, def = null) {
    const r = await tx('kv', 'readonly', (s, m) => (s ? s.get(k) : m.get(k)));
    return r ? r.v : def;
  },
  setKV(k, v) {
    return tx('kv', 'readwrite', (s, m) => (s ? s.put({ k, v }) : m.set(k, { k, v })));
  },
};
