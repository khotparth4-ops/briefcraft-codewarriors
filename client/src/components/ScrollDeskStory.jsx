import { useEffect, useRef, useState } from 'react';
import { Eye, LampDesk, Search, X, ArrowUp } from 'lucide-react';
import * as THREE from 'three';

const CHAPTERS = [
  {
    from: 0.0,
    to: 0.18,
    at: 0.11,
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
    body: 'A gold scan sweeps the page. Charcoal strips stamped EMAIL_1 and PHONE_1 slide over private contact info before any text reaches the AI, leaving budgets intact.',
  },
  {
    from: 0.36,
    to: 0.58,
    at: 0.49,
    num: '03',
    label: 'Verify',
    title: 'No quote, no confirmation.',
    body: 'Quoted items lift off the sheet as verified index cards linked by gold filaments. An unquoted claim drops into the leather tray and gets stamped NOT FOUND.',
  },
  {
    from: 0.58,
    to: 0.76,
    at: 0.68,
    num: '04',
    label: 'Check',
    title: 'Contradictions stay open.',
    body: '“4-page site” and “8 pages total” cannot both be true. A crimson pin drops between them with taut cords so BriefReady holds both open for the client.',
  },
  {
    from: 0.76,
    to: 1.01,
    at: 0.94,
    num: '05',
    label: 'Brief',
    title: 'A brief you can actually send.',
    body: 'The final folio carries confirmed facts only. Open items stay marked TO BE CONFIRMED, with the readiness score updating honestly from 14 to 46.',
    cta: 'Try it on your request',
  },
];

const INSPECT_CARDS = [
  {
    id: 'form',
    badge: 'EXACT MATCH · CHAR 78–97',
    kind: 'confirmed',
    quote: 'WhatsApp order form',
    note: 'Found verbatim in the client message. Locked into the Deliverables Checklist and Final Brief.',
  },
  {
    id: 'budget',
    badge: 'EXACT MATCH · CHAR 118–136',
    kind: 'confirmed',
    quote: 'Budget: Rs 60,000',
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
    badge: 'CONFLICT SIDE A · CHAR 29–40',
    kind: 'conflict',
    quote: '4-page site',
    note: 'Clashes directly with “8 pages total”. Held open so you confirm the real count with the client.',
  },
  {
    id: 'conflictB',
    badge: 'CONFLICT SIDE B · CHAR 102–115',
    kind: 'conflict',
    quote: '8 pages total',
    note: 'Clashes directly with “4-page site”. BriefReady never guesses or averages conflicting requirements.',
  },
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const deg = (d) => (d * Math.PI) / 180;

function makeWalnutTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#3f2818';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle procedural wood grain lines
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.045) * 14 + Math.cos(y * 0.017) * 8;
    const tone = 30 + Math.floor((Math.sin((y + wave) * 0.11) + 1) * 14);
    ctx.fillStyle = `rgb(${tone + 34}, ${tone + 12}, ${tone - 6})`;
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

