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

// Continuous 6-axis camera keyframes (raised look.y seats desk cleanly in lower-middle clear lane below top caption)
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

function makeWalnutTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#3f2818';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.045) * 14 + Math.cos(y * 0.017) * 8;
    const tone = 30 + Math.floor((Math.sin((y + wave) * 0.11) + 1) * 14);
    ctx.fillStyle = `rgb(${tone + 36}, ${tone + 14}, ${tone - 5})`;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, y, 512, 2);
  }
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#1d1007';
  [128, 256, 384].forEach((py) => ctx.fillRect(0, py, 512, 2));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  return tex;
}

/**
 * Draws the client request sheet AND measures exact highlight & PII bounding boxes
 * via ctx.measureText() so every highlight box and redaction strip aligns pixel-perfectly!
 */
function buildRequestTextureAndMetrics() {
  const c = document.createElement('canvas');
  c.width = REQ_TEX_W;
  c.height = REQ_TEX_H;
  const ctx = c.getContext('2d');
  if (!ctx) return { texture: null, emailStrip: null, phoneStrip: null };

  ctx.fillStyle = '#fdfaf4';
  ctx.fillRect(0, 0, REQ_TEX_W, REQ_TEX_H);
  ctx.strokeStyle = '#d4c8b4';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, REQ_TEX_W - 20, REQ_TEX_H - 20);

  ctx.fillStyle = '#8a5a12';
  ctx.font = '600 18px monospace';
  ctx.fillText('CRUMB & CO  ·  CLIENT REQUEST (VERBATIM)', 42, 58);
  ctx.fillStyle = '#d4c8b4';
  ctx.fillRect(42, 74, REQ_TEX_W - 84, 2);

  // Measure-accurate line drawing helper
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
      ctx.fillStyle = '#191612';
      ctx.fillText(seg.text, x, baselineY);
      x += w;
    }
  };

  drawMeasuredLine([
    { text: 'Build a ' },
    { text: '4-page site', bg: '#f6d6d1', line: '#a8261b' },
    { text: ' — make it ' },
    { text: 'accha sa', bg: '#fbe5bd', line: '#8f5400' },
  ], 44, 152);

  drawMeasuredLine([
    { text: 'with a ' },
    { text: 'WhatsApp order form', bg: '#d4efd0', line: '#1f702b' },
    { text: ' ' },
    { text: 'before Diwali', bg: '#fbe5bd', line: '#8f5400' },
    { text: '.' },
  ], 44, 212);

  drawMeasuredLine([
    { text: 'Actually ' },
    { text: '8 pages total', bg: '#f6d6d1', line: '#a8261b' },
    { text: '. ' },
    { text: 'Budget: Rs 60,000', bg: '#d4efd0', line: '#1f702b' },
  ], 44, 272);

  // Draw labels & contact values at deterministic fixed X coordinates (zero kerning drift)
  ctx.font = '22px monospace';
  const emailLabel = 'Email:';
  const emailVal = 'ananya@crumbco.in';
  const phoneLabel = 'Phone:';
  const phoneVal = '+91 98220 44556';
  const valStartPx = 154;

  ctx.fillStyle = '#52493d';
  ctx.fillText(emailLabel, 44, 360);
  ctx.fillText(emailVal, valStartPx, 360);
  ctx.fillText(phoneLabel, 44, 418);
  ctx.fillText(phoneVal, valStartPx, 418);

  const emailWidthPx = ctx.measureText(emailVal).width;
  const phoneWidthPx = ctx.measureText(phoneVal).width;

  ctx.fillStyle = '#a8261b';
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
  return {
    texture,
    emailStrip: pxToStrip(valStartPx, emailWidthPx, 360),
    phoneStrip: pxToStrip(valStartPx, phoneWidthPx, 418),
  };
}

