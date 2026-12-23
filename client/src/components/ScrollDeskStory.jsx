import { useEffect, useRef, useState } from 'react';
import { Eye, LampDesk, Search, X } from 'lucide-react';
import * as THREE from 'three';
import walnutUrl from '../assets/walnut.webp';

const CHAPTERS = [
  {
    from: 0.0,
    to: 0.18,
    at: 0.10,
    num: '01',
    label: 'Request',
    title: 'The request, as it arrived.',
    body: 'The client’s message lands on the desk word for word. Everything that follows traces back to this sheet.',
  },
  {
    from: 0.18,
    to: 0.36,
    at: 0.28,
    num: '02',
    label: 'Mask',
    title: 'Contact details are masked first.',
    body: 'Dark strips cover the email and phone number before any text reaches the AI. The budget stays readable.',
  },
  {
    from: 0.36,
    to: 0.58,
    at: 0.49,
    num: '03',
    label: 'Verify',
    title: 'No quote, no confirmation.',
    body: 'Each confirmed card stays threaded to the exact words it came from. A claim with no matching words goes in the tray.',
  },
  {
    from: 0.58,
    to: 0.78,
    at: 0.68,
    num: '04',
    label: 'Check',
    title: 'Contradictions stay open.',
    body: '“4-page site” and “8 pages total” cannot both be true. BriefCraft pins them side by side and leaves the choice to the client.',
  },
  {
    from: 0.78,
    to: 1.01,
    at: 0.94,
    num: '05',
    label: 'Brief',
    title: 'A brief you can actually send.',
    body: 'Only confirmed facts go in. Everything else is marked to be confirmed, so nobody mistakes a guess for a promise.',
    cta: 'Try it on your request',
  },
];

const INSPECT_CARDS = [
  {
    id: 'form',
    badge: 'Exact match',
    kind: 'confirmed',
    quote: 'WhatsApp order form',
    note: 'Found verbatim in the client message. Locked into the Deliverables Checklist and Final Brief.',
  },
  {
    id: 'budget',
    badge: 'Exact match',
    kind: 'confirmed',
    quote: 'Budget around Rs 60,000',
    note: 'Preserved untouched during PII masking and verified verbatim on the original request.',
  },
  {
    id: 'seo',
    badge: 'Not found',
    kind: 'needs_review',
    quote: 'SEO optimization',
    note: 'No exact quote exists in the client message. Stamped NOT FOUND in the review tray and excluded from the brief.',
  },
  {
    id: 'conflictA',
    badge: 'Conflict, first side',
    kind: 'conflict',
    quote: '4-page site',
    note: 'Clashes directly with “8 pages total”. Held open so you confirm the real count with the client.',
  },
  {
    id: 'conflictB',
    badge: 'Conflict, second side',
    kind: 'conflict',
    quote: '8 pages total',
    note: 'Clashes directly with “4-page site”. BriefCraft never guesses or averages conflicting requirements.',
  },
];

// Continuous 6-axis camera keyframes (raised look.y seats desk in clear lane below top caption)
const CAM_KEYS = [
  { p: 0.00, pos: [0.25, 5.1, 7.4], look: [0.05, 0.42, 0.05] },
  { p: 0.18, pos: [0.15, 4.35, 6.1], look: [0.05, 0.42, 0.12] },
  { p: 0.36, pos: [0.10, 4.2, 5.9], look: [0.05, 0.42, 0.15] },
  { p: 0.58, pos: [0.90, 4.5, 6.9], look: [0.75, 0.46, 0.10] },
  { p: 0.78, pos: [0.30, 4.1, 6.3], look: [0.25, 0.55, -0.25] },
  { p: 1.00, pos: [0.55, 4.9, 7.2], look: [0.45, 0.42, 0.10] },
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const deg = (d) => (d * Math.PI) / 180;

function sampleCamKeys(p) {
  if (p <= CAM_KEYS[0].p) return CAM_KEYS[0];
  const last = CAM_KEYS[CAM_KEYS.length - 1];
  if (p >= last.p) return last;
  for (let i = 0; i < CAM_KEYS.length - 1; i++) {
    const a = CAM_KEYS[i];
    const b = CAM_KEYS[i + 1];
    if (p >= a.p && p <= b.p) {
      const k = smooth(a.p, b.p, p);
      return {
        pos: [lerp(a.pos[0], b.pos[0], k), lerp(a.pos[1], b.pos[1], k), lerp(a.pos[2], b.pos[2], k)],
        look: [lerp(a.look[0], b.look[0], k), lerp(a.look[1], b.look[1], k), lerp(a.look[2], b.look[2], k)],
      };
    }
  }
  return last;
}

const PAPER_W = 2.6;
const PAPER_D = 1.85;
const REQ_TEX_W = 768;
const REQ_TEX_H = 546;
const TRAY_X = 2.38;
const TRAY_Z = 0.92;

// Deterministic PRNG for organic procedural grain textures
function makeRng(seedStart) {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/**
 * Custom dark warm-studio environment map baked via PMREMGenerator.
 * Gives rich metallic brass glints & subtle walnut satin reflections without RoomEnvironment's white washout.
 */
function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0705);

  const warmSoftbox = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 3.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd7a3).multiplyScalar(1.35) }),
  );
  warmSoftbox.position.set(-3.5, 4.5, -1.5);
  warmSoftbox.lookAt(0, 0, 0);

  const coolWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 2.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0x627aa0).multiplyScalar(0.62) }),
  );
  coolWindow.position.set(5.5, 3.2, -5.0);
  coolWindow.lookAt(0, 0, 0);

  const warmRimBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(8.0, 2.0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0x52341d).multiplyScalar(0.38) }),
  );
  warmRimBounce.position.set(0, 0.5, 6.0);
  warmRimBounce.lookAt(0, 0, 0);

  envScene.add(warmSoftbox, coolWindow, warmRimBounce);
  const envRT = pmrem.fromScene(envScene, 0.055);

  envScene.traverse((obj) => {
    obj.geometry?.dispose();
    obj.material?.dispose();
  });
  pmrem.dispose();
  return envRT;
}

/**
 * Deep American Black Walnut procedural PBR set (color + roughness + bump).
 */
function makeWalnutTextures(aniso) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = roughCanvas.height = bumpCanvas.height = size;

  const ctx = colorCanvas.getContext('2d');
  const rctx = roughCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');
  if (!ctx || !rctx || !bctx) return { map: null, roughnessMap: null, bumpMap: null };

  ctx.fillStyle = '#24140a';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#9a9a9a';
  rctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const rand = makeRng(8111);
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.04) * 18 + Math.cos(y * 0.015) * 11 + Math.sin(y * 0.095) * 3;
    const band = (Math.sin((y + wave) * 0.09) + 1) * 0.5;
    const dark = (Math.sin((y + wave * 0.6) * 0.24) + 1) * 0.5;
    const r = Math.round(lerp(30, 52, band) - dark * 7 + (rand() - 0.5) * 4);
    const g = Math.round(lerp(16, 29, band) - dark * 4 + (rand() - 0.5) * 2);
    const b = Math.round(lerp(8, 15, band) - dark * 2);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, 2);

    // Pores are slightly rougher (brighter in roughnessMap) & recessed (darker in bumpMap)
    const roughV = Math.round(lerp(136, 198, dark));
    rctx.fillStyle = `rgb(${roughV},${roughV},${roughV})`;
    rctx.fillRect(0, y, size, 2);

    const bumpV = Math.round(lerp(150, 92, dark));
    bctx.fillStyle = `rgb(${bumpV},${bumpV},${bumpV})`;
    bctx.fillRect(0, y, size, 2);
  }

  // Subtle plank seams
  ctx.fillStyle = 'rgba(10,5,2,0.55)';
  rctx.fillStyle = '#e0e0e0';
  bctx.fillStyle = '#202020';
  [128, 256, 384].forEach((py) => {
    ctx.fillRect(0, py, size, 2);
    rctx.fillRect(0, py, size, 2);
    bctx.fillRect(0, py, size, 2);
  });

  const make = (canvas, isColor) => {
    const t = new THREE.CanvasTexture(canvas);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.2, 1.5);
    t.anisotropy = aniso;
    return t;
  };
  return {
    map: make(colorCanvas, true),
    roughnessMap: make(roughCanvas, false),
    bumpMap: make(bumpCanvas, false),
  };
}

