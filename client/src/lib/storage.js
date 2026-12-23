const HISTORY_KEY = 'br-cw:history:v1';
const MAX_ITEMS = 25;

export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    // A damaged entry is skipped, so one bad record cannot break the whole list.
    return Array.isArray(parsed)
      ? parsed.filter((s) => s && typeof s === 'object' && s.id && s.brief && typeof s.result?.originalText === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveSession(session) {
  const list = loadHistory().filter((s) => s.id !== session.id);
  const next = [{ ...session, updatedAt: new Date().toISOString() }, ...list].slice(0, MAX_ITEMS);
  // When the browser's storage is full, the oldest reviews make room for the newest one.
  for (let keep = next.length; keep > 0; keep = Math.floor(keep / 2)) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next.slice(0, keep)));
      return next.slice(0, keep);
    } catch {
      // Full or blocked: try again with fewer
    }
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
