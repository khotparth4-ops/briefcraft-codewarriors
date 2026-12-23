import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const CHAPTERS = [
  {
    num: '01',
    tag: 'Request arrives',
    headline: 'A messy WhatsApp note lands on the desk.',
    body: 'Paste a chat, email, call transcript, voice note, or slide deck (20–20,000 chars). BriefReady keeps the client’s exact characters untouched as the single source of truth.',
    badge: 'Source preserved verbatim',
    camPos: [0, 3.7, 5.2],
    camLook: [0, 0.15, 0],
  },
  {
    num: '02',
    tag: 'PII is masked',
    headline: 'Private details disappear before AI ever sees a word.',
    body: 'Emails, Indian phone numbers, Aadhaar, PAN, GSTIN, UPI IDs, card numbers, and secrets become numbered placeholders while budgets (₹60,000) and dates stay intact.',
    badge: 'Zero PII sent to model',
    camPos: [-1.85, 3.15, 4.35],
    camLook: [-0.35, 0.2, 0.1],
  },
  {
    num: '03',
    tag: 'No quote, no confirmation',
    headline: 'Code verifies every quote by exact character offset.',
    body: 'AI proposes; deterministic code decides. If a claimed quote is not verbatim in the client’s message, it is automatically downgraded to Needs Review — never added to the brief.',
    badge: '0% unsupported confirmations',
    camPos: [1.65, 2.95, 4.15],
    camLook: [0.35, 0.55, 0.0],
  },
  {
    num: '04',
    tag: 'Rule guards run',
    headline: 'Hinglish traps, conflicts, terms, and festival dates get caught.',
    body: 'Deterministic guards flag vague words ("jaldi", "modern"), hold contradictions open ("4 pages" vs "8 pages"), draft Terms Guard pushback, and resolve Indian festival dates like Diwali.',
    badge: 'English · Hindi · Hinglish',
    camPos: [-1.45, 3.25, 4.0],
    camLook: [-0.2, 0.3, -0.25],
  },
  {
    num: '05',
    tag: 'Editable brief out',
    headline: 'Only confirmed facts lock in. Open items stay TO BE CONFIRMED.',
    body: 'Export a clean brief PDF, share a zero-storage read-only client link, copy a synced developer build prompt, or compare follow-up client replies with explicit Accept / Reject controls.',
    badge: 'Zero server retention',
    camPos: [0.15, 2.75, 4.25],
    camLook: [0.1, 0.65, 0.25],
  },
];

function makeCardTexture({ header, lines, accent = '#8a5a12', bg = '#fdfaf4', ink = '#191612' }) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#d4c8b4';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, canvas.width, 14);

  ctx.fillStyle = accent;
  ctx.font = 'bold 20px monospace';
  ctx.fillText(header, 26, 52);

  ctx.fillStyle = ink;
  ctx.font = '24px Georgia, serif';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 26, 102 + idx * 42);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Full-bleed dark walnut Scroll-Scrubbed 3D Drafting Desk (Concept C winning scroll choreography).
 * - Uses IntersectionObserver to pause GPU rendering completely off-screen.
 * - Tracks scroll chapters cleanly without per-frame React state thrashing.
 * - Falls back gracefully to a static editorial storyboard under prefers-reduced-motion or no WebGL.
 */