function makeLeatherBumpTexture(aniso) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  const rand = makeRng(4219);
  for (let i = 0; i < 4200; i++) {
    const v = 92 + Math.floor(rand() * 76);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 0.7 + rand() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = aniso;
  return tex;
}

/**
 * Soft rounded-rectangle AO contact shadow texture (replaces circular dark puddles).
 */
function makeRoundedShadowTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, size, size);
  ctx.shadowColor = 'rgba(6, 3, 1, 0.88)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = 'rgba(6, 3, 1, 0.72)';
  const pad = 42;
  const r = 16;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(size - pad - r, pad);
  ctx.quadraticCurveTo(size - pad, pad, size - pad, pad + r);
  ctx.lineTo(size - pad, size - pad - r);
  ctx.quadraticCurveTo(size - pad, size - pad, size - pad - r, size - pad);
  ctx.lineTo(pad + r, size - pad);
  ctx.quadraticCurveTo(pad, size - pad, pad, size - pad - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft circular radial-gradient sprite texture so dust motes NEVER render as white squares.
 */
function makeDustSpriteTexture() {
  const size = 32;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 224, 178, 1)');
  g.addColorStop(0.45, 'rgba(255, 214, 158, 0.45)');
  g.addColorStop(1, 'rgba(255, 200, 140, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Engraved millimeter-tick drafting ruler top texture for brushed brass instrument look.
 */
function makeRulerTopTexture(aniso) {
  const w = 1024;
  const h = 64;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#c59d52';
  ctx.fillRect(0, 0, w, h);
  const rand = makeRng(771);
  // Fine longitudinal brushed streaks
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,235,190,0.08)' : 'rgba(60,38,10,0.09)';
    ctx.fillRect(0, y, w, 1);
  }
  ctx.fillStyle = '#3b2610';
  for (let i = 0; i <= 100; i++) {
    const x = 24 + (i / 100) * (w - 48);
    const isCm = i % 10 === 0;
    const isHalf = i % 5 === 0 && !isCm;
    const tickH = isCm ? 24 : isHalf ? 15 : 9;
    ctx.fillRect(x, 0, isCm ? 2 : 1, tickH);
    if (isCm) {
      ctx.font = '600 13px "IBM Plex Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i / 10), x, 42);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

/**
 * Subtle organic cotton-rag paper grain overlay.
 */
function addPaperGrain(ctx, w, h, seed) {
  const rand = makeRng(seed);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(130, 110, 82, 0.032)' : 'rgba(255, 250, 236, 0.045)';
    ctx.fillRect(x, y, 2, 1);
  }
}

/**
 * Draws the archival cotton client request sheet AND measures exact highlight & PII boxes.
 */
function buildRequestTextureAndMetrics(aniso) {
  const c = document.createElement('canvas');
  c.width = REQ_TEX_W * 2;
  c.height = REQ_TEX_H * 2;
  const ctx = c.getContext('2d');
  if (!ctx) return { texture: null, emailStrip: null, phoneStrip: null };
  ctx.scale(2, 2);

  ctx.fillStyle = '#efe7d6';
  ctx.fillRect(0, 0, REQ_TEX_W, REQ_TEX_H);
  addPaperGrain(ctx, REQ_TEX_W, REQ_TEX_H, 1021);
  ctx.strokeStyle = '#c8baa2';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, REQ_TEX_W - 20, REQ_TEX_H - 20);

  ctx.fillStyle = '#5e3a06';
  ctx.font = '600 18px "IBM Plex Sans", sans-serif';
  ctx.fillText('Crumb & Co, as sent', 42, 58);
  ctx.fillStyle = '#c8baa2';
  ctx.fillRect(42, 74, REQ_TEX_W - 84, 2);

  const drawMeasuredLine = (segments, startX, baselineY) => {
    ctx.font = '500 28px "Newsreader Variable", Georgia, serif';
    let x = startX;
    for (const seg of segments) {
      const w = ctx.measureText(seg.text).width;
      if (seg.bg) {
        ctx.fillStyle = seg.bg;
        ctx.fillRect(x - 4, baselineY - 24, w + 8, 33);
        if (seg.line) {
          ctx.fillStyle = seg.line;
          ctx.fillRect(x - 4, baselineY + 6, w + 8, 2.5);
        }
      }
      ctx.fillStyle = '#0d0a07';
      ctx.fillText(seg.text, x, baselineY);
      x += w;
    }
  };

  drawMeasuredLine([
    { text: 'Build a ' },
    { text: '4-page site', bg: '#eed0ca', line: '#9e261b' },
    { text: ' — make it ' },
    { text: 'accha sa', bg: '#f2dfb8', line: '#875000' },
  ], 44, 152);

  drawMeasuredLine([
    { text: 'with a ' },
    { text: 'WhatsApp order form', bg: '#d0e6cb', line: '#1f6b2a' },
    { text: ' ' },
    { text: 'before Diwali', bg: '#f2dfb8', line: '#875000' },
    { text: '.' },
  ], 44, 212);

  drawMeasuredLine([
    { text: 'Actually ' },
    { text: '8 pages total', bg: '#eed0ca', line: '#9e261b' },
    { text: '. ' },
    { text: 'Budget: Rs 60,000', bg: '#d0e6cb', line: '#1f6b2a' },
  ], 44, 272);

  ctx.font = '23px "IBM Plex Sans", sans-serif';
  const emailLabel = 'Email:';
  const emailVal = 'ananya@crumbco.in';
  const phoneLabel = 'Phone:';
  const phoneVal = '+91 98220 44556';
  const valStartPx = 154;

  ctx.fillStyle = '#2f281f';
  ctx.fillText(emailLabel, 44, 360);
  ctx.fillText(emailVal, valStartPx, 360);
  ctx.fillText(phoneLabel, 44, 418);
  ctx.fillText(phoneVal, valStartPx, 418);

  const emailWidthPx = ctx.measureText(emailVal).width;
  const phoneWidthPx = ctx.measureText(phoneVal).width;

  ctx.fillStyle = '#9e261b';
  ctx.font = '20px "IBM Plex Sans", sans-serif';
  ctx.fillText('Terms: “unlimited revisions & payment after launch”', 44, 488);

  const pxToStrip = (startPx, widthPx, baselineY) => {
    const padPx = 22;
    const centerPxX = startPx + widthPx / 2;
    const centerPxY = baselineY - 7;
    return {
      x: (centerPxX / REQ_TEX_W - 0.5) * PAPER_W,
      z: (centerPxY / REQ_TEX_H - 0.5) * PAPER_D,
      width: ((widthPx + padPx * 2) / REQ_TEX_W) * PAPER_W,
    };
  };

  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = aniso;
  return {
    texture,
    emailStrip: pxToStrip(valStartPx, emailWidthPx, 360),
    phoneStrip: pxToStrip(valStartPx, phoneWidthPx, 418),
  };
}

function makeStripTexture(label, aniso) {
  const c = document.createElement('canvas');
  c.width = 720;
  c.height = 136;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.scale(2, 2);
  ctx.fillStyle = '#191410';
  ctx.fillRect(0, 0, 360, 68);
  ctx.strokeStyle = '#c59d52';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 352, 60);
  ctx.fillStyle = '#e6be70';
  ctx.font = '600 26px "IBM Plex Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 180, 35);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function makeIndexCardTexture({ tag, quote, sub, accent, bg }, aniso) {
  const c = document.createElement('canvas');
  c.width = 880;
  c.height = 496;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.scale(2, 2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 440, 248);
  addPaperGrain(ctx, 440, 248, 303);
  ctx.strokeStyle = '#c8baa2';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 432, 240);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 440, 14);
  ctx.font = '600 18px "IBM Plex Sans", sans-serif';
  ctx.fillText(tag, 26, 56);
  ctx.fillStyle = '#0d0a07';
  ctx.font = '500 34px "Newsreader Variable", Georgia, serif';
  ctx.fillText(quote, 26, 126);
  ctx.fillStyle = '#2f281f';
  ctx.font = '20px "IBM Plex Sans", sans-serif';
  ctx.fillText(sub, 26, 190);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function drawBriefTexture(canvas, scoreValue, tbcAlpha) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.fillStyle = '#f2ebdc';
  ctx.fillRect(0, 0, 640, 480);
  addPaperGrain(ctx, 640, 480, 909);
  ctx.strokeStyle = '#b9934c';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 624, 464);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#5e3a06';
  ctx.font = '600 17px "IBM Plex Sans", sans-serif';
  ctx.fillText('Final brief', 36, 56);
  ctx.fillStyle = '#0d0a07';
  ctx.font = '500 34px "Newsreader Variable", Georgia, serif';
  ctx.fillText('Crumb & Co Website', 36, 102);

  // Centered Readiness box
  ctx.fillStyle = '#e5dcc9';
  ctx.fillRect(452, 32, 152, 76);
  ctx.strokeStyle = '#c8baa2';
  ctx.lineWidth = 2;
  ctx.strokeRect(452, 32, 152, 76);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5e3a06';
  ctx.font = '600 13px "IBM Plex Sans", sans-serif';
  ctx.fillText('Readiness', 528, 56);
  ctx.fillStyle = '#0d0a07';
  ctx.font = '600 30px "IBM Plex Sans", sans-serif';
  ctx.fillText(`${scoreValue}/100`, 528, 94);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#c8baa2';
  ctx.fillRect(36, 128, 568, 2);

  ctx.fillStyle = '#1d6928';
  ctx.font = '600 17px "IBM Plex Sans", sans-serif';
  ctx.fillText('Confirmed', 36, 168);
  ctx.fillStyle = '#0d0a07';
  ctx.font = '22px "IBM Plex Sans", sans-serif';
  ctx.fillText('✓  WhatsApp order form', 36, 206);
  ctx.fillText('✓  Budget around Rs 60,000', 36, 242);

  ctx.fillStyle = '#993d0d';
  ctx.font = '600 17px "IBM Plex Sans", sans-serif';
  ctx.fillText('Still open', 36, 304);
  ctx.fillStyle = '#2f281f';
  ctx.font = '21px "IBM Plex Sans", sans-serif';
  ctx.fillText('Page count (4 vs 8)', 36, 344);
  ctx.fillText('Launch date (Diwali)', 36, 386);
  ctx.fillText('Design direction', 36, 428);

  if (tbcAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = tbcAlpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const stamp = (y) => {
      ctx.strokeStyle = '#993d0d';
      ctx.lineWidth = 2.5;
      ctx.fillStyle = '#f2d3be';
      ctx.fillRect(366, y - 22, 232, 32);
      ctx.strokeRect(366, y - 22, 232, 32);
      ctx.fillStyle = '#993d0d';
      ctx.font = '700 15px "IBM Plex Sans", sans-serif';
      ctx.fillText('To be confirmed', 482, y - 5);
    };
    stamp(344);
    stamp(386);
    stamp(428);
    ctx.restore();
  }
}

