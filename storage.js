const KEY = "hangtimer.v1";
const KEY_ACTIVE = "hangtimer.activeSession";

export function loadDB() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { version: 1, sessions: [], settings: {} };
    const data = JSON.parse(raw);
    if (!data.version) data.version = 1;
    if (!data.sessions) data.sessions = [];
    if (!data.settings) data.settings = {};
    return data;
  } catch {
    return { version: 1, sessions: [], settings: {} };
  }
}

export function saveDB(db) {
  localStorage.setItem(KEY, JSON.stringify(db));
}

export function loadActive() {
  try {
    return JSON.parse(localStorage.getItem(KEY_ACTIVE) || "null");
  } catch {
    return null;
  }
}

export function saveActive(obj) {
  if (obj) localStorage.setItem(KEY_ACTIVE, JSON.stringify(obj));
  else localStorage.removeItem(KEY_ACTIVE);
}
