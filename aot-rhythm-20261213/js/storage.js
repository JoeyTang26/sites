// IndexedDB persistence for imported audio and generated charts.

const DB_NAME = 'aot-rhythm';
const DB_VERSION = 1;
let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files');
      if (!db.objectStoreNames.contains('charts')) db.createObjectStore('charts');
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(store, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    try { result = fn(s); } catch (e) { reject(e); return; }
    t.oncomplete = () => resolve(result && result.__req ? result.__req.result : result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

const req = (r) => ({ __req: r });

export const store = {
  async putFile(id, blob, name) {
    return tx('files', 'readwrite', (s) => req(s.put({ blob, name, savedAt: Date.now() }, id)));
  },
  async getFile(id) {
    return tx('files', 'readonly', (s) => req(s.get(id)));
  },
  async deleteFile(id) {
    return tx('files', 'readwrite', (s) => req(s.delete(id)));
  },
  async putCharts(id, payload) {
    return tx('charts', 'readwrite', (s) => req(s.put(payload, id)));
  },
  async getCharts(id) {
    return tx('charts', 'readonly', (s) => req(s.get(id)));
  },
  async allChartKeys() {
    return tx('charts', 'readonly', (s) => req(s.getAllKeys()));
  },
  async clearAll() {
    await tx('files', 'readwrite', (s) => req(s.clear()));
    await tx('charts', 'readwrite', (s) => req(s.clear()));
  },
};

const LS_SETTINGS = 'aot-rhythm:settings';
const LS_SCORES = 'aot-rhythm:scores';

export const defaultSettings = {
  offsetMs: 0,
  volume: 0.85,
  autoplay: false,
  noteSpeed: 1,
};

export function loadSettings() {
  try {
    return { ...defaultSettings, ...JSON.parse(localStorage.getItem(LS_SETTINGS) || '{}') };
  } catch {
    return { ...defaultSettings };
  }
}

export function saveSettings(s) {
  localStorage.setItem(LS_SETTINGS, JSON.stringify(s));
}

export function loadScores() {
  try { return JSON.parse(localStorage.getItem(LS_SCORES) || '{}'); } catch { return {}; }
}

export function saveScore(songId, diff, entry) {
  const all = loadScores();
  const key = `${songId}:${diff}`;
  const prev = all[key];
  if (!prev || entry.score > prev.score) {
    all[key] = entry;
    localStorage.setItem(LS_SCORES, JSON.stringify(all));
  }
  return all[key];
}