export function ScrollDeskStory({ onFocusComposer }) {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const progressFillRef = useRef(null);

  const [chapter, setChapter] = useState(0);
  const [lampOn, setLampOn] = useState(true);
  const [peeking, setPeeking] = useState(false);
  const [inspected, setInspected] = useState(null);
  const [staticFallback, setStaticFallback] = useState(false);

  const lampRef = useRef(true);
  const peekRef = useRef(false);
  lampRef.current = lampOn;
  peekRef.current = peeking;

  const jumpToProgress = (targetP) => {
    const sec = sectionRef.current;
    if (!sec) return;
    const total = Math.max(0, sec.offsetHeight - window.innerHeight);
    const top = sec.getBoundingClientRect().top + window.scrollY + targetP * total;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  };

  const skipWalkthrough = () => {
    const target = document.getElementById('proof');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    if (!inspected) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setInspected(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspected]);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setStaticFallback(true);
      return undefined;
    }

    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      setStaticFallback(true);
      return undefined;
    }

    const isMobile = window.matchMedia?.('(max-width: 760px)').matches;
    let dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x100b08, 1);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x100b08, 0.03);

    // Custom dark warm-studio environment map (rich brass glints without milky washout)
    const envRT = buildStudioEnvironment(renderer);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.38;

    const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 45);

    // Disciplined moody 3-light studio rig (no blown-out highlights, no geometric cone)
    const hemi = new THREE.HemisphereLight(0x6b7c94, 0x160d07, 0.22);
    scene.add(hemi);

    const rimLight = new THREE.DirectionalLight(0x9ab4d8, 0.28);
    rimLight.position.set(4.2, 3.8, -4.5);
    scene.add(rimLight);

    const lampSpot = new THREE.SpotLight(0xffd9b0, 24, 15, Math.PI / 2.7, 0.85, 1.55);
    lampSpot.position.set(-2.1, 3.5, -1.9);
    lampSpot.target.position.set(0.7, 0.0, 0.3);
    lampSpot.castShadow = true;
    lampSpot.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    lampSpot.shadow.radius = 4.5;
    lampSpot.shadow.bias = -0.00015;
    lampSpot.shadow.normalBias = 0.015;
    lampSpot.shadow.focus = 0.85;
    lampSpot.shadow.intensity = 0.62;
    scene.add(lampSpot, lampSpot.target);

    // Soft window light from the front right, so cards facing the reader are never lit from behind only.
    const fill = new THREE.DirectionalLight(0xfff1dc, 0.9);
    fill.position.set(3.4, 5.5, 5.2);
    scene.add(fill);

    const bulbLight = new THREE.PointLight(0xffc87a, 3.5, 5.5, 2);
    bulbLight.position.set(-0.43, 1.2, -1.38);
    scene.add(bulbLight);

    const walnutMaps = makeWalnutTextures(maxAniso);
    // The same walnut as the page's own desk, so the walkthrough reads as one surface.
    const walnutPhoto = new THREE.TextureLoader().load(walnutUrl);
    walnutPhoto.colorSpace = THREE.SRGBColorSpace;
    walnutPhoto.anisotropy = maxAniso;
    walnutMaps.map?.dispose();
    walnutMaps.map = walnutPhoto;
    const leatherBump = makeLeatherBumpTexture(maxAniso);
    const contactShadowTex = makeRoundedShadowTexture();
    const dustSpriteTex = makeDustSpriteTexture();
    const rulerTopTex = makeRulerTopTexture(maxAniso);

    const freezeStatic = (obj) => {
      obj.traverse((child) => {
        child.matrixAutoUpdate = false;
        child.updateMatrix();
      });
    };

    // Deep American Black Walnut Desk (paired grain color + roughness + bump + restrained clearcoat)
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.36, 8.6),
      new THREE.MeshPhysicalMaterial({
        map: walnutMaps.map,
        roughnessMap: walnutMaps.roughnessMap,
        bumpMap: walnutMaps.bumpMap,
        bumpScale: 0.008,
        roughness: 0.66,
        metalness: 0.03,
        clearcoat: 0.28,
        clearcoatRoughness: 0.34,
      }),
    );
    desk.position.y = -0.18;
    desk.receiveShadow = true;
    scene.add(desk);
    freezeStatic(desk);

    // Green baize pad with a leather edge; smaller than the desk so the walnut shows around it
    const blotter = new THREE.Mesh(
      new THREE.BoxGeometry(6.9, 0.025, 3.9),
      new THREE.MeshPhysicalMaterial({
        color: 0x2f4a3b,
        bumpMap: leatherBump,
        bumpScale: 0.004,
        roughness: 0.96,
        envMapIntensity: 0.25,
        sheen: 0.5,
        sheenRoughness: 0.85,
        sheenColor: new THREE.Color(0x6f9a7c),
      }),
    );
    blotter.position.set(0.45, 0.012, 0.2);
    blotter.receiveShadow = true;
    scene.add(blotter);
    freezeStatic(blotter);

    // Aged brushed brass metal
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xc59d52,
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.2,
      clearcoatRoughness: 0.24,
    });

    const blotterTrim = new THREE.Group();
    const trimN = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.008, 0.03), brassMat);
    trimN.position.set(0.45, 0.026, -1.7);
    const trimS = trimN.clone();
    trimS.position.z = 2.1;
    const trimW = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 3.8), brassMat);
    trimW.position.set(-2.95, 0.026, 0.2);
    const trimE = trimW.clone();
    trimE.position.x = 3.85;
    blotterTrim.add(trimN, trimS, trimW, trimE);
    blotterTrim.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    scene.add(blotterTrim);
    freezeStatic(blotterTrim);

    // Engraved drafting ruler with millimeter markings on top face
    const rulerTopMat = new THREE.MeshPhysicalMaterial({
      map: rulerTopTex,
      metalness: 0.88,
      roughness: 0.26,
      clearcoat: 0.18,
    });
    const ruler = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.032, 0.18),
      [brassMat, brassMat, rulerTopMat, brassMat, brassMat, brassMat],
    );
    ruler.position.set(0.15, 0.028, 2.2);
    ruler.castShadow = true;
    ruler.receiveShadow = true;
    // The page's chapter ruler sits in this spot, so the 3D one only shows on phones.
    if (isMobile) scene.add(ruler);
    freezeStatic(ruler);

    // Turned Brass Banker's Lamp (LatheGeometry stepped base + TubeGeometry swan-neck arm + cased emerald shade)
    const lampGroup = new THREE.Group();
    const baseProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.48, 0.0),
      new THREE.Vector2(0.48, 0.035),
      new THREE.Vector2(0.42, 0.065),
      new THREE.Vector2(0.32, 0.09),
      new THREE.Vector2(0.29, 0.13),
      new THREE.Vector2(0.14, 0.155),
      new THREE.Vector2(0.075, 0.19),
      new THREE.Vector2(0.0, 0.19),
    ];
    const base = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 32), brassMat);
    base.position.set(-3.15, 0.02, -1.65);
    base.castShadow = true;
    base.receiveShadow = true;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 2.0, 20), brassMat);
    stem.position.set(-3.15, 1.18, -1.65);
    stem.castShadow = true;

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.12, 20), brassMat);
    collar.position.set(-3.15, 2.18, -1.65);

    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.15, 2.20, -1.65),
      new THREE.Vector3(-2.98, 2.52, -1.56),
      new THREE.Vector3(-2.54, 2.56, -1.40),
      new THREE.Vector3(-2.25, 2.38, -1.30),
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 24, 0.034, 14, false), brassMat);
    arm.castShadow = true;

    const shadeMat = new THREE.MeshPhysicalMaterial({
      color: 0x114629,
      roughness: 0.14,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      emissive: new THREE.Color(0x0f3b21),
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
    });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.42, 32, 1, true), shadeMat);
    shade.position.set(-2.25, 2.24, -1.30);
    shade.castShadow = false; // Glass shade around bulb should not cast an opaque dark disc shadow

    const shadeCap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), brassMat);
    shadeCap.position.set(-2.25, 2.40, -1.30);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe8bc,
      emissive: 0xffc66e,
      emissiveIntensity: 1.85,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), bulbMat);
    bulb.position.set(-2.25, 2.13, -1.30);

    lampGroup.add(base, stem, collar, arm, shade, shadeCap, bulb);
    lampGroup.position.set(0.92, 0, -0.62);
    lampGroup.scale.setScalar(0.6);
    scene.add(lampGroup);
    freezeStatic(lampGroup);

    // Subtle soft rounded-rect contact shadow helper
    const contactGeo = new THREE.PlaneGeometry(1, 1);
    const makeContactShadow = (w, d, baseOpacity = 0.34) => {
      const mat = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(contactGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.set(w, d, 1);
      mesh.position.y = 0.026;
      scene.add(mesh);
      return { mesh, mat, baseOpacity };
    };

    // ---- Desk objects that belong to this story: the thread itself, tea, and a pen ----
    const lathe = (pts, mat, seg = 40) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat);
    const props = new THREE.Group();

    // Spool of brass thread, with a loose end that runs to the client's letter
    const beech = new THREE.MeshPhysicalMaterial({ color: 0xb98550, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35 });
    const windCanvas = document.createElement('canvas');
    windCanvas.width = 8;
    windCanvas.height = 256;
    const wctx = windCanvas.getContext('2d');
    for (let y = 0; y < 256; y += 8) {
      const g = wctx.createLinearGradient(0, y, 0, y + 8);
      g.addColorStop(0, '#6e4c17');
      g.addColorStop(0.45, '#f2d088');
      g.addColorStop(1, '#8a6322');
      wctx.fillStyle = g;
      wctx.fillRect(0, y, 8, 8);
    }
    const windTex = new THREE.CanvasTexture(windCanvas);
    windTex.colorSpace = THREE.SRGBColorSpace;
    windTex.anisotropy = maxAniso;
    const threadMat = new THREE.MeshPhysicalMaterial({ map: windTex, roughness: 0.38, metalness: 0.45, sheen: 0.4, sheenColor: new THREE.Color(0xffe2a0) });
    const spool = new THREE.Group();
    spool.add(
      lathe([[0, 0], [0.3, 0], [0.32, 0.025], [0.32, 0.075], [0.28, 0.1], [0.12, 0.14], [0.12, 0.62], [0.28, 0.66], [0.32, 0.685], [0.32, 0.735], [0.3, 0.76], [0.075, 0.76], [0.07, 0.7], [0, 0.7]], beech),
      lathe([[0.13, 0.12], [0.235, 0.135], [0.262, 0.2], [0.268, 0.38], [0.262, 0.56], [0.235, 0.625], [0.13, 0.64]], threadMat),
    );
    spool.scale.setScalar(0.78);
    spool.position.set(2.5, 0.02, -1.0);
    props.add(spool);
    const loose = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        [2.34, 0.26, -0.86], [2.3, 0.06, -0.62], [2.05, 0.034, -0.36], [2.18, 0.034, -0.02], [1.86, 0.034, 0.2], [1.62, 0.034, -0.06], [1.5, 0.05, -0.2],
      ].map((v) => new THREE.Vector3(...v))), 90, 0.0105, 7, false),
      new THREE.MeshPhysicalMaterial({ color: 0xe2b75e, roughness: 0.4, metalness: 0.4 }),
    );
    props.add(loose);

    // Cutting chai: fluted glass, tea and a lip of foam
    const teaMat = new THREE.MeshPhysicalMaterial({ color: 0xa8632c, roughness: 0.35, clearcoat: 0.6 });
    const foamMat = new THREE.MeshStandardMaterial({ color: 0xd9a672, roughness: 0.8 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xfff4e4, transparent: true, opacity: 0.26, roughness: 0.05, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 3.2 });
    const chai = new THREE.Group();
    const tea = lathe([[0, 0.05], [0.185, 0.05], [0.2, 0.2], [0.222, 0.44], [0, 0.44]], teaMat);
    const foam = lathe([[0, 0.452], [0.2, 0.452], [0.222, 0.44]], foamMat);
    const glass = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.205, 0.03], [0.222, 0.2], [0.25, 0.56], [0.242, 0.57]].map(([x, y]) => new THREE.Vector2(x, y)), 48), glassMat);
    const gp = glass.geometry.attributes.position;
    for (let i = 0; i < gp.count; i += 1) {
      const a = Math.atan2(gp.getZ(i), gp.getX(i));
      const flute = gp.getY(i) < 0.4 ? 1 + 0.035 * Math.cos(a * 12) : 1;
      gp.setX(i, gp.getX(i) * flute);
      gp.setZ(i, gp.getZ(i) * flute);
    }
    glass.geometry.computeVertexNormals();
    chai.add(tea, foam, glass);
    chai.scale.setScalar(1.05);
    chai.position.set(1.28, 0.02, -1.28);
    props.add(chai);

    // Fountain pen resting below the letter
    const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x5b1620, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.6 });
    const pen = new THREE.Group();
    pen.add(
      lathe([[0, -0.98], [0.04, -0.96], [0.062, -0.86], [0.068, -0.3], [0.068, 0]], lacquer, 28),
      lathe([[0.071, 0], [0.074, 0.01], [0.074, 0.05], [0.071, 0.06]], brassMat, 28),
      lathe([[0.066, 0.06], [0.06, 0.3], [0.046, 0.46]], lacquer, 28),
      lathe([[0.048, 0.46], [0.048, 0.49], [0.034, 0.5], [0.026, 0.6], [0, 0.76]], brassMat, 20),
    );
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.52, 0.014), brassMat);
    clip.position.set(0, -0.62, 0.075);
    pen.add(clip);
    pen.rotation.set(0, 0, Math.PI / 2 + 0.0);
    const penRig = new THREE.Group();
    penRig.add(pen);
    penRig.rotation.y = 0.16;
    penRig.position.set(0.35, 0.098, 1.62);
    props.add(penRig);

    props.traverse((o) => { if (o.isMesh) { o.castShadow = o.material !== glassMat; o.receiveShadow = true; } });
    scene.add(props);
    freezeStatic(props);

    // Deep-espresso pebble-leather Review Tray (x ∈ [1.50, 3.26], z ∈ [0.34, 1.50])
    const trayGroup = new THREE.Group();
    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: 0x2d1b12,
      bumpMap: leatherBump,
      bumpScale: 0.008,
      roughness: 0.74,
      sheen: 0.24,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(0x6e4b34),
    });
    const trayFloor = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.05, 1.16), leatherMat);
    const trayRimN = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.14, 0.08), leatherMat);
    trayRimN.position.set(0, 0.07, -0.54);
    const trayRimS = trayRimN.clone();
    trayRimS.position.z = 0.54;
    const trayRimE = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 1.16), leatherMat);
    trayRimE.position.set(0.84, 0.07, 0);
    const trayRimW = trayRimE.clone();
    trayRimW.position.x = -0.84;
    trayGroup.add(trayFloor, trayRimN, trayRimS, trayRimE, trayRimW);
    trayGroup.position.set(TRAY_X, 0.04, TRAY_Z);
    trayGroup.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(trayGroup);
    freezeStatic(trayGroup);

    for (const [x, z, w, d, o] of [[2.54, -0.97, 0.76, 0.76, 0.5], [1.31, -1.25, 0.76, 0.76, 0.5], [0.42, 1.66, 2.1, 0.32, 0.4]]) {
      const c = makeContactShadow(w, d, o);
      c.mesh.position.set(x, 0.0262, z);
      freezeStatic(c.mesh);
    }

    const trayShadow = makeContactShadow(1.92, 1.32, 0.36);
    trayShadow.mesh.position.set(TRAY_X, 0.026, TRAY_Z);
    freezeStatic(trayShadow.mesh);

    // Client Request Paper (warm archival cotton stock)
    const reqAssets = buildRequestTextureAndMetrics(maxAniso);
    const reqPaper = new THREE.Mesh(
      new THREE.BoxGeometry(PAPER_W, 0.024, PAPER_D),
      new THREE.MeshLambertMaterial({ map: reqAssets.texture, color: 0xe9e4dc }),
    );
    reqPaper.castShadow = true;
    reqPaper.receiveShadow = true;
    scene.add(reqPaper);
    const reqShadow = makeContactShadow(PAPER_W * 1.07, PAPER_D * 1.07, 0.34);

    // Subtle Gold Scan Beam
    const scanBeamMat = new THREE.MeshBasicMaterial({
      color: 0xd9a853,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const scanBeam = new THREE.Mesh(new THREE.PlaneGeometry(PAPER_W + 0.08, 0.16), scanBeamMat);
    scanBeam.rotation.x = -Math.PI / 2;
    scene.add(scanBeam);

    // Measured PII Redaction Strips seated flush on paper (lift & dissolve cleanly on peek)
    const makeStrip = (meta, label) => {
      const mat = new THREE.MeshStandardMaterial({
        map: makeStripTexture(label, maxAniso),
        roughness: 0.38,
        metalness: 0.12,
        transparent: true,
        opacity: 1,
      });
      const m = new THREE.Mesh(new THREE.BoxGeometry(meta?.width || 0.85, 0.028, 0.145), mat);
      m.castShadow = true;
      m.position.set(meta?.x || 0, 0.026, meta?.z || 0.3);
      reqPaper.add(m);
      return { mesh: m, mat, baseX: meta?.x || 0 };
    };
    const stripEmail = makeStrip(reqAssets.emailStrip, 'EMAIL_1');
    const stripPhone = makeStrip(reqAssets.phoneStrip, 'PHONE_1');

    // Index Cards (muted archival stocks, clickable via Raycaster)
    const clickableMeshes = [];
    const makeCard = (cardId, cfg) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1.34, 0.024, 0.76),
        new THREE.MeshLambertMaterial({ map: makeIndexCardTexture(cfg, maxAniso), color: 0xe2ddd6 }),
      );
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.cardId = cardId;
      clickableMeshes.push(m);
      scene.add(m);
      return m;
    };

    const cardForm = makeCard('form', { tag: 'Confirmed', quote: 'WhatsApp order form', sub: 'Locked into Deliverables', accent: '#1d6928', bg: '#e6f0e3' });
    const cardBudget = makeCard('budget', { tag: 'Confirmed', quote: 'Budget: Rs 60,000', sub: 'Preserved during masking', accent: '#1d6928', bg: '#e6f0e3' });
    const cardSeo = makeCard('seo', { tag: 'No quote found', quote: 'SEO optimization', sub: 'Set aside in review tray', accent: '#6c2d96', bg: '#eee5f4' });
    const cardConfA = makeCard('conflictA', { tag: 'Conflict', quote: '4-page site', sub: 'Clashes with 8 pages', accent: '#9e261b', bg: '#f2e0dc' });
    const cardConfB = makeCard('conflictB', { tag: 'Conflict', quote: '8 pages total', sub: 'Clashes with 4 pages', accent: '#9e261b', bg: '#f2e0dc' });

    const shForm = makeContactShadow(1.44, 0.84, 0.22);
    const shBudget = makeContactShadow(1.44, 0.84, 0.22);
    const shConfA = makeContactShadow(1.44, 0.84, 0.22);
    const shConfB = makeContactShadow(1.44, 0.84, 0.22);

    const syncFloatingShadow = (sh, card, scaleMul) => {
      sh.mesh.visible = card.visible;
      if (!card.visible) return;
      const heightFactor = Math.max(0.22, 1 - Math.max(0, card.position.y - 0.08) * 0.5);
      sh.mesh.position.set(card.position.x + 0.07, 0.027, card.position.z + 0.07);
      sh.mesh.scale.set(1.44 * (1 + card.position.y * 0.22) * scaleMul, 0.84 * (1 + card.position.y * 0.22) * scaleMul, 1);
      sh.mat.opacity = sh.baseOpacity * heightFactor * scaleMul;
    };

    // Brass NOT FOUND Stamp
    const stampGroup = new THREE.Group();
    const stampHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.5, 24), brassMat);
    stampHandle.position.y = 0.33;
    const stampBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.14, 0.34),
      new THREE.MeshPhysicalMaterial({ color: 0x301e12, roughness: 0.48, clearcoat: 0.32, clearcoatRoughness: 0.34 }),
    );
    stampBase.position.y = 0.07;
    stampGroup.add(stampBase, stampHandle);
    stampGroup.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(stampGroup);

    // Crimson Conflict Pin (Chapter 4)
    const pinGroup = new THREE.Group();
    const pinHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 24, 24),
      new THREE.MeshPhysicalMaterial({ color: 0xb0261c, roughness: 0.2, metalness: 0.05, clearcoat: 0.9, clearcoatRoughness: 0.1 }),
    );
    pinHead.position.y = 0.42;
    const pinNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.008, 0.42, 12), brassMat);
    pinNeedle.position.y = 0.21;
    pinGroup.add(pinHead, pinNeedle);
    pinGroup.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(pinGroup);

    // Pre-allocated filament line buffers (zero per-frame allocations)
    const makeFilament = (color) => {
      const geo = new THREE.BufferGeometry();
      const arr = new Float32Array(6);
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0 });
      const line = new THREE.Line(geo, mat);
      scene.add(line);
      return { line, arr, mat };
    };
    const filForm = makeFilament(0xdcb05c);
    const filBudget = makeFilament(0xdcb05c);
    const filConfA = makeFilament(0xc83028);
    const filConfB = makeFilament(0xc83028);

    // Final Brief Folio — enters from BACK-LEFT above the desk (never touches trayGroup!)
    const briefCanvas = document.createElement('canvas');
    briefCanvas.width = 1280;
    briefCanvas.height = 960;
    let lastBriefKey = '';
    drawBriefTexture(briefCanvas, 14, 0);
    const briefTex = new THREE.CanvasTexture(briefCanvas);
    briefTex.colorSpace = THREE.SRGBColorSpace;
    briefTex.anisotropy = maxAniso;
    const briefFolio = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.04, 1.82),
      new THREE.MeshLambertMaterial({ map: briefTex, color: 0xe9e4dc }),
    );
    briefFolio.castShadow = true;
    briefFolio.receiveShadow = true;
    scene.add(briefFolio);
    const briefShadow = makeContactShadow(2.42 * 1.07, 1.82 * 1.07, 0.34);

    // Soft circular bokeh dust motes (NEVER blocky squares)
    const dustCount = isMobile ? 32 : 56;
    const dustPositions = new Float32Array(dustCount * 3);
    const dustRand = makeRng(5501);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (dustRand() - 0.5) * 6.0;
      dustPositions[i * 3 + 1] = 0.3 + dustRand() * 2.1;
      dustPositions[i * 3 + 2] = (dustRand() - 0.5) * 4.2;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      map: dustSpriteTex,
      color: 0xffd7a3,
      size: 0.042,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    // Pre-allocated camera damping vectors (zero GC allocations per frame)
    const camCurPos = new THREE.Vector3(0.25, 5.1, 7.4);
    const camCurLook = new THREE.Vector3(0.05, 0.42, 0.05);
    const camTargetPos = new THREE.Vector3();
    const camTargetLook = new THREE.Vector3();
    let camInitialized = false;

    let sectionTopDoc = 0;
    let sectionTotalScroll = 1;
    let canvasRect = { left: 0, top: 0, width: 1, height: 1 };
    let aspect = 16 / 9;

    const syncMetrics = () => {
      const host = canvas.parentElement;
      const w = Math.max(240, host?.clientWidth || 320);
      const h = Math.max(240, host?.clientHeight || 480);
      aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      canvasRect = canvas.getBoundingClientRect();
      sectionTopDoc = section.getBoundingClientRect().top + window.scrollY;
      sectionTotalScroll = Math.max(1, section.offsetHeight - window.innerHeight);
    };
    syncMetrics();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(syncMetrics) : null;
    ro?.observe(document.body);
    if (canvas.parentElement) ro?.observe(canvas.parentElement);
    window.addEventListener('resize', syncMetrics);

    renderer.compileAsync?.(scene, camera)?.catch(() => {});

    const view = { px: 0, py: 0, yaw: 0, pitch: 0 };
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let movedDist = 0;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const onPointerDown = (e) => {
      if (e.pointerType !== 'mouse') return;
      canvasRect = canvas.getBoundingClientRect();
      dragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      movedDist = 0;
    };
    const onPointerMove = (e) => {
      view.px = ((e.clientX - canvasRect.left) / Math.max(1, canvasRect.width) - 0.5) * 0.28;
      view.py = ((e.clientY - canvasRect.top) / Math.max(1, canvasRect.height) - 0.5) * 0.18;
      if (dragging && e.pointerType === 'mouse') {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        movedDist = Math.hypot(dx, dy);
        view.yaw = Math.max(deg(-15), Math.min(deg(15), dx * 0.0032));
        view.pitch = Math.max(deg(-7), Math.min(deg(7), dy * 0.0022));
      }
    };
    const onPointerUp = (e) => {
      const wasClick = movedDist < 6;
      dragging = false;
      if (wasClick) {
        ndc.x = ((e.clientX - canvasRect.left) / Math.max(1, canvasRect.width)) * 2 - 1;
        ndc.y = -((e.clientY - canvasRect.top) / Math.max(1, canvasRect.height)) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        const firstVisible = hits.find((h) => h.object.visible && h.object.scale.x > 0.2);
        if (firstVisible) {
          const found = INSPECT_CARDS.find((c) => c.id === firstVisible.object.userData.cardId);
          if (found) setInspected(found);
        }
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);

    let peekAmt = 0;
    let lampAmt = 1;
    let shownChapter = 0;

    const setFil = (fil, ax, ay, az, bx, by, bz, opacity) => {
      fil.arr[0] = ax; fil.arr[1] = ay; fil.arr[2] = az;
      fil.arr[3] = bx; fil.arr[4] = by; fil.arr[5] = bz;
      fil.line.geometry.attributes.position.needsUpdate = true;
      fil.mat.opacity = opacity;
      fil.line.visible = opacity > 0.02;
    };

    const applyTimeline = (p, t, dt) => {
      const narrow = aspect < 0.95; // phones: cards sit closer in and a little smaller
      // Smooth tungsten warm-up / cool-down with dramatic Lamp off darkness
      lampSpot.intensity = lerp(0, 74, lampAmt);
      fill.intensity = lerp(0.07, 1.25, lampAmt);
      bulbLight.intensity = lerp(0, 5.0, lampAmt);
      hemi.intensity = lerp(0.05, 0.75, lampAmt);
      rimLight.intensity = lerp(0.06, 0.55, lampAmt);
      bulbMat.emissiveIntensity = lerp(0.0, 1.9, lampAmt);
      shadeMat.emissiveIntensity = lerp(0.0, 0.32, lampAmt);
      dustMat.opacity = 0.16 * lampAmt;
      scene.environmentIntensity = lerp(0.03, 0.34, lampAmt);

      // Ch 1: request paper glides in; exits cleanly DOWN-LEFT (0.72..0.81)
      const reqIn = smooth(0.0, 0.12, p);
      const reqOut = smooth(0.72, 0.81, p);
      reqPaper.visible = reqOut < 0.99;
      reqPaper.position.set(
        lerp(-3.0, 0.05, reqIn) - reqOut * 3.6,
        0.032,
        lerp(1.0, 0.25, reqIn) + reqOut * 1.1,
      );
      reqPaper.rotation.set(0, lerp(0.22, 0.03, reqIn), 0);
      reqPaper.scale.setScalar(1 - reqOut * 0.16);
      reqShadow.mesh.visible = reqPaper.visible;
      reqShadow.mesh.position.set(reqPaper.position.x + 0.05, 0.025, reqPaper.position.z + 0.05);
      reqShadow.mesh.rotation.z = -reqPaper.rotation.y;
      reqShadow.mat.opacity = reqShadow.baseOpacity * (1 - reqOut);

      // Ch 2: gold scan beam + exact redaction strips
      const scanT = smooth(0.18, 0.28, p);
      scanBeam.visible = p > 0.17 && p < 0.34;
      scanBeamMat.opacity = Math.sin(scanT * Math.PI) * 0.32;
      scanBeam.position.set(reqPaper.position.x, 0.075, reqPaper.position.z + lerp(-0.85, 0.85, scanT));

      const maskOn = smooth(0.19, 0.25, p);
      const showStrips = maskOn > 0.02 && reqPaper.visible && peekAmt < 0.96;
      const stripOpacity = Math.max(0, 1 - peekAmt);
      const stripLiftY = 0.026 + peekAmt * 0.22;
      stripEmail.mesh.visible = showStrips;
      stripPhone.mesh.visible = showStrips;
      stripEmail.mesh.scale.set(Math.max(0.01, maskOn), 1, 1);
      stripPhone.mesh.scale.set(Math.max(0.01, maskOn), 1, 1);
      stripEmail.mesh.position.set(stripEmail.baseX, stripLiftY, stripEmail.mesh.position.z);
      stripPhone.mesh.position.set(stripPhone.baseX, stripLiftY, stripPhone.mesh.position.z);
      stripEmail.mat.opacity = stripOpacity;
      stripPhone.mat.opacity = stripOpacity;

      // Ch 3: verified cards lift & cleanly retire before Ch 4
      const ch3In = smooth(0.36, 0.45, p);
      const ch3Out = smooth(0.55, 0.60, p);
      const ch3Scale = ch3In * (1 - ch3Out) * (narrow ? 0.86 : 1);

      cardForm.visible = ch3Scale > 0.01;
      cardForm.scale.setScalar(Math.max(0.001, ch3Scale));
      cardForm.position.set(narrow ? 0.86 : 1.45, lerp(0.15, 0.92 + Math.sin(t * 1.9) * 0.024, ch3In), -0.82);
      cardForm.rotation.set(0.24 * ch3In, -0.14, 0);
      syncFloatingShadow(shForm, cardForm, ch3Scale);

      cardBudget.visible = ch3Scale > 0.01;
      cardBudget.scale.setScalar(Math.max(0.001, ch3Scale));
      cardBudget.position.set(narrow ? 1.0 : 1.75, lerp(0.15, 0.50 + Math.sin(t * 2.1 + 1) * 0.018, ch3In), -0.02);
      cardBudget.rotation.set(0.18 * ch3In, -0.08, 0);
      syncFloatingShadow(shBudget, cardBudget, ch3Scale);

      const filAlpha = ch3Scale * 0.85;
      setFil(filForm, reqPaper.position.x - 0.5, 0.055, reqPaper.position.z - 0.2, cardForm.position.x - 0.3, cardForm.position.y, cardForm.position.z, filAlpha);
      setFil(filBudget, reqPaper.position.x + 0.45, 0.055, reqPaper.position.z + 0.04, cardBudget.position.x - 0.3, cardBudget.position.y, cardBudget.position.z, filAlpha);

      // cardSeo arcs cleanly OVER the leather tray's north rim
      const seoIn = smooth(0.38, 0.47, p);
      cardSeo.visible = p > 0.37;
      cardSeo.position.set(
        lerp(1.15, TRAY_X, seoIn),
        lerp(0.68, 0.088, seoIn) + Math.sin(seoIn * Math.PI) * 0.48,
        lerp(-0.4, TRAY_Z, seoIn),
      );
      cardSeo.rotation.set(Math.sin(seoIn * Math.PI) * 0.14, lerp(-0.18, 0, seoIn), 0);

      // Stamp presses firmly onto cardSeo (0.40..0.44) and lifts cleanly out before Ch 03 center (0.49)
      const stampLife = p > 0.40 && p < 0.48;
      stampGroup.visible = stampLife;
      if (stampLife) {
        const down = smooth(0.40, 0.44, p);
        const up = smooth(0.44, 0.48, p);
        const pressY = lerp(2.5, 0.108, down) + up * 2.55;
        stampGroup.position.set(TRAY_X, pressY, TRAY_Z);
      }

      // Ch 4: conflict cards + crimson pin + taut cords
      const ch4In = smooth(0.59, 0.67, p);
      const ch4Out = smooth(0.75, 0.80, p);
      const ch4Scale = ch4In * (1 - ch4Out) * (narrow ? 0.72 : 1);

      cardConfA.visible = ch4Scale > 0.01;
      cardConfB.visible = ch4Scale > 0.01;
      cardConfA.scale.setScalar(Math.max(0.001, ch4Scale));
      cardConfB.scale.setScalar(Math.max(0.001, ch4Scale));
      cardConfA.position.set(narrow ? -0.42 : -0.75, lerp(0.18, 0.88 + Math.sin(t * 1.7) * 0.016, ch4In), -0.58);
      cardConfB.position.set(narrow ? 1.0 : 1.35, lerp(0.18, 0.88 + Math.sin(t * 1.7 + 1.4) * 0.016, ch4In), -0.58);
      cardConfA.rotation.set(0.24 * ch4In, 0.16 * ch4In, 0);
      cardConfB.rotation.set(0.24 * ch4In, -0.16 * ch4In, 0);
      syncFloatingShadow(shConfA, cardConfA, ch4Scale);
      syncFloatingShadow(shConfB, cardConfB, ch4Scale);

      pinGroup.visible = ch4Scale > 0.01;
      pinGroup.position.set(0.30, lerp(1.5, 0.04, smooth(0.61, 0.67, p)) + ch4Out * 1.4, -0.58);

      const cordAlpha = smooth(0.65, 0.70, p) * (1 - ch4Out) * 0.9;
      setFil(filConfA, 0.30, 0.42, -0.58, cardConfA.position.x + (narrow ? 0.4 : 0.55), cardConfA.position.y, cardConfA.position.z, cordAlpha);
      setFil(filConfB, 0.30, 0.42, -0.58, cardConfB.position.x - (narrow ? 0.4 : 0.55), cardConfB.position.y, cardConfB.position.z, cordAlpha);

      // Ch 5: briefFolio enters from BACK-LEFT above the desk (never crosses trayGroup x >= 1.50)
      const briefIn = smooth(0.79, 0.90, p);
      briefFolio.visible = p > 0.78;
      briefFolio.position.set(
        lerp(-2.3, 0.08, briefIn),
        lerp(0.88, 0.052, briefIn) + Math.sin(briefIn * Math.PI) * 0.18,
        lerp(-1.55, 0.12, briefIn),
      );
      briefFolio.rotation.set(
        lerp(-0.18, 0, briefIn),
        lerp(0.16, 0, briefIn),
        lerp(0.05, 0, briefIn),
      );
      briefShadow.mesh.visible = briefFolio.visible;
      if (briefFolio.visible) {
        const bfH = Math.max(0.28, 1 - Math.max(0, briefFolio.position.y - 0.05) * 0.55);
        briefShadow.mesh.position.set(briefFolio.position.x + 0.06, 0.025, briefFolio.position.z + 0.06);
        briefShadow.mesh.scale.set(2.42 * (1.07 + briefFolio.position.y * 0.18), 1.82 * (1.07 + briefFolio.position.y * 0.18), 1);
        briefShadow.mesh.rotation.z = -briefFolio.rotation.y;
        briefShadow.mat.opacity = briefShadow.baseOpacity * bfH;
      }

      const tbcStep = smooth(0.84, 0.91, p);
      const scoreVal = briefIn < 0.35 ? 14 : tbcStep < 0.4 ? 28 : 46;
      const briefKey = `${scoreVal}-${tbcStep.toFixed(1)}`;
      if (briefKey !== lastBriefKey) {
        lastBriefKey = briefKey;
        drawBriefTexture(briefCanvas, scoreVal, tbcStep);
        briefTex.needsUpdate = true;
      }

      dust.position.y = Math.sin(t * 0.35) * 0.06;

      // Silky damped camera dolly (zero GC allocations)
      const ck = sampleCamKeys(p);
      const isPortrait = aspect < 0.95;
      const distScale = isPortrait ? Math.min(1.85, 1.18 / Math.max(0.52, aspect)) : 1.0;
      const desktopShiftX = -0.84 * smooth(1.15, 1.6, aspect);

      if (!dragging) {
        view.yaw = THREE.MathUtils.damp(view.yaw, 0, 5.5, dt);
        view.pitch = THREE.MathUtils.damp(view.pitch, 0, 5.5, dt);
      }

      // Phones look down more steeply, stay centred on the letter and leave the top third for the caption.
      const tx = isPortrait ? 0.12 + ck.look[0] * 0.3 : ck.look[0] + desktopShiftX;
      const ty = ck.look[1] + (isPortrait ? 0.78 : 0);
      const tz = ck.look[2];

      camTargetPos.set(
        (isPortrait ? 0.12 + ck.look[0] * 0.3 : ck.pos[0] + desktopShiftX) + view.px * 1.1 + Math.sin(view.yaw) * 1.6,
        ck.pos[1] * (isPortrait ? 1.72 : 1.08) - view.py * 0.55 + Math.sin(view.pitch) * 0.9,
        tz + (ck.pos[2] - tz) * distScale * (isPortrait ? 0.62 : 0.66),
      );
      camTargetLook.set(tx, ty, tz);

      if (!camInitialized) {
        camCurPos.copy(camTargetPos);
        camCurLook.copy(camTargetLook);
        camInitialized = true;
      } else {
        camCurPos.x = THREE.MathUtils.damp(camCurPos.x, camTargetPos.x, 8.0, dt);
        camCurPos.y = THREE.MathUtils.damp(camCurPos.y, camTargetPos.y, 8.0, dt);
        camCurPos.z = THREE.MathUtils.damp(camCurPos.z, camTargetPos.z, 8.0, dt);
        camCurLook.x = THREE.MathUtils.damp(camCurLook.x, camTargetLook.x, 9.0, dt);
        camCurLook.y = THREE.MathUtils.damp(camCurLook.y, camTargetLook.y, 9.0, dt);
        camCurLook.z = THREE.MathUtils.damp(camCurLook.z, camTargetLook.z, 9.0, dt);
      }

      camera.position.copy(camCurPos);
      camera.lookAt(camCurLook);
    };

    const timer = new THREE.Timer();
    timer.connect(document);

    let currentP = 0;
    let inView = false;
    let rafId = 0;
    let shownBar = -1;
    const watch = { n: 0, sum: 0, done: false };

    const tick = () => {
      if (!inView || document.hidden) {
        rafId = 0;
        return;
      }
      timer.update();
      const dt = Math.min(0.05, Math.max(0.001, timer.getDelta()));
      const elapsed = timer.getElapsed();
      const t0 = performance.now();
      rafId = requestAnimationFrame(tick);

      const targetP = clamp01((window.scrollY - sectionTopDoc) / sectionTotalScroll);
      currentP = THREE.MathUtils.damp(currentP, targetP, 7.5, dt);
      peekAmt = THREE.MathUtils.damp(peekAmt, peekRef.current ? 1 : 0, 12.0, dt);
      lampAmt = THREE.MathUtils.damp(lampAmt, lampRef.current ? 1 : 0, 6.5, dt);

      if (progressFillRef.current && Math.abs(currentP - shownBar) > 0.0005) {
        shownBar = currentP;
        progressFillRef.current.style.transform = `translateX(${(currentP * 100).toFixed(2)}%)`;
      }

      const activeIdx = CHAPTERS.findIndex((c) => currentP >= c.from && currentP < c.to);
      const safeIdx = activeIdx >= 0 ? activeIdx : 4;
      if (safeIdx !== shownChapter) {
        shownChapter = safeIdx;
        setChapter(safeIdx);
      }

      applyTimeline(currentP, elapsed, dt);
      renderer.render(scene, camera);

      if (!watch.done) {
        watch.n += 1;
        if (watch.n > 15) watch.sum += performance.now() - t0;
        if (watch.n === 100) {
          watch.done = true;
          if (watch.sum / 85 > 22 && dpr > 1) {
            dpr = 1;
            renderer.setPixelRatio(1);
          }
        }
      }
    };

    const startLoop = () => {
      if (!rafId && inView && !document.hidden) {
        timer.update();
        rafId = requestAnimationFrame(tick);
      }
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      if (inView) startLoop();
      else if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    }, { rootMargin: '120px 0px' });
    io.observe(section);

    const onVis = () => { if (!document.hidden) startLoop(); };
    document.addEventListener('visibilitychange', onVis);

    applyTimeline(0, 0, 0.016);
    renderer.render(scene, camera);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      io.disconnect();
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', syncMetrics);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      timer.dispose?.();
      envRT.dispose();
      const disposedTextures = new Set();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            Object.values(m).forEach((val) => {
              if (val?.isTexture && !disposedTextures.has(val)) {
                disposedTextures.add(val);
                val.dispose();
              }
            });
            m.dispose();
          });
        }
      });
      renderer.dispose();
    };
  }, []);

  const current = CHAPTERS[chapter] || CHAPTERS[0];
  const canPeek = chapter >= 1 && chapter <= 3;

  if (staticFallback) {
    return (
      <section id="desk-story" aria-labelledby="desk-static-h" className="py-20 text-[#f3eadb]" style={{ backgroundColor: '#100b08' }}>
        <div className="mx-auto max-w-6xl px-3 sm:px-6">
          <h2 id="desk-static-h" className="font-display mt-1 text-3xl font-normal text-[#fdfaf4] sm:text-4xl">
            Five steps from messy message to verified brief.
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CHAPTERS.map((c, idx) => (
              <li key={c.num} className="rounded-2xl border p-5" style={{ borderColor: '#3d3126', backgroundColor: '#1e1711' }}>
                <span className="text-sm" style={{ color: '#e5b869' }}>{`${idx + 1}. ${c.label}`}</span>
                <h3 className="font-display mt-2 text-xl font-normal text-[#fdfaf4]">{c.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#c2b6a2]">{c.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      id="desk-story"
      aria-label="How BriefCraft turns a request into a verified brief"
      className="desk-story-height relative overflow-x-clip"
      style={{ backgroundColor: '#100b08' }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px" style={{ backgroundColor: '#c8a15a', opacity: 0.45 }} />

      <div className="sticky top-0 h-[100dvh] overflow-hidden" style={{ backgroundColor: '#100b08' }}>
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 block size-full"
          style={{ width: '100%', height: '100%', touchAction: 'pan-y', cursor: 'grab' }}
        />

        <div aria-hidden="true" className="story-shade" />

        <div className="story-ui on-walnut">
          <div className="story-caption">
            <h2 className="font-display">{current.title}</h2>
            <p>{current.body}</p>
            {current.cta ? (
              <button type="button" onClick={() => onFocusComposer?.()} className="brass-btn btn-tactile">{current.cta}</button>
            ) : (
              <button type="button" onClick={skipWalkthrough} className="wood-link -ml-2">Skip the walkthrough</button>
            )}
          </div>

          <div className="story-controls">
            <div className="story-tools">
              <button
                type="button"
                className="story-tool"
                onClick={() => {
                  const idx = inspected ? (INSPECT_CARDS.findIndex((c) => c.id === inspected.id) + 1) % INSPECT_CARDS.length : 0;
                  setInspected(INSPECT_CARDS[idx]);
                }}
              >
                <Search className="size-4" aria-hidden="true" />
                {inspected ? 'Next card' : 'Inspect a card'}
              </button>
              {canPeek && (
                <button
                  type="button"
                  className="story-tool"
                  aria-label="Hold to look under the masking strips"
                  onPointerDown={() => setPeeking(true)}
                  onPointerUp={() => setPeeking(false)}
                  onPointerLeave={() => setPeeking(false)}
                  onPointerCancel={() => setPeeking(false)}
                  onContextMenu={(e) => e.preventDefault()}
                  onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') setPeeking(true); }}
                  onKeyUp={() => setPeeking(false)}
                  onBlur={() => setPeeking(false)}
                >
                  <Eye className="size-4" aria-hidden="true" />
                  Hold to peek
                </button>
              )}
              <button type="button" className="story-tool" aria-pressed={lampOn} onClick={() => setLampOn((v) => !v)}>
                <LampDesk className="size-4" aria-hidden="true" />
                {lampOn ? 'Lamp on' : 'Lamp off'}
              </button>
            </div>

            {/* The drafting ruler from the scene doubles as the chapter control. */}
            <nav aria-label="Walkthrough chapters" className="ruler">
              {CHAPTERS.map((c, idx) => (
                <button
                  key={c.num}
                  type="button"
                  aria-current={idx === chapter ? 'step' : undefined}
                  onClick={() => jumpToProgress(c.at)}
                  style={{ flexGrow: Math.round((Math.min(1, c.to) - c.from) * 100) }}
                >
                  {c.label}
                </button>
              ))}
              <span aria-hidden="true" className="ruler-track"><span ref={progressFillRef} className="ruler-cursor" /></span>
            </nav>
          </div>
        </div>

        {/* 3D Card Provenance Inspector Popover */}
        {inspected && (
          <div
            role="dialog"
            aria-label="Card quote provenance"
            className="absolute right-3 top-[92px] z-40 w-[min(320px,calc(100%-24px))] border border-[#c8a15a] bg-[#1f1812] p-4 text-[#f3eadb] shadow-2xl sm:right-8 sm:top-[104px]"
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className="px-2 py-0.5 text-[13px] font-semibold"
                style={{
                  backgroundColor: inspected.kind === 'confirmed' ? '#1f3a24' : inspected.kind === 'conflict' ? '#45201b' : '#3b2547',
                  color: inspected.kind === 'confirmed' ? '#8fd39a' : inspected.kind === 'conflict' ? '#ef8a7c' : '#d9a9f3',
                }}
              >
                {inspected.badge}
              </span>
              <button
                type="button"
                aria-label="Close card inspector"
                onClick={() => setInspected(null)}
                className="btn-tactile inline-flex size-11 items-center justify-center rounded-lg border border-[#3d3126] text-[#d7cbb7]"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="font-display mt-2.5 text-xl text-[#fdfaf4]">&ldquo;{inspected.quote}&rdquo;</p>
            <p className="mt-1.5 text-sm leading-relaxed text-[#d0c4b0]">{inspected.note}</p>
          </div>
        )}
      </div>
    </section>
  );
}
