async function jsonFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Request failed (HTTP ${res.status}).`;
    const err = new Error(msg);
    err.status = res.status;
    err.code = data?.error?.code || 'HTTP_ERROR';
    throw err;
  }
  return data;
}

export const api = {
  health: () => jsonFetch('/api/health', { method: 'GET' }),
  analyse: (text, domain = 'auto') => jsonFetch('/api/analyse', {
    method: 'POST',
    body: JSON.stringify({ text, domain }),
  }),
  compareScope: (baseline, text) => jsonFetch('/api/compare-scope', {
    method: 'POST',
    body: JSON.stringify({ baseline, text }),
  }),
  suggest: (baseline, projectType) => jsonFetch('/api/suggest', {
    method: 'POST',
    body: JSON.stringify({ baseline, projectType }),
  }),
  extract: ({ mimeType, dataBase64, filename }) => jsonFetch('/api/extract', {
    method: 'POST',
    body: JSON.stringify({ mimeType, dataBase64, filename }),
  }),
};