export function ScrollDeskStory() {
  const sectionRef = useRef(null);
  const canvasHostRef = useRef(null);
  const chapterRefs = useRef([]);
  const activeRef = useRef(0);
  const [activeChapter, setActiveChapter] = useState(0);
  const [fallbackReason, setFallbackReason] = useState('');

  activeRef.current = activeChapter;

  // Observe which narrative chapter card is centered in the viewport as the user scrolls
  useEffect(() => {
    const nodes = chapterRefs.current.filter(Boolean);
    if (!nodes.length || typeof IntersectionObserver !== 'function') return undefined;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.dataset.chapterIndex || 0);
            setActiveChapter(idx);
          }
        }
      },
      { rootMargin: '-32% 0px -42% 0px', threshold: 0.05 },
    );

    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);

  // Three.js walnut desk scene — paused off-screen via IntersectionObserver
  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setFallbackReason('Reduced motion is enabled — showing static verification storyboard.');
      return undefined;
    }

    const host = canvasHostRef.current;
    if (!host) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
    } catch {
      setFallbackReason('WebGL unavailable on this browser — showing static storyboard.');
      return undefined;
    }

    const width = Math.max(240, host.clientWidth);
    const height = Math.max(240, host.clientHeight);
    renderer.setClearColor(0x140f0b, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x140f0b, 0.055);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 45);
    camera.position.set(...CHAPTERS[0].camPos);

    // Warm drafting lamp lighting
    scene.add(new THREE.AmbientLight(0xfff1dc, 0.85));

    const keyLight = new THREE.DirectionalLight(0xffe8c2, 1.45);
    keyLight.position.set(3.2, 6.2, 3.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const brassRim = new THREE.PointLight(0xe5b869, 0.9, 14);
    brassRim.position.set(-3.4, 2.8, -1.8);
    scene.add(brassRim);

    // Walnut drafting desk + brass edge trim
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(11, 0.34, 6.8),
      new THREE.MeshStandardMaterial({ color: 0x4b2f1c, roughness: 0.72, metalness: 0.06 }),
    );
    desk.position.y = -0.17;
    desk.receiveShadow = true;
    scene.add(desk);

    const brassRule = new THREE.Mesh(
      new THREE.BoxGeometry(7.0, 0.04, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xc8a15a, roughness: 0.28, metalness: 0.75 }),
    );
    brassRule.position.set(0, 0.025, 2.15);
    brassRule.castShadow = true;
    scene.add(brassRule);

    const blotter = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.025, 4.1),
      new THREE.MeshStandardMaterial({ color: 0x221b15, roughness: 0.9 }),
    );
    blotter.position.y = 0.012;
    blotter.receiveShadow = true;
    scene.add(blotter);

    // Client request paper
    const reqPaper = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 0.032, 1.68),
      new THREE.MeshStandardMaterial({
        map: makeCardTexture({
          header: 'CLIENT REQUEST · WHATSAPP',
          lines: [
            '"Need a 4-page bakery site',
            'before Diwali · Rs 60,000"',
            'Call: +91 98220 44556',
            '"Unlimited revisions · jaldi"',
          ],
          accent: '#8a5a12',
        }),
        roughness: 0.58,
      }),
    );
    reqPaper.position.set(-0.9, 0.055, 0.25);
    reqPaper.rotation.y = 0.07;
    reqPaper.castShadow = true;
    reqPaper.receiveShadow = true;
    scene.add(reqPaper);

    // PII redaction brass-trimmed bars
    const piiGroup = new THREE.Group();
    const maskMat = new THREE.MeshStandardMaterial({ color: 0x16120e, roughness: 0.35, metalness: 0.3 });
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.055, 0.2), maskMat);
    m1.position.set(-0.98, 0.14, 0.42);
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.14), new THREE.MeshStandardMaterial({ color: 0xc8a15a, roughness: 0.25, metalness: 0.8 }));
    m2.position.set(-0.98, 0.17, 0.42);
    piiGroup.add(m1, m2);
    scene.add(piiGroup);

    // Verified vs Downgraded proof cards
    const verifiedCard = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.03, 1.0),
      new THREE.MeshStandardMaterial({
        map: makeCardTexture({
          header: 'QUOTE VERIFIED · CONFIRMED',
          lines: ['"4-page bakery site"', 'Exact offset: 7..25', 'Locked into brief'],
          accent: '#1f702b',
          bg: '#eef9ec',
        }),
        roughness: 0.5,
      }),
    );
    verifiedCard.position.set(1.25, 0.2, -0.35);
    verifiedCard.castShadow = true;
    scene.add(verifiedCard);

    const reviewCard = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.03, 0.94),
      new THREE.MeshStandardMaterial({
        map: makeCardTexture({
          header: 'NO QUOTE · NEEDS REVIEW',
          lines: ['Claimed: "SEO setup"', 'Not found verbatim', 'Downgraded by code'],
          accent: '#7430a3',
          bg: '#f5ebfc',
        }),
        roughness: 0.5,
      }),
    );
    reviewCard.position.set(1.85, 0.12, 0.88);
    reviewCard.rotation.y = -0.2;
    reviewCard.castShadow = true;
    scene.add(reviewCard);

    // Deterministic guard seals (vague, conflict/terms, festival date)
    const guardGroup = new THREE.Group();
    [
      { color: 0xd97706, x: -1.8, z: -0.92 },
      { color: 0xb91c1c, x: -1.1, z: -1.04 },
      { color: 0xc8a15a, x: -0.4, z: -0.92 },
    ].forEach(({ color, x, z }) => {
      const seal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.27, 0.09, 28),
        new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.25 }),
      );
      seal.position.set(x, 0.1, z);
      seal.castShadow = true;
      guardGroup.add(seal);
    });
    scene.add(guardGroup);

    // Final brief dossier
    const briefCard = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, 0.04, 1.56),
      new THREE.MeshStandardMaterial({
        map: makeCardTexture({
          header: 'FINAL BRIEF · ZERO ASSUMPTIONS',
          lines: [
            'Confirmed: Bakery site · Rs 60,000',
            'Launch date: TO BE CONFIRMED',
            'Revisions: Terms Guard reply ready',
            'Share link · PDF · Build prompt',
          ],
          accent: '#1f702b',
          bg: '#fdfaf4',
        }),
        roughness: 0.45,
      }),
    );
    briefCard.position.set(0.12, 0.08, 0.35);
    briefCard.castShadow = true;
    scene.add(briefCard);

    // Pointer subtle parallax
    let px = 0;
    let py = 0;
    const onPointer = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      px = ((e.clientX - rect.left) / rect.width - 0.5) * 0.5;
      py = ((e.clientY - rect.top) / rect.height - 0.5) * 0.28;
    };
    renderer.domElement.addEventListener('pointermove', onPointer);

    const onResize = () => {
      if (!host) return;
      const w = Math.max(240, host.clientWidth);
      const h = Math.max(240, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;
    ro?.observe(host);

    const targetPos = new THREE.Vector3(...CHAPTERS[0].camPos);
    const targetLook = new THREE.Vector3(...CHAPTERS[0].camLook);
    const currentLook = new THREE.Vector3(...CHAPTERS[0].camLook);
    const clock = new THREE.Clock();

    let rafId = 0;
    let visible = true;

    const renderLoop = () => {
      if (!visible) return;
      rafId = requestAnimationFrame(renderLoop);
      const t = clock.getElapsedTime();
      const idx = activeRef.current;
      const ch = CHAPTERS[idx] || CHAPTERS[0];

      targetPos.set(ch.camPos[0] + px, ch.camPos[1] - py * 0.35, ch.camPos[2]);
      targetLook.set(...ch.camLook);

      camera.position.lerp(targetPos, 0.075);
      currentLook.lerp(targetLook, 0.075);
      camera.lookAt(currentLook);

      piiGroup.visible = idx >= 1;
      piiGroup.position.y = THREE.MathUtils.lerp(piiGroup.position.y, idx === 1 ? 0.1 + Math.sin(t * 2.4) * 0.02 : 0.0, 0.1);

      verifiedCard.position.y = THREE.MathUtils.lerp(verifiedCard.position.y, idx === 2 ? 0.92 + Math.sin(t * 2) * 0.045 : idx > 2 ? 0.42 : 0.08, 0.08);
      verifiedCard.rotation.x = THREE.MathUtils.lerp(verifiedCard.rotation.x, idx === 2 ? 0.38 : 0.04, 0.08);
      reviewCard.position.y = THREE.MathUtils.lerp(reviewCard.position.y, idx === 2 ? 0.48 : 0.08, 0.08);

      guardGroup.children.forEach((seal, i) => {
        seal.position.y = THREE.MathUtils.lerp(seal.position.y, idx === 3 ? 0.36 + Math.sin(t * 2.8 + i) * 0.055 : 0.09, 0.1);
      });

      briefCard.visible = idx === 4;
      if (idx === 4) {
        briefCard.position.y = THREE.MathUtils.lerp(briefCard.position.y, 0.96 + Math.sin(t * 1.8) * 0.04, 0.08);
        briefCard.rotation.x = THREE.MathUtils.lerp(briefCard.rotation.x, 0.48, 0.08);
      } else {
        briefCard.position.y = 0.08;
        briefCard.rotation.x = 0;
      }

      renderer.render(scene, camera);
    };

    const visIo = new IntersectionObserver(
      ([entry]) => {
        const nextVis = Boolean(entry?.isIntersecting);
        if (nextVis && !visible) {
          visible = true;
          renderLoop();
        } else if (!nextVis) {
          visible = false;
          cancelAnimationFrame(rafId);
        }
      },
      { rootMargin: '120px 0px' },
    );
    if (sectionRef.current) visIo.observe(sectionRef.current);

    renderLoop();

    return () => {
      visible = false;
      cancelAnimationFrame(rafId);
      visIo.disconnect();
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointer);
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (obj.material.map) obj.material.map.dispose();
          obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  const current = CHAPTERS[activeChapter] || CHAPTERS[0];

  return (
    <section
      ref={sectionRef}
      id="desk-story"
      aria-labelledby="desk-story-heading"
      className="relative mt-16 overflow-x-clip py-14 text-[#f3eadb]"
      style={{ backgroundColor: '#140f0b' }}
    >
      {/* Top & bottom brass framing hairlines */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px" style={{ backgroundColor: '#c8a15a', opacity: 0.45 }} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px" style={{ backgroundColor: '#c8a15a', opacity: 0.45 }} />

      <div className="mx-auto max-w-6xl px-3 sm:px-6">
        <div className="max-w-2xl">
          <p className="font-mono-code text-xs uppercase" style={{ color: '#e5b869' }}>
            Scroll-driven verification desk
          </p>
          <h2 id="desk-story-heading" className="font-display text-balance mt-1.5 text-3xl font-normal leading-tight text-[#fdfaf4] sm:text-5xl">
            How code inspects every word before you quote.
          </h2>
        </div>

        {/* Sticky 3D Stage (left) + Scrolling Editorial Chapters (right) */}
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start">
          {/* Sticky 3D Walnut Stage */}
          <div className="min-w-0 lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-2xl border" style={{ borderColor: '#3d3126', backgroundColor: '#1a140f' }}>
              {fallbackReason ? (
                <div className="p-6 sm:p-8">
                  <p className="font-mono-code text-xs uppercase" style={{ color: '#e5b869' }}>
                    Step {current.num} / 05 · {current.tag}
                  </p>
                  <p className="font-display mt-2 text-2xl text-[#fdfaf4]">{current.headline}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[#c2b6a2]">{current.body}</p>
                  <p className="mt-3 text-xs text-[#a3967f]">{fallbackReason}</p>
                </div>
              ) : (
                <div ref={canvasHostRef} className="h-72 w-full sm:h-96" aria-hidden="true" />
              )}

              {/* Bottom chapter scrubber strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3" style={{ borderColor: '#3d3126', backgroundColor: '#1d1610' }}>
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Verification steps">
                  {CHAPTERS.map((ch, idx) => {
                    const isAct = idx === activeChapter;
                    return (
                      <button
                        key={ch.num}
                        type="button"
                        role="tab"
                        aria-selected={isAct}
                        onClick={() => {
                          setActiveChapter(idx);
                          chapterRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }}
                        className="btn-tactile font-mono-code tabular-nums min-h-9 rounded-full px-2.5 text-xs font-semibold"
                        style={{
                          backgroundColor: isAct ? '#e5b869' : '#2a2018',
                          color: isAct ? '#171411' : '#c2b6a2',
                        }}
                      >
                        {ch.num}
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono-code text-[11px] uppercase" style={{ color: '#e5b869' }}>
                  {current.badge}
                </span>
              </div>
            </div>
          </div>

          {/* Scrolling Narrative Cards ("Anatomy of a Verification") */}
          <ol className="min-w-0 space-y-4 lg:space-y-6">
            {CHAPTERS.map((ch, idx) => {
              const isAct = idx === activeChapter;
              return (
                <li
                  key={ch.num}
                  ref={(el) => { chapterRefs.current[idx] = el; }}
                  data-chapter-index={idx}
                  onClick={() => setActiveChapter(idx)}
                  className="cursor-pointer rounded-2xl border p-5 transition-colors sm:p-6"
                  style={{
                    backgroundColor: isAct ? '#231b14' : '#1a140f',
                    borderColor: isAct ? '#e5b869' : '#352a21',
                    opacity: isAct ? 1 : 0.72,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-code tabular-nums text-xs font-semibold" style={{ color: '#e5b869' }}>
                      {ch.num} / 05 · {ch.tag}
                    </span>
                    <span className="rounded-full border px-2 py-0.5 text-[11px]" style={{ borderColor: '#4a3b2c', color: '#d7c8b0' }}>
                      {ch.badge}
                    </span>
                  </div>
                  <h3 className="font-display mt-2 text-xl font-normal leading-snug text-[#fdfaf4] sm:text-2xl">
                    {ch.headline}
                  </h3>
                  <p className="text-pretty mt-2 text-sm leading-relaxed text-[#c2b6a2]">
                    {ch.body}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
