/**
 * Shareable read-only client brief links (/brief/#b1.<base64url-deflated-json>).
 * Runs 100% client-side with zero server storage.
 */

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const clean = str.replace(/-/g, '+').replace(/_/g, '/');
  const padded = clean + '==='.slice((clean.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function compressBytes(u8) {
  if (typeof CompressionStream !== 'function') return { prefix: 'b0', bytes: u8 };
  const stream = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const buf = await new Response(stream).arrayBuffer();
  return { prefix: 'b1', bytes: new Uint8Array(buf) };
}

async function decompressBytes(u8, prefix) {
  if (prefix === 'b0') return u8;
  if (prefix !== 'b1' || typeof DecompressionStream !== 'function') {
    throw new Error('This browser cannot open compressed brief links.');
  }
  const stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

/** Any small JSON value as text that fits in a link. */
export async function packLink(data) {
  const { prefix, bytes } = await compressBytes(new TextEncoder().encode(JSON.stringify(data)));
  return `${prefix}.${toBase64Url(bytes)}`;
}

export async function unpackLink(hash) {
  const m = /^#?(b[01])\.([\w-]{1,200000})$/.exec(String(hash || '').trim());
  if (!m) throw new Error('This link is damaged or incomplete. Ask the sender to copy the full link again.');
  try {
    return JSON.parse(new TextDecoder().decode(await decompressBytes(fromBase64Url(m[2]), m[1])));
  } catch {
    throw new Error('This link is damaged or incomplete. Ask the sender to copy the full link again.');
  }
}

export async function encodeBriefLink(brief, readiness, origin = window.location.origin) {
  const payload = {
    v: 1,
    title: String(brief?.title || 'Project Brief').slice(0, 180),
    overview: String(brief?.overview || '').slice(0, 1200),
    readiness: readiness ? { score: Math.round(readiness.score), label: readiness.label } : null,
    sections: (brief?.sections || [])
      .map((s) => ({
        title: s.title,
        items: (s.items || []).map((i) => String(i.text || '').trim()).filter(Boolean),
        pending: (s.pending || []).map((p) => [p.label, p.value || 'TO BE CONFIRMED']),
      }))
      .filter((s) => s.items.length > 0 || s.pending.length > 0),
    openDecisions: (brief?.openDecisions || []).slice(0, 30),
    assumptions: (brief?.assumptions || []).map((a) => (typeof a === 'string' ? a : a.text)).filter(Boolean),
  };

  return `${origin}/brief/#${await packLink(payload)}`;
}

/** Anyone can edit a link, so every field is checked before it is shown. */
function cleanSharedBrief(data) {
  const str = (v, max = 2000) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '');
  const list = (v) => (Array.isArray(v) ? v.slice(0, 200) : []);
  const score = Number(data.readiness?.score);
  return {
    v: 1,
    title: str(data.title, 180) || 'Project Brief',
    overview: str(data.overview),
    readiness: data.readiness && Number.isFinite(score)
      ? { score: Math.max(0, Math.min(100, Math.round(score))), label: str(data.readiness.label, 60) }
      : null,
    sections: list(data.sections).filter((s) => s && typeof s === 'object').map((s) => ({
      title: str(s.title, 180),
      items: list(s.items).map((i) => str(i)).filter(Boolean),
      pending: list(s.pending).filter(Array.isArray).map(([label, value]) => [str(label, 300), str(value, 120) || 'TO BE CONFIRMED']),
    })),
    openDecisions: list(data.openDecisions).map((d) => str(d)).filter(Boolean),
    assumptions: list(data.assumptions).map((a) => str(a)).filter(Boolean),
  };
}

export async function decodeBriefHash(hash) {
  const raw = String(hash || '').replace(/^#/, '').trim();
  if (!raw) throw new Error('This brief link has no brief data in it. Ask the sender to share it again.');
  const dot = raw.indexOf('.');
  if (dot < 2) throw new Error('This brief link is damaged or incomplete.');
  const prefix = raw.slice(0, dot);
  const body = raw.slice(dot + 1);
  if (prefix !== 'b0' && prefix !== 'b1') throw new Error('This brief link format is not supported.');
  if (body.length > 200000) throw new Error('This brief link is damaged or incomplete.');

  try {
    const rawBytes = fromBase64Url(body);
    const plainBytes = await decompressBytes(rawBytes, prefix);
    const data = JSON.parse(new TextDecoder().decode(plainBytes));
    if (!data || data.v !== 1 || !Array.isArray(data.sections)) {
      throw new Error('Unsupported brief version.');
    }
    return cleanSharedBrief(data);
  } catch {
    throw new Error('The brief link is damaged or incomplete. Ask the sender to copy the full link again.');
  }
}