function makeRequestTexture() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 540;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#fdfaf4';
  ctx.fillRect(0, 0, 768, 540);
  ctx.strokeStyle = '#d4c8b4';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 748, 520);

  ctx.fillStyle = '#8a5a12';
  ctx.font = '600 18px monospace';
  ctx.fillText('CRUMB & CO  ·  CLIENT REQUEST (VERBATIM)', 42, 58);
  ctx.fillStyle = '#d4c8b4';
  ctx.fillRect(42, 74, 684, 2);

  // Highlight washes directly on the paper
  ctx.fillStyle = '#f6d6d1';
  ctx.fillRect(268, 128, 162, 34); // 4-page site
  ctx.fillStyle = '#fbe5bd';
  ctx.fillRect(492, 128, 148, 34); // accha sa
  ctx.fillStyle = '#d4efd0';
  ctx.fillRect(42, 184, 290, 34);  // WhatsApp order form
  ctx.fillStyle = '#fbe5bd';
  ctx.fillRect(410, 184, 198, 34); // before Diwali
  ctx.fillStyle = '#f6d6d1';
  ctx.fillRect(42, 240, 185, 34);  // 8 pages total
  ctx.fillStyle = '#d4efd0';
  ctx.fillRect(365, 240, 260, 34); // Budget: Rs 60,000

  ctx.fillStyle = '#191612';
  ctx.font = '25px Georgia, serif';
  ctx.fillText('Bhai ek website for a  4-page site  — make it  accha sa', 46, 154);
  ctx.fillText('WhatsApp order form   for orders   before Diwali.', 46, 210);
  ctx.fillText('8 pages total   please.   Budget: Rs 60,000', 46, 266);

  ctx.fillStyle = '#52493d';
  ctx.font = '21px monospace';
  ctx.fillText('Email:  ananya@crumbco.in', 46, 355);
  ctx.fillText('Phone:  +91 98220 44556', 46, 412);

  ctx.fillStyle = '#a8261b';
  ctx.font = '20px sans-serif';
  ctx.fillText('Terms note: “unlimited revisions & payment after launch”', 46, 480);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStripTexture(label) {
  const c = document.createElement('canvas');
  c.width = 420;
  c.height = 68;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#1e1915';
  ctx.fillRect(0, 0, 420, 68);
  ctx.strokeStyle = '#c8a15a';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 412, 60);
  ctx.fillStyle = '#e5b869';
  ctx.font = '600 26px monospace';
  ctx.fillText(label, 24, 43);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeIndexCardTexture({ tag, quote, sub, accent, bg }) {
  const c = document.createElement('canvas');
  c.width = 420;
  c.height = 240;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 420, 240);
  ctx.strokeStyle = '#d4c8b4';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 412, 232);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 420, 14);
  ctx.font = '600 18px monospace';
  ctx.fillText(tag, 22, 52);
  ctx.fillStyle = '#191612';
  ctx.font = '32px Georgia, serif';
  ctx.fillText(quote, 22, 118);
  ctx.fillStyle = '#52493d';
  ctx.font = '19px sans-serif';
  ctx.fillText(sub, 22, 178);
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

  ctx.fillStyle = '#8a5a12';
  ctx.font = '600 18px monospace';
  ctx.fillText('FINAL BRIEF · ZERO ASSUMPTIONS', 36, 56);
  ctx.fillStyle = '#191612';
  ctx.font = '32px Georgia, serif';
  ctx.fillText('Crumb & Co Website', 36, 102);

  // Ticking Readiness Score badge
  ctx.fillStyle = '#ede6d8';
  ctx.fillRect(464, 34, 140, 74);
  ctx.strokeStyle = '#d4c8b4';
  ctx.lineWidth = 2;
  ctx.strokeRect(464, 34, 140, 74);
  ctx.fillStyle = '#8a5a12';
  ctx.font = '600 13px monospace';
  ctx.fillText('READINESS', 494, 58);
  ctx.fillStyle = '#191612';
  ctx.font = '600 32px monospace';
  ctx.fillText(`${scoreValue}/100`, 480, 96);

  ctx.fillStyle = '#d4c8b4';
  ctx.fillRect(36, 126, 568, 2);

  ctx.fillStyle = '#1f702b';
  ctx.font = '600 17px monospace';
  ctx.fillText('CONFIRMED SCOPE', 36, 166);
  ctx.fillStyle = '#191612';
  ctx.font = '22px sans-serif';
  ctx.fillText('✓  WhatsApp order form', 36, 204);
  ctx.fillText('✓  Budget: Rs 60,000', 36, 240);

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
    const stamp = (y) => {
      ctx.strokeStyle = '#a3420f';
      ctx.lineWidth = 2.5;
      ctx.fillStyle = '#f8dcc8';
      ctx.fillRect(368, y - 24, 224, 32);
      ctx.strokeRect(368, y - 24, 224, 32);
      ctx.fillStyle = '#a3420f';
      ctx.font = '700 16px monospace';
      ctx.fillText('TO BE CONFIRMED', 392, y - 2);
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

  // Scroll jump helper for the 5 chapter pills
  const jumpToProgress = (targetP) => {
    const sec = sectionRef.current;
    if (!sec) return;
    const total = Math.max(0, sec.offsetHeight - window.innerHeight);
    const top = sec.getBoundingClientRect().top + window.scrollY + targetP * total;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  };

  // Close inspector dialog on Escape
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
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x140f0b, 0.048);

    const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 40);

    // Lighting: warm 3200K brass lamp SpotLight + cool fill DirectionalLight
    const hemi = new THREE.HemisphereLight(0xcdd9ef, 0x2a1a0f, 0.42);
    scene.add(hemi);

    const coolFill = new THREE.DirectionalLight(0xd9e6ff, 0.72);
    coolFill.position.set(-4.2, 5.4, 2.6);
    scene.add(coolFill);

    const lampSpot = new THREE.SpotLight(0xffdfb0, 28, 16, Math.PI / 3.1, 0.55, 1.4);
    lampSpot.position.set(-2.9, 3.35, -1.35);
    lampSpot.target.position.set(0.1, 0.0, 0.2);
    lampSpot.castShadow = true;
    lampSpot.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    lampSpot.shadow.bias = -0.0004;
    scene.add(lampSpot, lampSpot.target);

    // Procedural walnut desk + leather blotter + brass ruler
    const walnutTex = makeWalnutTexture();
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(12.5, 0.36, 7.6),
      new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.72, metalness: 0.05 }),
    );
    desk.position.y = -0.18;
    desk.receiveShadow = true;
    scene.add(desk);

    const blotter = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.025, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x211a14, roughness: 0.9 }),
    );
    blotter.position.set(0.15, 0.012, 0.15);
    blotter.receiveShadow = true;
    scene.add(blotter);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc8a15a, roughness: 0.26, metalness: 0.8 });
    const ruler = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.032, 0.16), brassMat);
    ruler.position.set(-0.2, 0.028, 2.05);
    ruler.castShadow = true;
    scene.add(ruler);

    // Brass Banker's Lamp prop
    const lampGroup = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.12, 24), brassMat);
    base.position.set(-3.1, 0.06, -1.55);
    base.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.4, 16), brassMat);
    stem.position.set(-3.1, 1.25, -1.55);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.08), brassMat);
    arm.position.set(-2.6, 2.42, -1.35);
    arm.rotation.y = -0.25;
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 0.42, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x1d4d32, roughness: 0.28, metalness: 0.2, side: THREE.DoubleSide }),
    );
    shade.position.set(-2.2, 2.26, -1.2);
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd27a, emissiveIntensity: 2.2 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), bulbMat);
    bulb.position.set(-2.2, 2.15, -1.2);
    lampGroup.add(base, stem, arm, shade, bulb);
    scene.add(lampGroup);

    // Leather Review Tray (for unverified NOT FOUND card)
    const trayGroup = new THREE.Group();
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2f1c14, roughness: 0.85 });
    const trayFloor = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.05, 1.25), leatherMat);
    const trayRimN = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 0.08), leatherMat);
    trayRimN.position.set(0, 0.08, -0.585);
    const trayRimS = trayRimN.clone(); trayRimS.position.z = 0.585;
    const trayRimE = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 1.25), leatherMat);
    trayRimE.position.set(0.885, 0.08, 0);
    const trayRimW = trayRimE.clone(); trayRimW.position.x = -0.885;
    trayGroup.add(trayFloor, trayRimN, trayRimS, trayRimE, trayRimW);
    trayGroup.position.set(2.55, 0.04, 1.0);
    trayGroup.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(trayGroup);

    // Client Request Paper
    const reqPaper = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.025, 2.12),
      new THREE.MeshStandardMaterial({ map: makeRequestTexture(), roughness: 0.55 }),
    );
    reqPaper.castShadow = true;
    reqPaper.receiveShadow = true;
    scene.add(reqPaper);

    // Translucent Gold Scan Beam (Chapter 2)
    const scanBeamMat = new THREE.MeshBasicMaterial({ color: 0xe5b869, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
    const scanBeam = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 0.22), scanBeamMat);
    scanBeam.rotation.x = -Math.PI / 2;
    scene.add(scanBeam);

    // Charcoal PII Redaction Strips stamped EMAIL_1 and PHONE_1 (Chapter 2 + Hold to Peek)
    const stripEmail = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.032, 0.165),
      new THREE.MeshStandardMaterial({ map: makeStripTexture('EMAIL_1'), roughness: 0.4 }),
    );
    const stripPhone = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.032, 0.165),
      new THREE.MeshStandardMaterial({ map: makeStripTexture('PHONE_1'), roughness: 0.4 }),
    );
    stripEmail.castShadow = stripPhone.castShadow = true;
    reqPaper.add(stripEmail, stripPhone);

    // Index Cards (clickable via Raycaster!)
    const clickableMeshes = [];
    const makeCard = (cardId, cfg) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.026, 0.82),
        new THREE.MeshStandardMaterial({ map: makeIndexCardTexture(cfg), roughness: 0.48 }),
      );
      m.castShadow = true;
      m.userData.cardId = cardId;
      clickableMeshes.push(m);
      scene.add(m);
      return m;
    };

    const cardForm = makeCard('form', { tag: 'CONFIRMED · OFFSET 78–97', quote: 'WhatsApp order form', sub: 'Locked into Deliverables', accent: '#1f702b', bg: '#edf9ea' });
    const cardBudget = makeCard('budget', { tag: 'CONFIRMED · OFFSET 118–136', quote: 'Budget: Rs 60,000', sub: 'Preserved during masking', accent: '#1f702b', bg: '#edf9ea' });
    const cardSeo = makeCard('seo', { tag: 'NO QUOTE FOUND', quote: 'SEO optimization', sub: 'Set aside in review tray', accent: '#7430a3', bg: '#f4eafc' });
    const cardConfA = makeCard('conflictA', { tag: 'CONFLICT SIDE A', quote: '4-page site', sub: 'Clashes with 8 pages', accent: '#a8261b', bg: '#fce8e4' });
    const cardConfB = makeCard('conflictB', { tag: 'CONFLICT SIDE B', quote: '8 pages total', sub: 'Clashes with 4 pages', accent: '#a8261b', bg: '#fce8e4' });

    // Brass NOT FOUND Stamp (presses onto cardSeo in Chapter 3)
    const stampGroup = new THREE.Group();
    const stampHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.52, 20), brassMat);
    stampHandle.position.y = 0.34;
    const stampBase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.34), new THREE.MeshStandardMaterial({ color: 0x3b2617, roughness: 0.55 }));
    stampBase.position.y = 0.07;
    stampGroup.add(stampBase, stampHandle);
    stampGroup.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(stampGroup);

    // Crimson Conflict Pin (drops between conflicting cards in Chapter 4)
    const pinGroup = new THREE.Group();
    const pinHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 18), new THREE.MeshStandardMaterial({ color: 0xb82920, roughness: 0.28, metalness: 0.2 }));
    pinHead.position.y = 0.42;
    const pinNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.008, 0.42, 10), brassMat);
    pinNeedle.position.y = 0.21;
    pinGroup.add(pinHead, pinNeedle);
    pinGroup.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(pinGroup);

    // Pre-allocated filament line buffers (zero per-frame allocations!)
    const makeFilament = (color) => {
      const geo = new THREE.BufferGeometry();
      const arr = new Float32Array(6);
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.0 });
      const line = new THREE.Line(geo, mat);
      scene.add(line);
      return { line, arr, mat };
    };
    const filForm = makeFilament(0xe5b869);
    const filBudget = makeFilament(0xe5b869);
    const filConfA = makeFilament(0xdc352c);
    const filConfB = makeFilament(0xdc352c);

    // Final Brief Folio (slides in from right in Chapter 5)
    const briefCanvas = document.createElement('canvas');
    briefCanvas.width = 640;
    briefCanvas.height = 480;
    let lastBriefKey = '';
    drawBriefTexture(briefCanvas, 14, 0);
    const briefTex = new THREE.CanvasTexture(briefCanvas);
    briefTex.colorSpace = THREE.SRGBColorSpace;
    const briefFolio = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.04, 1.95),
      new THREE.MeshStandardMaterial({ map: briefTex, roughness: 0.45 }),
    );
    briefFolio.castShadow = true;
    briefFolio.receiveShadow = true;
    scene.add(briefFolio);

    // Floating warm dust motes inside lamp light
    const dustCount = isMobile ? 45 : 85;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 6.5;
      dustPositions[i * 3 + 1] = 0.25 + Math.random() * 2.4;
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 4.5;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({ color: 0xf7dfb1, size: 0.035, transparent: true, opacity: 0.48, depthWrite: false });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    // Cached layout bounds (zero getBoundingClientRect inside scroll!)
    let sectionTopDoc = 0;
    let sectionTotalScroll = 1;
    const syncSectionMetrics = () => {
      const w = Math.max(240, canvas.parentElement?.clientWidth || 320);
      const h = Math.max(240, canvas.parentElement?.clientHeight || 480);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      sectionTopDoc = section.getBoundingClientRect().top + window.scrollY;
      sectionTotalScroll = Math.max(1, section.offsetHeight - window.innerHeight);
    };
    syncSectionMetrics();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(syncSectionMetrics) : null;
    if (canvas.parentElement) ro?.observe(canvas.parentElement);
    window.addEventListener('resize', syncSectionMetrics);

    // Pointer parallax, desktop mouse drag-orbit, and Raycaster card click
    const view = { px: 0, py: 0, yaw: 0, pitch: 0 };
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let movedDist = 0;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const onPointerDown = (e) => {
      if (e.pointerType !== 'mouse') return; // Touch keeps native page scrolling
      dragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      movedDist = 0;
    };
    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      view.px = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 0.35;
      view.py = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 0.22;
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
        const rect = canvas.getBoundingClientRect();
        ndc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        const firstVisible = hits.find((h) => h.object.visible);
        if (firstVisible) {
          const found = INSPECT_CARDS.find((c) => c.id === firstVisible.object.userData.cardId);
          if (found) setInspected(found);
        }
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);

    // Pure timeline function: deterministic pose strictly from progress p (0..1)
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
      // Lamp state
      const lampGain = lampRef.current ? 1 : 0.1;
      lampSpot.intensity = 28 * lampGain;
      bulbMat.emissiveIntensity = lampRef.current ? 2.2 : 0.05;
      dustMat.opacity = lampRef.current ? 0.45 : 0.1;

      // Chapter 1 (0..0.18): request paper slides onto desk
      const reqIn = smooth(0.0, 0.12, p);
      reqPaper.position.set(lerp(-3.4, -0.55, reqIn), 0.032, lerp(1.1, 0.15, reqIn));
      reqPaper.rotation.set(0, lerp(0.28, 0.04, reqIn), 0);

      // Chapter 2 (0.18..0.36): gold scan beam + sliding redaction strips
      const scanT = smooth(0.18, 0.3, p);
      scanBeam.visible = p > 0.17 && p < 0.36;
      scanBeamMat.opacity = Math.sin(scanT * Math.PI) * 0.42;
      scanBeam.position.set(reqPaper.position.x, 0.085, reqPaper.position.z + lerp(-0.98, 0.98, scanT));

      const maskOn = smooth(0.22, 0.32, p);
      const peekShift = peekAmt * 1.15;
      stripEmail.visible = maskOn > 0.02;
      stripPhone.visible = maskOn > 0.02;
      stripEmail.position.set(lerp(-1.9, -0.22, maskOn) + peekShift, 0.035, 0.32);
      stripPhone.position.set(lerp(-1.9, -0.22, maskOn) + peekShift, 0.035, 0.56);

      // Chapter 3 (0.36..0.58): verified index cards lift + gold filaments; NOT FOUND card goes to tray + stamped
      const lift = smooth(0.36, 0.52, p);
      const settleBrief = smooth(0.78, 0.92, p);

      cardForm.visible = p > 0.34;
      cardForm.position.set(
        lerp(-0.95, 1.55, lift) + lerp(0, 0.35, settleBrief),
        lerp(0.06, 0.95 + Math.sin(t * 1.9) * 0.03, lift) * (1 - settleBrief) + 0.1 * settleBrief,
        lerp(0.0, -0.95, lift) + lerp(0, 0.55, settleBrief),
      );
      cardForm.rotation.set(lerp(0, 0.25, lift) * (1 - settleBrief), lerp(0.04, -0.18, lift), 0);

      cardBudget.visible = p > 0.38;
      const liftB = smooth(0.39, 0.54, p);
      cardBudget.position.set(
        lerp(-0.35, 1.85, liftB) + lerp(0, 0.15, settleBrief),
        lerp(0.06, 0.65 + Math.sin(t * 2.1 + 1) * 0.025, liftB) * (1 - settleBrief) + 0.14 * settleBrief,
        lerp(0.3, -0.05, liftB) + lerp(0, 0.65, settleBrief),
      );
      cardBudget.rotation.set(lerp(0, 0.18, liftB) * (1 - settleBrief), lerp(0.04, -0.08, liftB), 0);

      const filAlpha = lift * (1 - smooth(0.72, 0.82, p)) * 0.85;
      setFil(filForm, reqPaper.position.x - 0.6, 0.06, reqPaper.position.z - 0.22, cardForm.position.x, cardForm.position.y, cardForm.position.z, filAlpha);
      setFil(filBudget, reqPaper.position.x + 0.4, 0.06, reqPaper.position.z + 0.02, cardBudget.position.x, cardBudget.position.y, cardBudget.position.z, filAlpha);

      const trayMove = smooth(0.41, 0.52, p);
      cardSeo.visible = p > 0.39;
      cardSeo.position.set(lerp(0.3, 2.55, trayMove), lerp(0.45, 0.095, trayMove), lerp(-0.5, 1.0, trayMove));
      cardSeo.rotation.set(0, lerp(-0.18, 0.06, trayMove), 0);

      const stampDrop = Math.sin(smooth(0.5, 0.58, p) * Math.PI);
      stampGroup.visible = p > 0.45 && p < 0.72;
      stampGroup.position.set(2.55, 0.9 - stampDrop * 0.76, 1.0);

      // Chapter 4 (0.58..0.76): conflict cards + crimson pin + taut crimson cords
      const confIn = smooth(0.57, 0.7, p);
      const confOut = smooth(0.78, 0.88, p);
      cardConfA.visible = p > 0.56 && confOut < 0.99;
      cardConfB.visible = p > 0.56 && confOut < 0.99;
      cardConfA.position.set(lerp(-0.6, -1.65, confIn), lerp(0.08, 0.96, confIn) * (1 - confOut * 0.6), lerp(-0.3, -0.75, confIn));
      cardConfB.position.set(lerp(-0.3, 1.45, confIn), lerp(0.08, 0.92, confIn) * (1 - confOut * 0.6), lerp(0.05, -0.72, confIn));
      cardConfA.rotation.set(0.24 * confIn, 0.22 * confIn, 0);
      cardConfB.rotation.set(0.22 * confIn, -0.22 * confIn, 0);

      pinGroup.visible = p > 0.62 && p < 0.82;
      const pinDrop = smooth(0.62, 0.69, p);
      pinGroup.position.set(-0.1, lerp(1.5, 0.04, pinDrop), -0.72);

      const confCordAlpha = smooth(0.66, 0.72, p) * (1 - confOut) * 0.95;
      setFil(filConfA, -0.1, 0.42, -0.72, cardConfA.position.x + 0.55, cardConfA.position.y, cardConfA.position.z, confCordAlpha);
      setFil(filConfB, -0.1, 0.42, -0.72, cardConfB.position.x - 0.55, cardConfB.position.y, cardConfB.position.z, confCordAlpha);

      // Chapter 5 (0.76..1.00): Final Brief slides in + TBC stamps + readiness counter ticks 14 -> 28 -> 46
      const briefIn = smooth(0.75, 0.9, p);
      briefFolio.visible = p > 0.74;
      briefFolio.position.set(lerp(5.2, 0.95, briefIn), 0.048, 0.1);
      briefFolio.rotation.set(0, lerp(-0.18, -0.02, briefIn), 0);

      const tbcStep = smooth(0.84, 0.94, p);
      const scoreVal = briefIn < 0.3 ? 14 : tbcStep < 0.5 ? 28 : 46;
      const briefKey = `${scoreVal}-${tbcStep.toFixed(1)}`;
      if (briefKey !== lastBriefKey) {
        lastBriefKey = briefKey;
        drawBriefTexture(briefCanvas, scoreVal, tbcStep);
        briefTex.needsUpdate = true;
      }

      // Dust gentle drift
      dust.position.y = Math.sin(t * 0.35) * 0.08;

      // Camera choreography across 5 chapters
      let cx = 0.2, cy = 4.2, cz = 5.8;
      let lx = 0.0, ly = 0.1, lz = 0.05;
      if (p < 0.18) {
        const k = smooth(0, 0.18, p);
        cx = lerp(0.5, -0.45, k); cy = lerp(4.7, 3.65, k); cz = lerp(6.6, 4.9, k);
        lx = lerp(0, -0.5, k);
      } else if (p < 0.36) {
        const k = smooth(0.18, 0.36, p);
        cx = lerp(-0.45, -0.7, k); cy = lerp(3.65, 3.35, k); cz = lerp(4.9, 4.35, k);
        lx = -0.55; lz = 0.25;
      } else if (p < 0.58) {
        const k = smooth(0.36, 0.58, p);
        cx = lerp(-0.7, 1.35, k); cy = lerp(3.35, 3.2, k); cz = lerp(4.35, 4.85, k);
        lx = lerp(-0.55, 1.15, k); lz = 0.05;
      } else if (p < 0.76) {
        const k = smooth(0.58, 0.76, p);
        cx = lerp(1.35, -0.1, k); cy = lerp(3.2, 3.0, k); cz = lerp(4.85, 4.75, k);
        lx = lerp(1.15, -0.1, k); lz = -0.55;
      } else {
        const k = smooth(0.76, 1.0, p);
        cx = lerp(-0.1, 0.35, k); cy = lerp(3.0, 4.35, k); cz = lerp(4.75, 6.25, k);
        lx = lerp(-0.1, 0.55, k); lz = 0.1;
      }

      if (!dragging) {
        view.yaw = lerp(view.yaw, 0, 0.08);
        view.pitch = lerp(view.pitch, 0, 0.08);
      }

      camera.position.set(cx + view.px * 1.4 + Math.sin(view.yaw) * 1.8, cy - view.py * 0.7 + Math.sin(view.pitch) * 1.1, cz);
      camera.lookAt(lx, ly, lz);
    };

    // Main loop — paused completely off-screen or when tab is hidden
    let currentP = 0;
    let inView = false;
    let rafId = 0;
    const clock = new THREE.Clock();
    const watch = { n: 0, sum: 0, done: false };

    const tick = () => {
      if (!inView || document.hidden) {
        rafId = 0;
        return;
      }
      const t0 = performance.now();
      rafId = requestAnimationFrame(tick);

      const targetP = clamp01((window.scrollY - sectionTopDoc) / sectionTotalScroll);
      currentP = lerp(currentP, targetP, 0.11);
      peekAmt = lerp(peekAmt, peekRef.current ? 1 : 0, 0.18);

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

      // Frame-time watchdog (frames 15..100): downgrade DPR to 1 if slow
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
      if (!rafId && inView && !document.hidden) rafId = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      if (inView) startLoop();
      else if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    }, { rootMargin: '120px 0px' });
    io.observe(section);

    const onVis = () => { if (!document.hidden) startLoop(); };
    document.addEventListener('visibilitychange', onVis);

    // Initial synchronous draw so frame 1 is never blank
    applyTimeline(0, 0);
    renderer.render(scene, camera);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      io.disconnect();
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', syncSectionMetrics);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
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

  // Accessible static storyboard when prefers-reduced-motion or WebGL unavailable
  if (staticFallback) {
    return (
      <section id="desk-story" aria-labelledby="desk-static-h" className="mt-16 py-14 text-[#f3eadb]" style={{ backgroundColor: '#140f0b' }}>
        <div className="mx-auto max-w-5xl px-3 sm:px-6">
          <p className="text-xs font-semibold" style={{ color: '#e5b869' }}>How the verification engine works</p>
          <h2 id="desk-static-h" className="font-display mt-1 text-3xl font-normal text-[#fdfaf4] sm:text-4xl">
            Five steps from messy message to verified brief.
          </h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
      className="relative mt-16 h-[440dvh] overflow-x-clip sm:h-[520dvh]"
      style={{ backgroundColor: '#140f0b' }}
    >
      {/* Top & bottom brass framing rules */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px" style={{ backgroundColor: '#c8a15a', opacity: 0.45 }} />

      <div className="sticky top-0 h-[100dvh] overflow-hidden" style={{ backgroundColor: '#140f0b' }}>
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 block size-full"
          style={{ width: '100%', height: '100%', touchAction: 'pan-y', cursor: 'grab' }}
        />

        {/* Subtle editorial scrim for guaranteed caption legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'linear-gradient(90deg, rgba(20,15,11,0.82) 0%, rgba(20,15,11,0.34) 34%, rgba(20,15,11,0) 56%), linear-gradient(0deg, rgba(20,15,11,0.88) 0%, rgba(20,15,11,0) 34%)',
          }}
        />

        {/* Real HTML Chapter Caption (screen-reader readable) */}
        <div className="pointer-events-none absolute inset-x-4 bottom-32 z-10 max-w-md sm:inset-x-auto sm:bottom-auto sm:left-8 sm:top-1/2 sm:-translate-y-1/2 lg:left-14">
          <div className="pointer-events-auto rounded-2xl border p-4 sm:border-0 sm:bg-transparent sm:p-0" style={{ borderColor: '#3d3126', backgroundColor: 'rgba(20, 15, 11, 0.86)' }}>
            <p className="font-mono-code tabular-nums text-xs font-semibold" style={{ color: '#e5b869' }}>
              {current.num} / 05 · {current.label}
            </p>
            <h2 className="font-display text-balance mt-2 text-2xl font-normal leading-tight text-[#fdfaf4] sm:text-4xl">
              {current.title}
            </h2>
            <p className="text-pretty mt-2.5 text-sm leading-relaxed text-[#d9cfbf] sm:text-base">
              {current.body}
            </p>
            {current.cta && (
              <button
                type="button"
                onClick={() => onFocusComposer?.()}
                className="btn-tactile mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
                style={{ backgroundColor: '#e5b869', color: '#171411' }}
              >
                <ArrowUp className="size-4" aria-hidden="true" />
                {current.cta}
              </button>
            )}
          </div>
        </div>

        {/* Bottom Chapter Step Bar + Interactive Desk Controls (all native 44px buttons) */}
        <div className="absolute inset-x-0 bottom-3 z-20 mx-auto flex max-w-5xl flex-col items-center gap-2 px-3 sm:bottom-5">
          {/* Interactive Tools Row */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                const idx = inspected ? (INSPECT_CARDS.findIndex((c) => c.id === inspected.id) + 1) % INSPECT_CARDS.length : 0;
                setInspected(INSPECT_CARDS[idx]);
              }}
              className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium text-[#f3eadb]"
              style={{ borderColor: 'rgba(229,184,105,0.45)', backgroundColor: 'rgba(23,20,17,0.88)' }}
            >
              <Search className="size-3.5" style={{ color: '#e5b869' }} aria-hidden="true" />
              Inspect card
            </button>

            <button
              type="button"
              disabled={!canPeek}
              aria-label="Hold to peek under the redaction strips"
              onPointerDown={() => setPeeking(true)}
              onPointerUp={() => setPeeking(false)}
              onPointerLeave={() => setPeeking(false)}
              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') setPeeking(true); }}
              onKeyUp={() => setPeeking(false)}
              className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium text-[#f3eadb] disabled:opacity-40"
              style={{ borderColor: peeking ? '#e5b869' : 'rgba(229,184,105,0.45)', backgroundColor: peeking ? '#3a2a1d' : 'rgba(23,20,17,0.88)' }}
            >
              <Eye className="size-3.5" style={{ color: '#e5b869' }} aria-hidden="true" />
              {peeking ? 'Showing contact' : 'Hold to peek'}
            </button>

            <button
              type="button"
              aria-pressed={lampOn}
              onClick={() => setLampOn((v) => !v)}
              className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium text-[#f3eadb]"
              style={{ borderColor: lampOn ? '#e5b869' : '#4a3d31', backgroundColor: 'rgba(23,20,17,0.88)' }}
            >
              <LampDesk className="size-3.5" style={{ color: lampOn ? '#e5b869' : '#8b7e6b' }} aria-hidden="true" />
              {lampOn ? 'Lamp on' : 'Lamp off'}
            </button>
          </div>

          {/* 5 Chapter Jump Pills */}
          <nav
            aria-label="Walkthrough chapters"
            className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full border p-1"
            style={{ borderColor: 'rgba(229,184,105,0.32)', backgroundColor: 'rgba(23,20,17,0.88)' }}
          >
            {CHAPTERS.map((c, idx) => {
              const active = idx === chapter;
              return (
                <button
                  key={c.num}
                  type="button"
                  aria-current={active ? 'step' : undefined}
                  onClick={() => jumpToProgress(c.at)}
                  className="btn-tactile font-mono-code inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium"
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

        {/* 3D Card Provenance Inspector Popover */}
        {inspected && (
          <div
            role="dialog"
            aria-label="Card quote provenance"
            className="absolute right-3 top-20 z-30 w-[min(320px,calc(100%-24px))] rounded-2xl border p-4 text-[#f3eadb] shadow-2xl sm:right-8"
            style={{ backgroundColor: '#1f1812', borderColor: '#c8a15a' }}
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
                className="btn-tactile inline-flex size-9 items-center justify-center rounded-lg border text-[#d7cbb7]"
                style={{ borderColor: '#3d3126' }}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="font-display mt-2.5 text-xl text-[#fdfaf4]">&ldquo;{inspected.quote}&rdquo;</p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#c2b6a2]">{inspected.note}</p>
          </div>
        )}

        {/* Bottom 2px brass timeline bar (compositor-only scaleX) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5" style={{ backgroundColor: 'rgba(229,184,105,0.2)' }}>
          <div
            ref={progressFillRef}
            className="h-full origin-left"
            style={{ backgroundColor: '#e5b869', transform: 'scaleX(0)' }}
          />
        </div>
      </div>
    </section>
  );
}