function makeStripTexture(label) {
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 68;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#1e1915';
  ctx.fillRect(0, 0, 360, 68);
  ctx.strokeStyle = '#c8a15a';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 352, 60);
  ctx.fillStyle = '#e5b869';
  ctx.font = '600 26px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 180, 35);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeIndexCardTexture({ tag, quote, sub, accent, bg }) {
  const c = document.createElement('canvas');
  c.width = 440;
  c.height = 248;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 440, 248);
  ctx.strokeStyle = '#d4c8b4';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 432, 240);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 440, 14);
  ctx.font = '600 18px monospace';
  ctx.fillText(tag, 26, 56);
  ctx.fillStyle = '#191612';
  ctx.font = '32px Georgia, serif';
  ctx.fillText(quote, 26, 126);
  ctx.fillStyle = '#52493d';
  ctx.font = '20px sans-serif';
  ctx.fillText(sub, 26, 190);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawBriefTexture(canvas, scoreValue, tbcAlpha) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#fdfaf4';
  ctx.fillRect(0, 0, 640, 480);
  ctx.strokeStyle = '#c8a15a';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 624, 464);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8a5a12';
  ctx.font = '600 17px monospace';
  ctx.fillText('FINAL BRIEF · ZERO ASSUMPTIONS', 36, 56);
  ctx.fillStyle = '#191612';
  ctx.font = '32px Georgia, serif';
  ctx.fillText('Crumb & Co Website', 36, 102);

  // Perfectly centered Readiness box
  ctx.fillStyle = '#ede6d8';
  ctx.fillRect(452, 32, 152, 76);
  ctx.strokeStyle = '#d4c8b4';
  ctx.lineWidth = 2;
  ctx.strokeRect(452, 32, 152, 76);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8a5a12';
  ctx.font = '600 13px monospace';
  ctx.fillText('READINESS', 528, 56);
  ctx.fillStyle = '#191612';
  ctx.font = '600 30px monospace';
  ctx.fillText(`${scoreValue}/100`, 528, 94);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#d4c8b4';
  ctx.fillRect(36, 128, 568, 2);

  ctx.fillStyle = '#1f702b';
  ctx.font = '600 17px monospace';
  ctx.fillText('CONFIRMED SCOPE', 36, 168);
  ctx.fillStyle = '#191612';
  ctx.font = '22px sans-serif';
  ctx.fillText('✓  WhatsApp order form', 36, 206);
  ctx.fillText('✓  Budget around Rs 60,000', 36, 242);

  ctx.fillStyle = '#a3420f';
  ctx.font = '600 17px monospace';
  ctx.fillText('OPEN / PENDING', 36, 304);
  ctx.fillStyle = '#52493d';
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
      ctx.strokeStyle = '#a3420f';
      ctx.lineWidth = 2.5;
      ctx.fillStyle = '#f8dcc8';
      ctx.fillRect(366, y - 22, 232, 32);
      ctx.strokeRect(366, y - 22, 232, 32);
      ctx.fillStyle = '#a3420f';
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
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
    } catch {
      setStaticFallback(true);
      return undefined;
    }

    const isMobile = window.matchMedia?.('(max-width: 760px)').matches;
    let dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x140f0b, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x140f0b, 0.04);

    const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 45);

    // Distinct, dramatic lighting so Lamp on/off is unmistakably visible
    const hemi = new THREE.HemisphereLight(0xd9e3f5, 0x26170c, 0.48);
    scene.add(hemi);

    const coolFill = new THREE.DirectionalLight(0xe4eeff, 0.85);
    coolFill.position.set(-4.0, 5.8, 3.0);
    scene.add(coolFill);

    const overheadFill = new THREE.DirectionalLight(0xfff1dc, 0.42);
    overheadFill.position.set(1.5, 6.0, 1.5);
    scene.add(overheadFill);

    const lampSpot = new THREE.SpotLight(0xffdcb0, 38, 18, Math.PI / 2.9, 0.52, 1.25);
    lampSpot.position.set(-3.1, 3.4, -1.35);
    lampSpot.target.position.set(0.2, 0.0, 0.2);
    lampSpot.castShadow = true;
    lampSpot.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    lampSpot.shadow.bias = -0.0004;
    scene.add(lampSpot, lampSpot.target);

    // Procedural walnut desk + blotter + brass ruler
    const walnutTex = makeWalnutTexture();
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.36, 8.6),
      new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.72, metalness: 0.05 }),
    );
    desk.position.y = -0.18;
    desk.receiveShadow = true;
    scene.add(desk);

    const blotter = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.025, 4.8),
      new THREE.MeshStandardMaterial({ color: 0x211a14, roughness: 0.9 }),
    );
    blotter.position.set(0.45, 0.012, 0.2);
    blotter.receiveShadow = true;
    scene.add(blotter);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc8a15a, roughness: 0.26, metalness: 0.8 });
    const ruler = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.032, 0.16), brassMat);
    ruler.position.set(0.15, 0.028, 2.2);
    ruler.castShadow = true;
    scene.add(ruler);

    // Brass Banker's Lamp prop (placed back-left, out of card paths)
    const lampGroup = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.12, 24), brassMat);
    base.position.set(-3.15, 0.06, -1.65);
    base.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.4, 16), brassMat);
    stem.position.set(-3.15, 1.25, -1.65);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.08), brassMat);
    arm.position.set(-2.65, 2.42, -1.45);
    arm.rotation.y = -0.25;
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 0.42, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x1d4d32, roughness: 0.28, metalness: 0.2, side: THREE.DoubleSide }),
    );
    shade.position.set(-2.25, 2.26, -1.3);
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd27a, emissiveIntensity: 2.5 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), bulbMat);
    bulb.position.set(-2.25, 2.15, -1.3);
    lampGroup.add(base, stem, arm, shade, bulb);
    scene.add(lampGroup);

    // Leather Review Tray — placed strictly clear of briefFolio (left outer wall x = 1.97)
    const trayGroup = new THREE.Group();
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x331f16, roughness: 0.82 });
    const trayFloor = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.05, 1.16), leatherMat);
    const trayRimN = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.14, 0.08), leatherMat);
    trayRimN.position.set(0, 0.07, -0.54);
    const trayRimS = trayRimN.clone(); trayRimS.position.z = 0.54;
    const trayRimE = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 1.16), leatherMat);
    trayRimE.position.set(0.84, 0.07, 0);
    const trayRimW = trayRimE.clone(); trayRimW.position.x = -0.84;
    trayGroup.add(trayFloor, trayRimN, trayRimS, trayRimE, trayRimW);
    trayGroup.position.set(TRAY_X, 0.04, TRAY_Z);
    trayGroup.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(trayGroup);

    // Client Request Paper with exact measured highlights & redaction strip coordinates
    const reqAssets = buildRequestTextureAndMetrics();
    const reqPaper = new THREE.Mesh(
      new THREE.BoxGeometry(PAPER_W, 0.024, PAPER_D),
      new THREE.MeshStandardMaterial({ map: reqAssets.texture, roughness: 0.55 }),
    );
    reqPaper.castShadow = true;
    reqPaper.receiveShadow = true;
    scene.add(reqPaper);

    // Translucent Gold Scan Beam
    const scanBeamMat = new THREE.MeshBasicMaterial({ color: 0xe5b869, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const scanBeam = new THREE.Mesh(new THREE.PlaneGeometry(PAPER_W + 0.12, 0.2), scanBeamMat);
    scanBeam.rotation.x = -Math.PI / 2;
    scene.add(scanBeam);

    // Measured PII Redaction Strips seated flush on paper (dissolve cleanly upward on peek)
    const makeStrip = (meta, label) => {
      const mat = new THREE.MeshStandardMaterial({
        map: makeStripTexture(label),
        roughness: 0.38,
        transparent: true,
        opacity: 1,
      });
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(meta?.width || 0.85, 0.028, 0.145),
        mat,
      );
      m.castShadow = true;
      m.position.set(meta?.x || 0, 0.026, meta?.z || 0.3);
      reqPaper.add(m);
      return { mesh: m, mat, baseX: meta?.x || 0 };
    };
    const stripEmail = makeStrip(reqAssets.emailStrip, 'EMAIL_1');
    const stripPhone = makeStrip(reqAssets.phoneStrip, 'PHONE_1');

    // Index Cards (clickable via Raycaster)
    const clickableMeshes = [];
    const makeCard = (cardId, cfg) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1.34, 0.024, 0.76),
        new THREE.MeshStandardMaterial({ map: makeIndexCardTexture(cfg), roughness: 0.48 }),
      );
      m.castShadow = true;
      m.userData.cardId = cardId;
      clickableMeshes.push(m);
      scene.add(m);
      return m;
    };

    const cardForm = makeCard('form', { tag: 'CONFIRMED · OFFSET 110–129', quote: 'WhatsApp order form', sub: 'Locked into Deliverables', accent: '#1f702b', bg: '#edf9ea' });
    const cardBudget = makeCard('budget', { tag: 'CONFIRMED · OFFSET 185–208', quote: 'Budget: Rs 60,000', sub: 'Preserved during masking', accent: '#1f702b', bg: '#edf9ea' });
    const cardSeo = makeCard('seo', { tag: 'NO QUOTE FOUND', quote: 'SEO optimization', sub: 'Set aside in review tray', accent: '#7430a3', bg: '#f4eafc' });
    const cardConfA = makeCard('conflictA', { tag: 'CONFLICT SIDE A', quote: '4-page site', sub: 'Clashes with 8 pages', accent: '#a8261b', bg: '#fce8e4' });
    const cardConfB = makeCard('conflictB', { tag: 'CONFLICT SIDE B', quote: '8 pages total', sub: 'Clashes with 4 pages', accent: '#a8261b', bg: '#fce8e4' });

    // Brass NOT FOUND Stamp (presses firmly onto cardSeo then exits upward)
    const stampGroup = new THREE.Group();
    const stampHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.52, 20), brassMat);
    stampHandle.position.y = 0.34;
    const stampBase = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.14, 0.34), new THREE.MeshStandardMaterial({ color: 0x3b2617, roughness: 0.55 }));
    stampBase.position.y = 0.07;
    stampGroup.add(stampBase, stampHandle);
    stampGroup.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(stampGroup);

    // Crimson Conflict Pin (Chapter 4)
    const pinGroup = new THREE.Group();
    const pinHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 18), new THREE.MeshStandardMaterial({ color: 0xb82920, roughness: 0.28, metalness: 0.2 }));
    pinHead.position.y = 0.42;
    const pinNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.008, 0.42, 10), brassMat);
    pinNeedle.position.y = 0.21;
    pinGroup.add(pinHead, pinNeedle);
    pinGroup.traverse((o) => { if (o.isMesh) o.castShadow = true; });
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
    const filForm = makeFilament(0xe5b869);
    const filBudget = makeFilament(0xe5b869);
    const filConfA = makeFilament(0xdc352c);
    const filConfB = makeFilament(0xdc352c);

    // Final Brief Folio — settles strictly clear of reqPaper (exited left) and trayGroup (x >= 1.97)
    const briefCanvas = document.createElement('canvas');
    briefCanvas.width = 640;
    briefCanvas.height = 480;
    let lastBriefKey = '';
    drawBriefTexture(briefCanvas, 14, 0);
    const briefTex = new THREE.CanvasTexture(briefCanvas);
    briefTex.colorSpace = THREE.SRGBColorSpace;
    const briefFolio = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.04, 1.82),
      new THREE.MeshStandardMaterial({ map: briefTex, roughness: 0.45 }),
    );
    briefFolio.castShadow = true;
    briefFolio.receiveShadow = true;
    scene.add(briefFolio);

    // Dust motes
    const dustCount = isMobile ? 40 : 75;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 6.5;
      dustPositions[i * 3 + 1] = 0.25 + Math.random() * 2.4;
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 4.5;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({ color: 0xf7dfb1, size: 0.032, transparent: true, opacity: 0.44, depthWrite: false });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    // Cached layout metrics (refreshed via ResizeObserver on document.body + canvas parent)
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

    // Pointer parallax & drag-orbit scoped strictly to canvas (zero page-wide reflow!)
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
      view.px = ((e.clientX - canvasRect.left) / Math.max(1, canvasRect.width) - 0.5) * 0.3;
      view.py = ((e.clientY - canvasRect.top) / Math.max(1, canvasRect.height) - 0.5) * 0.2;
      if (dragging && e.pointerType === 'mouse') {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        movedDist = Math.hypot(dx, dy);
        view.yaw = Math.max(deg(-16), Math.min(deg(16), dx * 0.0035));
        view.pitch = Math.max(deg(-8), Math.min(deg(8), dy * 0.0025));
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
    let shownChapter = 0;

    const setFil = (fil, ax, ay, az, bx, by, bz, opacity) => {
      fil.arr[0] = ax; fil.arr[1] = ay; fil.arr[2] = az;
      fil.arr[3] = bx; fil.arr[4] = by; fil.arr[5] = bz;
      fil.line.geometry.attributes.position.needsUpdate = true;
      fil.mat.opacity = opacity;
      fil.line.visible = opacity > 0.02;
    };

    const applyTimeline = (p, t) => {
      // Dramatic, unmistakable Lamp on/off lighting toggle
      const isLit = lampRef.current;
      lampSpot.intensity = isLit ? 38 : 0;
      coolFill.intensity = isLit ? 0.85 : 0.22;
      overheadFill.intensity = isLit ? 0.42 : 0.12;
      hemi.intensity = isLit ? 0.48 : 0.16;
      bulbMat.emissiveIntensity = isLit ? 2.5 : 0.0;
      dustMat.opacity = isLit ? 0.44 : 0.0;

      // Ch 1 (0..0.18): request paper slides in; Ch 5 (0.74..0.85): cleanly recedes left out of folio's path
      const reqIn = smooth(0.0, 0.12, p);
      const reqOut = smooth(0.74, 0.84, p);
      reqPaper.visible = reqOut < 0.99;
      reqPaper.position.set(
        lerp(-3.0, 0.05, reqIn) - reqOut * 3.3,
        0.032,
        lerp(1.0, 0.25, reqIn),
      );
      reqPaper.rotation.set(0, lerp(0.22, 0.03, reqIn), 0);
      reqPaper.scale.setScalar(1 - reqOut * 0.18);

      // Ch 2 (0.18..0.36): gold scan beam + full redaction strips seated by p = 0.25 (before Ch 2 center 0.28)
      const scanT = smooth(0.18, 0.28, p);
      scanBeam.visible = p > 0.17 && p < 0.34;
      scanBeamMat.opacity = Math.sin(scanT * Math.PI) * 0.42;
      scanBeam.position.set(reqPaper.position.x, 0.075, reqPaper.position.z + lerp(-0.85, 0.85, scanT));

      const maskOn = smooth(0.19, 0.25, p);
      const showStrips = maskOn > 0.02 && reqPaper.visible && peekAmt < 0.95;
      const stripOpacity = Math.max(0, 1 - peekAmt);
      const stripLiftY = 0.026 + peekAmt * 0.24;
      stripEmail.mesh.visible = showStrips;
      stripPhone.mesh.visible = showStrips;
      stripEmail.mesh.scale.set(Math.max(0.01, maskOn), 1, 1);
      stripPhone.mesh.scale.set(Math.max(0.01, maskOn), 1, 1);
      stripEmail.mesh.position.set(stripEmail.baseX, stripLiftY, stripEmail.mesh.position.z);
      stripPhone.mesh.position.set(stripPhone.baseX, stripLiftY, stripPhone.mesh.position.z);
      stripEmail.mat.opacity = stripOpacity;
      stripPhone.mat.opacity = stripOpacity;

      // Ch 3 (0.36..0.58): verified cards lift & cleanly RETIRE before Ch 4 (p = 0.54..0.59)
      const ch3In = smooth(0.36, 0.45, p);
      const ch3Out = smooth(0.55, 0.60, p);
      const ch3Scale = ch3In * (1 - ch3Out);

      cardForm.visible = ch3Scale > 0.01;
      cardForm.scale.setScalar(Math.max(0.001, ch3Scale));
      cardForm.position.set(1.45, lerp(0.15, 0.92 + Math.sin(t * 1.9) * 0.025, ch3In), -0.82);
      cardForm.rotation.set(0.24 * ch3In, -0.14, 0);

      cardBudget.visible = ch3Scale > 0.01;
      cardBudget.scale.setScalar(Math.max(0.001, ch3Scale));
      cardBudget.position.set(1.75, lerp(0.15, 0.50 + Math.sin(t * 2.1 + 1) * 0.02, ch3In), -0.02);
      cardBudget.rotation.set(0.18 * ch3In, -0.08, 0);

      const filAlpha = ch3Scale * 0.88;
      setFil(filForm, reqPaper.position.x - 0.5, 0.055, reqPaper.position.z - 0.2, cardForm.position.x - 0.3, cardForm.position.y, cardForm.position.z, filAlpha);
      setFil(filBudget, reqPaper.position.x + 0.45, 0.055, reqPaper.position.z + 0.04, cardBudget.position.x - 0.3, cardBudget.position.y, cardBudget.position.z, filAlpha);

      // cardSeo drops squarely inside trayGroup (TRAY_X, 0.088, TRAY_Z) — 0.13 clearance from all walls
      const seoIn = smooth(0.38, 0.48, p);
      cardSeo.visible = p > 0.37;
      cardSeo.position.set(
        lerp(1.15, TRAY_X, seoIn),
        lerp(0.62, 0.088, seoIn),
        lerp(-0.4, TRAY_Z, seoIn),
      );
      cardSeo.rotation.set(0, lerp(-0.18, 0, seoIn), 0);

      // Stamp enters from above frame, presses firmly onto cardSeo (y = 0.108), exits upward by p = 0.48 so "SEO optimization" is fully readable at Ch 03 center (0.49)
      const stampLife = p > 0.40 && p < 0.48;
      stampGroup.visible = stampLife;
      if (stampLife) {
        const down = smooth(0.40, 0.44, p);
        const up = smooth(0.44, 0.48, p);
        const pressY = lerp(2.6, 0.108, down) + up * 2.5;
        stampGroup.position.set(TRAY_X, pressY, TRAY_Z);
      }

      // Ch 4 (0.59..0.78): conflict cards + crimson pin + taut cords (cleanly separated, ZERO overlap)
      const ch4In = smooth(0.59, 0.67, p);
      const ch4Out = smooth(0.75, 0.80, p);
      const ch4Scale = ch4In * (1 - ch4Out);

      cardConfA.visible = ch4Scale > 0.01;
      cardConfB.visible = ch4Scale > 0.01;
      cardConfA.scale.setScalar(Math.max(0.001, ch4Scale));
      cardConfB.scale.setScalar(Math.max(0.001, ch4Scale));
      cardConfA.position.set(-0.75, lerp(0.18, 0.88, ch4In), -0.58);
      cardConfB.position.set(1.35, lerp(0.18, 0.88, ch4In), -0.58);
      cardConfA.rotation.set(0.24 * ch4In, 0.16 * ch4In, 0);
      cardConfB.rotation.set(0.24 * ch4In, -0.16 * ch4In, 0);

      pinGroup.visible = ch4Scale > 0.01;
      pinGroup.position.set(0.30, lerp(1.5, 0.04, smooth(0.61, 0.67, p)) + ch4Out * 1.4, -0.58);

      const cordAlpha = smooth(0.65, 0.70, p) * (1 - ch4Out) * 0.95;
      setFil(filConfA, 0.30, 0.42, -0.58, cardConfA.position.x + 0.55, cardConfA.position.y, cardConfA.position.z, cordAlpha);
      setFil(filConfB, 0.30, 0.42, -0.58, cardConfB.position.x - 0.55, cardConfB.position.y, cardConfB.position.z, cordAlpha);

      // Ch 5 (0.78..1.00): Final Brief slides in cleanly unobstructed at (0.08, 0.052, 0.12)
      const briefIn = smooth(0.77, 0.89, p);
      briefFolio.visible = p > 0.76;
      briefFolio.position.set(lerp(5.2, 0.08, briefIn), 0.052, 0.12);
      briefFolio.rotation.set(0, lerp(-0.14, 0.0, briefIn), 0);

      const tbcStep = smooth(0.84, 0.91, p);
      const scoreVal = briefIn < 0.35 ? 14 : tbcStep < 0.4 ? 28 : 46;
      const briefKey = `${scoreVal}-${tbcStep.toFixed(1)}`;
      if (briefKey !== lastBriefKey) {
        lastBriefKey = briefKey;
        drawBriefTexture(briefCanvas, scoreVal, tbcStep);
        briefTex.needsUpdate = true;
      }

      dust.position.y = Math.sin(t * 0.35) * 0.07;

      // Smooth continuous camera + responsive desktop-right / portrait-centered framing
      const ck = sampleCamKeys(p);
      const isPortrait = aspect < 0.95;
      const distScale = isPortrait ? Math.min(1.85, 1.18 / Math.max(0.52, aspect)) : 1.0;
      const desktopShiftX = aspect >= 1.15 ? -0.22 : 0; // Keeps tray well inside right edge and entire desk clear below top caption!

      if (!dragging) {
        view.yaw = lerp(view.yaw, 0, 0.09);
        view.pitch = lerp(view.pitch, 0, 0.09);
      }

      const tx = ck.look[0] + (isPortrait ? 0.1 : desktopShiftX);
      const ty = ck.look[1] + (isPortrait ? -0.15 : 0);
      const tz = ck.look[2];

      const camX = ck.pos[0] + (isPortrait ? 0.1 : desktopShiftX * 0.75) + view.px * 1.1 + Math.sin(view.yaw) * 1.6;
      const camY = ck.pos[1] * (isPortrait ? 1.15 : 1.0) - view.py * 0.55 + Math.sin(view.pitch) * 0.9;
      const camZ = tz + (ck.pos[2] - tz) * distScale;

      camera.position.set(camX, camY, camZ);
      camera.lookAt(tx, ty, tz);
    };

    // Main loop with delta-time damping (consistent across 30/60/144Hz), paused off-screen or hidden tab
    let currentP = 0;
    let inView = false;
    let rafId = 0;
    let prevTime = performance.now();
    const clock = new THREE.Clock();
    const watch = { n: 0, sum: 0, done: false };

    const tick = (now) => {
      if (!inView || document.hidden) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      const t0 = performance.now();
      rafId = requestAnimationFrame(tick);

      const targetP = clamp01((window.scrollY - sectionTopDoc) / sectionTotalScroll);
      const damp = 1 - Math.exp(-9 * dt);
      currentP = lerp(currentP, targetP, damp);
      peekAmt = lerp(peekAmt, peekRef.current ? 1 : 0, 1 - Math.exp(-14 * dt));

      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${currentP.toFixed(4)})`;
      }

      const activeIdx = CHAPTERS.findIndex((c) => currentP >= c.from && currentP < c.to);
      const safeIdx = activeIdx >= 0 ? activeIdx : 4;
      if (safeIdx !== shownChapter) {
        shownChapter = safeIdx;
        setChapter(safeIdx);
      }

      applyTimeline(currentP, clock.getElapsedTime());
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
        prevTime = performance.now();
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

    applyTimeline(0, 0);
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
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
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
      <section id="desk-story" aria-labelledby="desk-static-h" className="mt-14 py-12 text-[#f3eadb]" style={{ backgroundColor: '#140f0b' }}>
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
      style={{ backgroundColor: '#140f0b' }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px" style={{ backgroundColor: '#c8a15a', opacity: 0.45 }} />

      <div className="sticky top-0 h-[100dvh] overflow-hidden" style={{ backgroundColor: '#140f0b' }}>
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 block size-full"
          style={{ width: '100%', height: '100%', touchAction: 'pan-y', cursor: 'grab' }}
        />

        {/* Subtle top & bottom scrim keeping center 3D desk bright and unobstructed */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(20,15,11,0.72) 0%, rgba(20,15,11,0) 34%), linear-gradient(0deg, rgba(20,15,11,0.82) 0%, rgba(20,15,11,0) 28%)',
          }}
        />

        {/* Flex-column overlay: compact top caption lane + bottom controls leave center 3D desk 100% clear */}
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

        {/* 3D Card Provenance Inspector Popover (z-40 above header, clear of center stage) */}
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
