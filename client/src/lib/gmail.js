import { fromGmail } from './emailParse.js';

/**
 * Optional Gmail import. The browser talks to Google directly with read-only access; the token stays in this page's
 * memory, never reaches our server, and is given back when the window closes. Off until VITE_GMAIL_CLIENT_ID is set.
 */
const CLIENT_ID = import.meta.env.VITE_GMAIL_CLIENT_ID || '';
const SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
const API = 'https://gmail.googleapis.com/gmail/v1/users/me';
let token = '';
let loading = null;

export const gmailReady = () => Boolean(CLIENT_ID);

export function loadGoogle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  loading ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = resolve;
    s.onerror = () => { loading = null; s.remove(); reject(new Error('Could not reach Google. Check your connection and try again.')); };
    document.head.append(s);
  });
  return loading;
}

/** Must run inside the click, or the browser blocks Google's window. */
export function connectGmail() {
  return new Promise((resolve, reject) => {
    window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: (r) => {
        if (r.error || !window.google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) { reject(new Error('Gmail access was not allowed, so nothing was read.')); return; }
        token = r.access_token;
        resolve();
      },
      error_callback: (e) => reject(new Error(e?.type === 'popup_failed_to_open' ? 'Your browser blocked the Google window. Allow pop-ups for this site and try again.' : 'The Google window was closed, so nothing was read.')),
    }).requestAccessToken();
  });
}

export function disconnectGmail() {
  if (token) window.google?.accounts?.oauth2?.revoke(token, () => {});
  token = '';
}

async function get(path) {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!res) throw new Error('Gmail did not answer. Check your connection and try again.');
  if (!res.ok) throw new Error(res.status === 401 ? 'Gmail access has expired. Close this window and connect again.' : 'Gmail would not open that. Please try again.');
  return res.json();
}

export async function listThreads(search = '') {
  const { threads = [] } = await get(`/threads?maxResults=12&q=${encodeURIComponent(search.trim() || 'in:inbox')}`);
  return Promise.all(threads.map(async ({ id }) => {
    const t = await get(`/threads/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`);
    const head = (name) => t.messages?.[0]?.payload?.headers?.find((h) => h.name === name)?.value || '';
    return { id, subject: head('Subject') || '(no subject)', from: head('From').replace(/\s*<[^>]*>/, '').replace(/"/g, ''), count: t.messages?.length || 1 };
  }));
}

export async function readThread(id) {
  const t = await get(`/threads/${encodeURIComponent(id)}?format=full`);
  return (t.messages || []).map(fromGmail);
}
