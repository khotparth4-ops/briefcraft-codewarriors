const OFF_MESSAGE = {
  '/api/compare-scope': 'Comparing a reply needs the AI review, which is switched off right now. You can still edit the brief yourself in step 4.',
  '/api/extract': 'Reading images, PDFs, audio and video needs the AI review, which is switched off right now. Paste the text instead, or attach a .txt or .pptx file.',
};

async function jsonFetch(url, options = {}) {
  let res;
  try {
    res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      signal: AbortSignal.timeout?.(70000),
      ...options,
    });
  } catch (err) {
    throw new Error(err?.name === 'TimeoutError'
      ? 'This is taking too long. Please try again.'
      : navigator.onLine === false
        ? 'You are offline. Your text is safe here; try again once you are connected.'
        : 'Could not reach BriefCraft. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.code === 'AI_NOT_CONFIGURED'
      ? OFF_MESSAGE[url] || 'This needs the AI review, which is switched off right now.'
      : data?.error?.message || `Something went wrong (error ${res.status}). Please try again.`;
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
