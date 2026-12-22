import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const STEP_CAMERA = [
  { pos: [0, 3.6, 5.2], look: [0, 0.2, 0] },       // 01 Request arrives
  { pos: [-1.8, 3.1, 4.4], look: [-0.2, 0.25, 0] }, // 02 PII is masked
  { pos: [1.6, 2.9, 4.2], look: [0.3, 0.55, 0] },   // 03 No quote, no confirmation
  { pos: [-1.4, 3.3, 4.0], look: [0, 0.35, -0.2] }, // 04 Rule guards run
  { pos: [0.2, 2.7, 4.3], look: [0.1, 0.65, 0.2] }, // 05 Editable brief out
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
 * Procedural Three.js 3D desk walkthrough visualizing BriefReady's 5-step verification pipeline.
 * Respects prefers-reduced-motion and falls back cleanly if WebGL is unavailable.
 */
export function DeskWalkthrough3D({ activeStep, steps }) {
  const mountRef = useRef(null);
  const stepRef = useRef(activeStep);
  const [fallbackReason, setFallbackReason] = useState('');

  stepRef.current = activeStep;

  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setFallbackReason('Reduced motion enabled — showing calm static diagram.');
      return undefined;
    }

    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      setFallbackReason('3D preview unavailable on this device — showing static overview.');
      return undefined;
    }

    const width = Math.max(280, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(0, 3.6, 5.2);

    // Warm editorial studio lighting
    const ambient = new THREE.AmbientLight(0xfff5e4, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
    keyLight.position.set(3.5, 6.0, 4.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xe5b869, 0.6, 12);
    rimLight.position.set(-3.5, 2.5, -2.0);
    scene.add(rimLight);

    // Procedural walnut desk surface
    const deskGeo = new THREE.BoxGeometry(10, 0.3, 6.2);
    const deskMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.72, metalness: 0.05 });
    const desk = new THREE.Mesh(deskGeo, deskMat);
    desk.position.y = -0.15;
    desk.receiveShadow = true;
    scene.add(desk);

    // Desk blotter mat
    const matGeo = new THREE.BoxGeometry(6.8, 0.03, 4.2);
    const matMat = new THREE.MeshStandardMaterial({ color: 0x2b241d, roughness: 0.88 });
    const blotter = new THREE.Mesh(matGeo, matMat);
    blotter.position.y = 0.015;
    blotter.receiveShadow = true;
    scene.add(blotter);

    // 1. Main Client Request Paper
    const reqTex = makeCardTexture({
      header: 'CLIENT REQUEST · WHATSAPP',
      lines: [
        '"Need a 5-page bakery site',
        'before Diwali · Rs 60,000"',
        'Email: [MASKED]  Phone: [MASKED]',
        '"Make it modern & quick"',
      ],
      accent: '#8a5a12',
    });
    const paperGeo = new THREE.BoxGeometry(2.5, 0.035, 1.65);
    const paperMat = new THREE.MeshStandardMaterial({ map: reqTex, roughness: 0.6 });
    const reqPaper = new THREE.Mesh(paperGeo, paperMat);
    reqPaper.position.set(-0.9, 0.06, 0.25);
    reqPaper.rotation.y = 0.08;
    reqPaper.castShadow = true;
    reqPaper.receiveShadow = true;
    scene.add(reqPaper);

    // 2. PII Mask Shutter Bars (Step 02)
    const piiGroup = new THREE.Group();
    const piiMat = new THREE.MeshStandardMaterial({ color: 0x191612, roughness: 0.4, metalness: 0.2 });
    const maskBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.17), piiMat);
    maskBar1.position.set(-1.32, 0.14, 0.36);
    const maskBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.17), piiMat);
    maskBar2.position.set(-0.32, 0.14, 0.36);
    piiGroup.add(maskBar1, maskBar2);
    scene.add(piiGroup);

    // 3. Verified Quote Cards (Step 03)
    const quoteCard1Tex = makeCardTexture({
      header: 'QUOTE VERIFIED · CONFIRMED',
      lines: ['"5-page bakery site"', 'Exact offset: 7..25', 'Added to brief'],
      accent: '#1d6b29',
      bg: '#eef9ec',
    });
    const quoteCard2Tex = makeCardTexture({
      header: 'NO QUOTE · NEEDS REVIEW',
      lines: ['Claimed: "SEO included"', 'Not found in request', 'Held back by code'],
      accent: '#6d2f99',
      bg: '#f5ebfc',
    });
    const verifiedCard = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.03, 0.98),
      new THREE.MeshStandardMaterial({ map: quoteCard1Tex, roughness: 0.5 }),
    );
    verifiedCard.position.set(1.25, 0.55, -0.35);
    verifiedCard.castShadow = true;
    scene.add(verifiedCard);

    const rejectedCard = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.03, 0.92),
      new THREE.MeshStandardMaterial({ map: quoteCard2Tex, roughness: 0.5 }),
    );
    rejectedCard.position.set(1.8, 0.25, 0.85);
    rejectedCard.rotation.y = -0.22;
    rejectedCard.castShadow = true;
    scene.add(rejectedCard);

    // 4. Deterministic Guard Badges (Step 04)
    const guardGroup = new THREE.Group();
    const makeBadge = (color, x, z) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.08, 24),
        new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.15 }),
      );
      m.position.set(x, 0.12, z);
      m.castShadow = true;
      return m;
    };
    guardGroup.add(
      makeBadge(0xd97706, -1.75, -0.85), // Vague word guard
      makeBadge(0xb91c1c, -1.1, -0.95),  // Terms & conflict guard
      makeBadge(0x8a5a12, -0.45, -0.85), // Festival date resolver
    );
    scene.add(guardGroup);

    // 5. Final Editable Brief Card (Step 05)
    const briefTex = makeCardTexture({
      header: 'FINAL BRIEF · ZERO ASSUMPTIONS',
      lines: [
        'Confirmed: 5-page site · Rs 60,000',
        'Launch date: TO BE CONFIRMED',
        'Design style: TO BE CONFIRMED',
        'Ready to share or export PDF',
      ],
      accent: '#1d6b29',
      bg: '#fdfaf4',
    });
    const briefCard = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.04, 1.5),
      new THREE.MeshStandardMaterial({ map: briefTex, roughness: 0.48 }),
    );
    briefCard.position.set(0.15, 0.12, 0.35);
    briefCard.castShadow = true;
    scene.add(briefCard);

    // Pointer parallax offset
    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.6;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.3;
    };
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(280, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const targetPos = new THREE.Vector3(...STEP_CAMERA[0].pos);
    const targetLook = new THREE.Vector3(...STEP_CAMERA[0].look);
    const currentLook = new THREE.Vector3(...STEP_CAMERA[0].look);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const s = stepRef.current;
      const cfg = STEP_CAMERA[s] || STEP_CAMERA[0];

      targetPos.set(cfg.pos[0] + pointerX, cfg.pos[1] - pointerY * 0.4, cfg.pos[2]);
      targetLook.set(cfg.look[0], cfg.look[1], cfg.look[2]);

      camera.position.lerp(targetPos, 0.07);
      currentLook.lerp(targetLook, 0.07);
      camera.lookAt(currentLook);

      // Step-specific motion choreography
      piiGroup.visible = s >= 1;
      piiGroup.position.y = THREE.MathUtils.lerp(piiGroup.position.y, s === 1 ? 0.08 + Math.sin(t * 2.5) * 0.025 : 0, 0.1);

      verifiedCard.position.y = THREE.MathUtils.lerp(
        verifiedCard.position.y,
        s === 2 ? 0.85 + Math.sin(t * 2.2) * 0.05 : s > 2 ? 0.42 : 0.1,
        0.08,
      );
      verifiedCard.rotation.x = THREE.MathUtils.lerp(verifiedCard.rotation.x, s === 2 ? 0.35 : 0.05, 0.08);
      rejectedCard.position.y = THREE.MathUtils.lerp(rejectedCard.position.y, s === 2 ? 0.45 : 0.08, 0.08);

      guardGroup.children.forEach((b, idx) => {
        const lift = s === 3 ? 0.32 + Math.sin(t * 3 + idx * 1.1) * 0.06 : 0.08;
        b.position.y = THREE.MathUtils.lerp(b.position.y, lift, 0.1);
      });

      briefCard.visible = s === 4;
      if (s === 4) {
        briefCard.position.y = THREE.MathUtils.lerp(briefCard.position.y, 0.92 + Math.sin(t * 1.8) * 0.04, 0.08);
        briefCard.rotation.x = THREE.MathUtils.lerp(briefCard.rotation.x, 0.48, 0.08);
      } else {
        briefCard.position.y = 0.08;
        briefCard.rotation.x = 0;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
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

  const current = steps[activeStep] || steps[0];

  if (fallbackReason) {
    return (
      <div
        className="mt-4 rounded-2xl border p-5"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <p className="font-mono-code text-[11px] uppercase" style={{ color: 'var(--accent)' }}>
          Step {current.num} of 05 · {current.title}
        </p>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
          {current.desc}
        </p>
        <p className="mt-2 text-xs" style={{ color: 'var(--faint)' }}>{fallbackReason}</p>
      </div>
    );
  }

  return (
    <div
      className="relative mt-4 overflow-hidden rounded-2xl border"
      style={{ backgroundColor: '#1e1610', borderColor: 'var(--line)' }}
    >
      <div ref={mountRef} className="h-64 w-full sm:h-72" aria-label={`Interactive 3D walkthrough: ${current.title}`} />
      <div
        className="border-t px-4 py-3 sm:px-5"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
      >
        <p className="font-mono-code text-xs uppercase" style={{ color: 'var(--accent)' }}>
          Step {current.num} of 05 · {current.title}
        </p>
        <p className="text-pretty mt-1 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
          {current.desc}
        </p>
      </div>
    </div>
  );
}
