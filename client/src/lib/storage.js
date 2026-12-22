const HISTORY_KEY = 'br-cw:history:v1';
const MAX_ITEMS = 25;

export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSession(session) {
  const list = loadHistory().filter((s) => s.id !== session.id);
  const next = [{ ...session, updatedAt: new Date().toISOString() }, ...list].slice(0, MAX_ITEMS);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Private browsing or quota full — keep in memory only
  }
  return next;
}

export function deleteSession(id) {
  const next = loadHistory().filter((s) => s.id !== id);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
  return [];
}
