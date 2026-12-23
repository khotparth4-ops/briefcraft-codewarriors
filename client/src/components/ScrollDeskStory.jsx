import { useEffect, useRef, useState } from 'react';
import { Eye, LampDesk, Search, X, ArrowUp, SkipForward } from 'lucide-react';
import * as THREE from 'three';

const CHAPTERS = [
  {
    from: 0.0,
    to: 0.18,
    at: 0.10,
    num: '01',
    label: 'Request',
    title: 'The request, as it arrived.',
    body: 'A client message lands on the desk verbatim. Stated requirements, vague wording, and conflicts are marked in place so every downstream decision traces back here.',
  },
  {
    from: 0.18,
    to: 0.36,
    at: 0.28,
    num: '02',
    label: 'Mask',
    title: 'Contact details are masked first.',
    body: 'A gold scan sweeps the page. Charcoal strips stamped EMAIL_1 and PHONE_1 cover private contact info before any text reaches the AI, leaving budgets intact.',
  },
  {
    from: 0.36,
    to: 0.58,
    at: 0.49,
    num: '03',
    label: 'Verify',
    title: 'No quote, no confirmation.',
    body: 'Quoted items lift off as verified index cards linked by gold filaments. An unquoted claim drops into the leather tray and gets stamped NOT FOUND.',
  },
  {
    from: 0.58,
    to: 0.78,
    at: 0.68,
    num: '04',
    label: 'Check',
    title: 'Contradictions stay open.',
    body: '“4-page site” and “8 pages total” cannot both hold. A crimson pin drops between them with taut cords so BriefReady holds both open for the client.',
  },
  {
    from: 0.78,
    to: 1.01,
    at: 0.94,
    num: '05',
    label: 'Brief',
    title: 'A brief you can actually send.',
    body: 'The final folio carries confirmed facts only. Open items stay marked TO BE CONFIRMED, and the readiness score updates honestly from 14 to 46.',
    cta: 'Try it on your request',
  },
];

const INSPECT_CARDS = [
  {
    id: 'form',
    badge: 'EXACT MATCH · CHAR 110–129',
    kind: 'confirmed',
    quote: 'WhatsApp order form',
    note: 'Found verbatim in the client message. Locked into the Deliverables Checklist and Final Brief.',
  },
  {
    id: 'budget',
    badge: 'EXACT MATCH · CHAR 185–208',
    kind: 'confirmed',
    quote: 'Budget around Rs 60,000',
    note: 'Preserved untouched during PII masking and verified verbatim on the original request.',
  },
  {
    id: 'seo',
    badge: 'NOT FOUND · DOWNGRADED',
    kind: 'needs_review',
    quote: 'SEO optimization',
    note: 'No exact quote exists in the client message. Stamped NOT FOUND in the review tray and excluded from the brief.',
  },
  {
    id: 'conflictA',
    badge: 'CONFLICT SIDE A · CHAR 96–107',
    kind: 'conflict',
    quote: '4-page site',
    note: 'Clashes directly with “8 pages total”. Held open so you confirm the real count with the client.',
  },
  {
    id: 'conflictB',
    badge: 'CONFLICT SIDE B · CHAR 152–165',
    kind: 'conflict',
    quote: '8 pages total',
    note: 'Clashes directly with “4-page site”. BriefReady never guesses or averages conflicting requirements.',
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
      ctx.font = '600 13px monospace';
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
  c.width = REQ_TEX_W;
  c.height = REQ_TEX_H;
  const ctx = c.getContext('2d');
  if (!ctx) return { texture: null, emailStrip: null, phoneStrip: null };

  ctx.fillStyle = '#efe7d6';
  ctx.fillRect(0, 0, REQ_TEX_W, REQ_TEX_H);
  addPaperGrain(ctx, REQ_TEX_W, REQ_TEX_H, 1021);
  ctx.strokeStyle = '#c8baa2';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, REQ_TEX_W - 20, REQ_TEX_H - 20);

  ctx.fillStyle = '#7e5210';
  ctx.font = '600 18px monospace';
  ctx.fillText('CRUMB & CO  ·  CLIENT REQUEST (VERBATIM)', 42, 58);
  ctx.fillStyle = '#c8baa2';
  ctx.fillRect(42, 74, REQ_TEX_W - 84, 2);

  const drawMeasuredLine = (segments, startX, baselineY) => {
    ctx.font = '25px Georgia, serif';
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
      ctx.fillStyle = '#1b1712';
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

  ctx.font = '22px monospace';
  const emailLabel = 'Email:';
  const emailVal = 'ananya@crumbco.in';
  const phoneLabel = 'Phone:';
  const phoneVal = '+91 98220 44556';
  const valStartPx = 154;

  ctx.fillStyle = '#4a4136';
  ctx.fillText(emailLabel, 44, 360);
  ctx.fillText(emailVal, valStartPx, 360);
  ctx.fillText(phoneLabel, 44, 418);
  ctx.fillText(phoneVal, valStartPx, 418);

  const emailWidthPx = ctx.measureText(emailVal).width;
  const phoneWidthPx = ctx.measureText(phoneVal).width;

  ctx.fillStyle = '#9e261b';
  ctx.font = '20px sans-serif';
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
  c.width = 360;
  c.height = 68;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#191410';
  ctx.fillRect(0, 0, 360, 68);
  ctx.strokeStyle = '#c59d52';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 352, 60);
  ctx.fillStyle = '#e6be70';
  ctx.font = '600 26px monospace';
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
  c.width = 440;
  c.height = 248;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 440, 248);
  addPaperGrain(ctx, 440, 248, 303);
  ctx.strokeStyle = '#c8baa2';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 432, 240);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 440, 14);
  ctx.font = '600 18px monospace';
  ctx.fillText(tag, 26, 56);
  ctx.fillStyle = '#191511';
  ctx.font = '32px Georgia, serif';
  ctx.fillText(quote, 26, 126);
  ctx.fillStyle = '#4a4136';
  ctx.font = '20px sans-serif';
  ctx.fillText(sub, 26, 190);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function drawBriefTexture(canvas, scoreValue, tbcAlpha) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#f2ebdc';
  ctx.fillRect(0, 0, 640, 480);
  addPaperGrain(ctx, 640, 480, 909);
  ctx.strokeStyle = '#b9934c';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 624, 464);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#7e5210';
  ctx.font = '600 17px monospace';
  ctx.fillText('FINAL BRIEF · ZERO ASSUMPTIONS', 36, 56);
  ctx.fillStyle = '#191511';
  ctx.font = '32px Georgia, serif';
  ctx.fillText('Crumb & Co Website', 36, 102);

  // Centered Readiness box
  ctx.fillStyle = '#e5dcc9';
  ctx.fillRect(452, 32, 152, 76);
  ctx.strokeStyle = '#c8baa2';
  ctx.lineWidth = 2;
  ctx.strokeRect(452, 32, 152, 76);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7e5210';
  ctx.font = '600 13px monospace';
  ctx.fillText('READINESS', 528, 56);
  ctx.fillStyle = '#191511';
  ctx.font = '600 30px monospace';
  ctx.fillText(`${scoreValue}/100`, 528, 94);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#c8baa2';
  ctx.fillRect(36, 128, 568, 2);

  ctx.fillStyle = '#1d6928';
  ctx.font = '600 17px monospace';
  ctx.fillText('CONFIRMED SCOPE', 36, 168);
  ctx.fillStyle = '#191511';
  ctx.font = '22px sans-serif';
  ctx.fillText('✓  WhatsApp order form', 36, 206);
  ctx.fillText('✓  Budget around Rs 60,000', 36, 242);

  ctx.fillStyle = '#993d0d';
  ctx.font = '600 17px monospace';
  ctx.fillText('OPEN / PENDING', 36, 304);
  ctx.fillStyle = '#4a4136';
  ctx.font = '21px sans-serif';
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
      ctx.font = '700 15px monospace';
      ctx.fillText('TO BE CONFIRMED', 482, y - 5);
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
    const target = document.getElementById('proof-band-heading');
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
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 0.86;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x100b08, 0.044);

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

    const lampSpot = new THREE.SpotLight(0xffcfa0, 24, 15, Math.PI / 3.0, 0.78, 1.75);
    lampSpot.position.set(-3.05, 3.35, -1.35);
    lampSpot.target.position.set(0.25, 0.0, 0.15);
    lampSpot.castShadow = true;
    lampSpot.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    lampSpot.shadow.radius = 4.5;
    lampSpot.shadow.bias = -0.00015;
    lampSpot.shadow.normalBias = 0.015;
    lampSpot.shadow.focus = 0.85;
    lampSpot.shadow.intensity = 0.72;
    scene.add(lampSpot, lampSpot.target);

    const bulbLight = new THREE.PointLight(0xffc87a, 3.5, 5.5, 2);
    bulbLight.position.set(-2.25, 2.02, -1.3);
    scene.add(bulbLight);

    const walnutMaps = makeWalnutTextures(maxAniso);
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

    // Rich espresso pebble-grain leather blotter with soft sheen
    const blotter = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.025, 4.8),
      new THREE.MeshPhysicalMaterial({
        color: 0x1a130f,
        bumpMap: leatherBump,
        bumpScale: 0.007,
        roughness: 0.78,
        sheen: 0.28,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0x5e4230),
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
    const trimN = new THREE.Mesh(new THREE.BoxGeometry(8.66, 0.008, 0.024), brassMat);
    trimN.position.set(0.45, 0.026, -2.14);
    const trimS = trimN.clone();
    trimS.position.z = 2.54;
    const trimW = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 4.7), brassMat);
    trimW.position.set(-3.87, 0.026, 0.2);
    const trimE = trimW.clone();
    trimE.position.x = 4.77;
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
    scene.add(ruler);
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

    const trayShadow = makeContactShadow(1.92, 1.32, 0.36);
    trayShadow.mesh.position.set(TRAY_X, 0.026, TRAY_Z);
    freezeStatic(trayShadow.mesh);

    // Client Request Paper (warm archival cotton stock)
    const reqAssets = buildRequestTextureAndMetrics(maxAniso);
    const reqPaper = new THREE.Mesh(
      new THREE.BoxGeometry(PAPER_W, 0.024, PAPER_D),
      new THREE.MeshStandardMaterial({ map: reqAssets.texture, roughness: 0.72, metalness: 0.0 }),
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
        new THREE.MeshStandardMaterial({
          map: makeIndexCardTexture(cfg, maxAniso),
          roughness: 0.68,
          metalness: 0.0,
        }),
      );
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.cardId = cardId;
      clickableMeshes.push(m);
      scene.add(m);
      return m;
    };

    const cardForm = makeCard('form', { tag: 'CONFIRMED · OFFSET 110–129', quote: 'WhatsApp order form', sub: 'Locked into Deliverables', accent: '#1d6928', bg: '#e6f0e3' });
    const cardBudget = makeCard('budget', { tag: 'CONFIRMED · OFFSET 185–208', quote: 'Budget: Rs 60,000', sub: 'Preserved during masking', accent: '#1d6928', bg: '#e6f0e3' });
    const cardSeo = makeCard('seo', { tag: 'NO QUOTE FOUND', quote: 'SEO optimization', sub: 'Set aside in review tray', accent: '#6c2d96', bg: '#eee5f4' });
    const cardConfA = makeCard('conflictA', { tag: 'CONFLICT SIDE A', quote: '4-page site', sub: 'Clashes with 8 pages', accent: '#9e261b', bg: '#f2e0dc' });
    const cardConfB = makeCard('conflictB', { tag: 'CONFLICT SIDE B', quote: '8 pages total', sub: 'Clashes with 4 pages', accent: '#9e261b', bg: '#f2e0dc' });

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
    briefCanvas.width = 640;
    briefCanvas.height = 480;
    let lastBriefKey = '';
    drawBriefTexture(briefCanvas, 14, 0);
    const briefTex = new THREE.CanvasTexture(briefCanvas);
    briefTex.colorSpace = THREE.SRGBColorSpace;
    briefTex.anisotropy = maxAniso;
    const briefFolio = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.04, 1.82),
      new THREE.MeshStandardMaterial({ map: briefTex, roughness: 0.7, metalness: 0.0 }),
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
      // Smooth tungsten warm-up / cool-down with dramatic Lamp off darkness
      lampSpot.intensity = lerp(0, 28, lampAmt);
      bulbLight.intensity = lerp(0, 4.0, lampAmt);
      hemi.intensity = lerp(0.04, 0.24, lampAmt);
      rimLight.intensity = lerp(0.05, 0.30, lampAmt);
      bulbMat.emissiveIntensity = lerp(0.0, 1.9, lampAmt);
      shadeMat.emissiveIntensity = lerp(0.0, 0.32, lampAmt);
      dustMat.opacity = 0.16 * lampAmt;
      scene.environmentIntensity = lerp(0.03, 0.42, lampAmt);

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
      const ch3Scale = ch3In * (1 - ch3Out);

      cardForm.visible = ch3Scale > 0.01;
      cardForm.scale.setScalar(Math.max(0.001, ch3Scale));
      cardForm.position.set(1.45, lerp(0.15, 0.92 + Math.sin(t * 1.9) * 0.024, ch3In), -0.82);
      cardForm.rotation.set(0.24 * ch3In, -0.14, 0);
      syncFloatingShadow(shForm, cardForm, ch3Scale);

      cardBudget.visible = ch3Scale > 0.01;
      cardBudget.scale.setScalar(Math.max(0.001, ch3Scale));
      cardBudget.position.set(1.75, lerp(0.15, 0.50 + Math.sin(t * 2.1 + 1) * 0.018, ch3In), -0.02);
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
      const ch4Scale = ch4In * (1 - ch4Out);

      cardConfA.visible = ch4Scale > 0.01;
      cardConfB.visible = ch4Scale > 0.01;
      cardConfA.scale.setScalar(Math.max(0.001, ch4Scale));
      cardConfB.scale.setScalar(Math.max(0.001, ch4Scale));
      cardConfA.position.set(-0.75, lerp(0.18, 0.88 + Math.sin(t * 1.7) * 0.016, ch4In), -0.58);
      cardConfB.position.set(1.35, lerp(0.18, 0.88 + Math.sin(t * 1.7 + 1.4) * 0.016, ch4In), -0.58);
      cardConfA.rotation.set(0.24 * ch4In, 0.16 * ch4In, 0);
      cardConfB.rotation.set(0.24 * ch4In, -0.16 * ch4In, 0);
      syncFloatingShadow(shConfA, cardConfA, ch4Scale);
      syncFloatingShadow(shConfB, cardConfB, ch4Scale);

      pinGroup.visible = ch4Scale > 0.01;
      pinGroup.position.set(0.30, lerp(1.5, 0.04, smooth(0.61, 0.67, p)) + ch4Out * 1.4, -0.58);

      const cordAlpha = smooth(0.65, 0.70, p) * (1 - ch4Out) * 0.9;
      setFil(filConfA, 0.30, 0.42, -0.58, cardConfA.position.x + 0.55, cardConfA.position.y, cardConfA.position.z, cordAlpha);
      setFil(filConfB, 0.30, 0.42, -0.58, cardConfB.position.x - 0.55, cardConfB.position.y, cardConfB.position.z, cordAlpha);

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
      const desktopShiftX = aspect >= 1.15 ? -0.22 : 0;

      if (!dragging) {
        view.yaw = THREE.MathUtils.damp(view.yaw, 0, 5.5, dt);
        view.pitch = THREE.MathUtils.damp(view.pitch, 0, 5.5, dt);
      }

      const tx = ck.look[0] + (isPortrait ? 0.1 : desktopShiftX);
      const ty = ck.look[1] + (isPortrait ? -0.15 : 0);
      const tz = ck.look[2];

      camTargetPos.set(
        ck.pos[0] + (isPortrait ? 0.1 : desktopShiftX * 0.75) + view.px * 1.1 + Math.sin(view.yaw) * 1.6,
        ck.pos[1] * (isPortrait ? 1.15 : 1.0) - view.py * 0.55 + Math.sin(view.pitch) * 0.9,
        tz + (ck.pos[2] - tz) * distScale,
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
        progressFillRef.current.style.transform = `scaleX(${currentP.toFixed(4)})`;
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
      <section id="desk-story" aria-labelledby="desk-static-h" className="mt-14 py-12 text-[#f3eadb]" style={{ backgroundColor: '#100b08' }}>
        <div className="mx-auto max-w-6xl px-3 sm:px-6">
          <p className="text-xs font-semibold" style={{ color: '#e5b869' }}>How the verification engine works</p>
          <h2 id="desk-static-h" className="font-display mt-1 text-3xl font-normal text-[#fdfaf4] sm:text-4xl">
            Five steps from messy message to verified brief.
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CHAPTERS.map((c) => (
              <li key={c.num} className="rounded-2xl border p-5" style={{ borderColor: '#3d3126', backgroundColor: '#1e1711' }}>
                <span className="font-mono-code text-xs font-semibold" style={{ color: '#e5b869' }}>{c.num} / 05 · {c.label}</span>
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
      aria-label="How BriefReady turns a request into a verified brief"
      className="relative mt-14 h-[300dvh] overflow-x-clip sm:h-[360dvh]"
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

        {/* Subtle top & bottom vignette keeping center 3D desk clear */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(16,11,8,0.68) 0%, rgba(16,11,8,0) 32%), linear-gradient(0deg, rgba(16,11,8,0.82) 0%, rgba(16,11,8,0) 26%)',
          }}
        />

        <div className="pointer-events-none relative z-10 flex h-full flex-col justify-between px-3 pb-4 pt-[74px] sm:px-8 sm:pb-6 sm:pt-[84px]">
          {/* Top Row: Compact caption card on left + Skip walkthrough on right */}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-[#3d3126] bg-[#140f0b]/88 px-4 py-3 sm:px-5 sm:py-3.5">
              <p className="font-mono-code tabular-nums text-[11px] font-semibold text-[#e5b869]">
                {`${current.num} / 05 · ${current.label}`}
              </p>
              <h2 className="font-display mt-0.5 text-lg font-normal leading-tight text-[#fdfaf4] sm:text-2xl">
                {current.title}
              </h2>
              <p className="mt-1 text-xs leading-snug text-[#d9cfbf] sm:text-[13px]">
                {current.body}
              </p>
              {current.cta && (
                <button
                  type="button"
                  onClick={() => onFocusComposer?.()}
                  className="btn-tactile mt-2.5 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#e5b869] px-3.5 text-xs font-semibold text-[#171411]"
                >
                  <ArrowUp className="size-3.5" aria-hidden="true" />
                  {current.cta}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={skipWalkthrough}
              className="btn-tactile pointer-events-auto inline-flex min-h-10 shrink-0 items-center gap-1.5 self-end rounded-full border border-[#4a3d31] bg-[#171411]/85 px-3 text-xs font-medium text-[#d7cbb7] sm:self-auto"
            >
              Skip walkthrough
              <SkipForward className="size-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Bottom Row: Action tools + 5 Chapter pills */}
          <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-2">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const idx = inspected ? (INSPECT_CARDS.findIndex((c) => c.id === inspected.id) + 1) % INSPECT_CARDS.length : 0;
                  setInspected(INSPECT_CARDS[idx]);
                }}
                className="btn-tactile pointer-events-auto inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#c8a15a]/45 bg-[#171411]/90 px-3.5 text-xs font-medium text-[#f3eadb]"
              >
                <Search className="size-3.5 text-[#e5b869]" aria-hidden="true" />
                Inspect card
              </button>

              {canPeek && (
                <button
                  type="button"
                  aria-label="Hold to peek under the redaction strips"
                  onPointerDown={() => setPeeking(true)}
                  onPointerUp={() => setPeeking(false)}
                  onPointerLeave={() => setPeeking(false)}
                  onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') setPeeking(true); }}
                  onKeyUp={() => setPeeking(false)}
                  className="btn-tactile pointer-events-auto inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium text-[#f3eadb]"
                  style={{ borderColor: peeking ? '#e5b869' : 'rgba(229,184,105,0.45)', backgroundColor: peeking ? '#3a2a1d' : 'rgba(23,20,17,0.9)' }}
                >
                  <Eye className="size-3.5 text-[#e5b869]" aria-hidden="true" />
                  {peeking ? 'Showing contact' : 'Hold to peek'}
                </button>
              )}

              <button
                type="button"
                aria-pressed={lampOn}
                onClick={() => setLampOn((v) => !v)}
                className="btn-tactile pointer-events-auto inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium text-[#f3eadb]"
                style={{ borderColor: lampOn ? '#e5b869' : '#4a3d31', backgroundColor: 'rgba(23,20,17,0.9)' }}
              >
                <LampDesk className="size-3.5" style={{ color: lampOn ? '#e5b869' : '#8b7e6b' }} aria-hidden="true" />
                {lampOn ? 'Lamp on' : 'Lamp off'}
              </button>
            </div>

            <nav
              aria-label="Walkthrough chapters"
              className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[#c8a15a]/35 bg-[#171411]/90 p-1"
            >
              {CHAPTERS.map((c, idx) => {
                const active = idx === chapter;
                return (
                  <button
                    key={c.num}
                    type="button"
                    aria-current={active ? 'step' : undefined}
                    onClick={() => jumpToProgress(c.at)}
                    className="font-mono-code inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium active:scale-[0.97]"
                    style={{
                      backgroundColor: active ? '#e5b869' : 'transparent',
                      color: active ? '#171411' : '#d7cbb7',
                    }}
                  >
                    <span>{c.num}</span>
                    <span className="hidden font-sans sm:inline">{c.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* 3D Card Provenance Inspector Popover */}
        {inspected && (
          <div
            role="dialog"
            aria-label="Card quote provenance"
            className="absolute right-3 top-[128px] z-40 w-[min(320px,calc(100%-24px))] rounded-2xl border border-[#c8a15a] bg-[#1f1812] p-4 text-[#f3eadb] shadow-2xl sm:right-8 sm:top-[132px]"
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className="font-mono-code rounded-full px-2 py-0.5 text-[10px] font-semibold"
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
                className="btn-tactile inline-flex size-9 items-center justify-center rounded-lg border border-[#3d3126] text-[#d7cbb7]"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="font-display mt-2.5 text-xl text-[#fdfaf4]">&ldquo;{inspected.quote}&rdquo;</p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#c2b6a2]">{inspected.note}</p>
          </div>
        )}

        {/* Bottom 2px brass timeline bar */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-[#e5b869]/20">
          <div ref={progressFillRef} className="h-full origin-left bg-[#e5b869]" style={{ transform: 'scaleX(0)' }} />
        </div>
      </div>
    </section>
  );
}
