import HAND from './penHand.json';

/**
 * Pen on paper. Turns a list of marks into pen strokes on a real sheet and draws any moment of it,
 * forwards or backwards: `draw(t)` is a pure function of time, so scrolling and clocks can both drive it.
 */

const pick = (glob) => Object.keys(glob).sort().map((k) => glob[k]);
const GREEN = pick(import.meta.glob('../assets/pen/green*.webp', { eager: true, import: 'default' }));
const RED = pick(import.meta.glob('../assets/pen/red*.webp', { eager: true, import: 'default' }));
const SHADE = pick(import.meta.glob('../assets/pen/shade*.webp', { eager: true, import: 'default' }));

const LAST = 11; // the last tilt frame: pen at writing angle
const INK = { dark: ['#10182f', '#263358'], red: ['#7d0f1f', '#a81b2d'], cover: ['#0c0d12', '#111319'] };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
export const glide = (t) => t * t * t * (t * (6 * t - 15) + 10);

let images;
/** Resolves once the first view and its fonts are in, so the pictures further down never slow it. */
export const afterFirstView = () => new Promise((done) => {
  const go = () => (document.fonts?.ready || Promise.resolve()).then(() => setTimeout(done, 60));
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
});

export function loadPens() {
  const load = (src) => { const i = new Image(); i.fetchPriority = 'low'; i.src = src; return i.decode().then(() => i, () => null); };
  images ||= Promise.all([GREEN, RED, SHADE].map((set) => Promise.all(set.map(load))))
    .then(([dark, red, shade]) => ([...dark, ...red, ...shade].every(Boolean) ? { dark, red, shade } : null));
  return images;
}

function random(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/* Shapes a hand makes. `k` is the size of the writing: about one line of text. */

/** A hand never closes a ring exactly: it starts high right, runs past its start and drifts outwards. */
function ring(r, k, seed) {
  const cx = r.x + r.w / 2; const cy = r.y + r.h / 2; const rx = r.w / 2 + 0.3 * k; const ry = r.h / 2 + 0.08 * k;
  const pts = [];
  for (let i = 0; i <= 110; i++) {
    const t = i / 110; const a = -0.95 - (Math.PI * 2 + 0.62) * t; const c = Math.cos(a); const s = Math.sin(a);
    const q = (Math.abs(c) ** 2.35 + Math.abs(s) ** 2.35) ** (-1 / 2.35); const g = 1 + 0.055 * t - 0.03 * Math.sin(t * 5 + seed);
    pts.push([cx + c * q * rx * g + 0.05 * k * Math.sin(t * 9 + seed * 2), cy + s * q * ry * (1 + 0.24 * t - 0.05 * Math.cos(t * 6 + seed)) + 0.03 * k * Math.sin(t * 11 + seed) - 0.05 * k * t]);
  }
  return pts;
}

/** Back and forth until nothing underneath can be read. */
function scribble(r, k, rnd) {
  const pts = []; const rows = Math.max(6, Math.round((r.h * 0.88) / (0.105 * k))); const top = r.y + r.h * 0.07;
  for (let i = 0; i <= rows; i++) {
    const y = top + (r.h * 0.88 * i) / rows; const over = () => (0.1 + rnd() * 0.22) * k;
    const a = [r.x - over(), y + (rnd() - 0.5) * 0.06 * k]; const b = [r.x + r.w + over(), y + 0.04 * k + (rnd() - 0.5) * 0.06 * k];
    const [p, q] = i % 2 ? [b, a] : [a, b];
    for (let j = 0; j <= 12; j++) pts.push([mix(p[0], q[0], j / 12), mix(p[1], q[1], j / 12) + Math.sin(j / 12 * Math.PI) * 0.03 * k]);
  }
  return pts;
}

function underline(r, k, rnd) {
  const y = r.y + r.h * 0.9; const n = 26; const dip = (rnd() - 0.3) * 0.12 * k; const a = r.x - 0.12 * k; const b = r.x + r.w + 0.18 * k; const ph = rnd() * 6;
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [mix(a, b, t), y + Math.sin(t * Math.PI) * dip + 0.022 * k * Math.sin(t * 9 + ph) - 0.05 * k * t]; });
}

function curve(a, b, c, d, k) {
  return Array.from({ length: 71 }, (_, i) => {
    const t = i / 70; const m = 1 - t; const f = (j) => m ** 3 * a[j] + 3 * m * m * t * b[j] + 3 * m * t * t * c[j] + t ** 3 * d[j];
    return [f(0) + 0.03 * k * Math.sin(t * 8), f(1)];
  });
}

function tick(x, y, k) {
  const pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([x + 0.36 * k * t, y + 0.42 * k * t ** 1.2]); }
  for (let i = 1; i <= 20; i++) { const t = i / 20; pts.push([x + 0.36 * k + 0.86 * k * t, y + 0.42 * k - 1.12 * k * t ** 0.86 - 0.08 * k * Math.sin(t * 3)]); }
  return pts;
}

/** Even steps along the path, each as wide as a nib would leave it: broad going down, fine going up, never quite even. */
function nib(pts, u, rnd, weight = 1) {
  const o = []; const st = 0.055 * u; let L = 0; let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]; const b = pts[i]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = carry;
    for (; s < d; s += st) { const t = s / d; o.push({ x: mix(a[0], b[0], t), y: mix(a[1], b[1], t), w: a[2] ? mix(a[2], b[2], t) : 0 }); }
    carry = s - d; L += d;
  }
  if (o.length < 2) { const p = pts[0]; o.length = 0; o.push({ x: p[0], y: p[1], w: p[2] || 0 }, { x: p[0] + 0.03 * u, y: p[1] + 0.03 * u, w: p[2] || 0 }); L = 0.05 * u; }
  let drift = 0;
  o.forEach((q, i) => {
    const n = o[Math.min(i + 2, o.length - 1)]; const m = o[Math.max(i - 2, 0)]; q.a = Math.atan2(n.y - m.y, n.x - m.x);
    drift = drift * 0.93 + (rnd() - 0.5) * 0.09;
    const press = q.w ? q.w * (1 + drift * 0.6) : u * 0.082 * weight * (0.7 + 0.52 * Math.abs(Math.sin(q.a - 0.62)) + drift);
    const e = Math.min(1, (i + 2) / 7); const f = Math.min(1, (o.length - i + 1) / 11);
    q.w = press * (0.62 + 0.38 * e) * (q.w ? 0.75 + 0.25 * f : 0.35 + 0.65 * f);
  });
  o.len = L;
  return o;
}

export class PenDesk {
  constructor({ sheet, ink, pen, rot = -1.3 }) {
    Object.assign(this, { sheet, ink, pen, rot: (rot * Math.PI) / 180, steps: [], covers: [], marks: {}, total: 0, done: -1 });
    this.wet = document.createElement('canvas');
  }

  /** Sizes in CSS pixels. `u` is one centimetre on the desk; `rest` is where each pen lies, measured from the sheet. */
  layout({ W, H, S, Sh, L, T, u, k = u, rest }) {
    Object.assign(this, { W, H, S, Sh, L, T, u, k, rest });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const [c, w, h] of [[this.ink, S, Sh], [this.wet, S, Sh], [this.pen, W, H]]) { c.width = Math.round(w * this.dpr); c.height = Math.round(h * this.dpr); }
    this.done = -1;
  }

  /** Where some words sit on the sheet, one box per line, with the sheet's own tilt taken out. */
  boxes(node) {
    const s = this.sheet.getBoundingClientRect(); const cx = s.left + s.width / 2; const cy = s.top + s.height / 2; const c = Math.cos(-this.rot); const n = Math.sin(-this.rot);
    return [...node.getClientRects()].filter((r) => r.width > 2).map((r) => {
      const dx = r.left + r.width / 2 - cx; const dy = r.top + r.height / 2 - cy; const h = r.height - Math.abs(n) * r.width; const w = r.width - Math.abs(n) * h;
      return { x: this.S / 2 + dx * c - dy * n - w / 2, y: this.Sh / 2 + dx * n + dy * c - h / 2, w, h };
    });
  }

  /**
   * actions: { chapter }, { wait }, { read: [[x, y]...] }, { hide: box }, { under: box }, { ring: box }, { join: [box, box] },
   * { tick: [x, y] }, { write: ['4', 'or', '8', '?'], at: [x, y], size }. Each takes `pen`: 'dark' (default) or 'red'.
   */
  plan(actions) {
    const { u, k } = this; const steps = []; const covers = []; const marks = {}; let at = 0; let held = null; let pos = null; let n = 0;
    const last = {};
    const put = (step) => { steps.push({ at, ...step }); at += step.d; };
    const lay = () => {
      if (!held) return;
      const [x, y] = this.rest[held]; const to = [x + 0.12 * u, y + 0.1 * u]; const d = 17 * u;
      steps.push({ at, d, air: 1, down: 1, pen: held, from: pos, to, lift: 1 }); at += d * 0.5; last[held] = to; held = null;
    };
    const reach = (pen, to) => {
      if (held !== pen) {
        lay();
        put({ air: 1, up: 1, pen, from: last[pen] || this.rest[pen], to, lift: 1, d: 17 * u }); held = pen;
      } else {
        const d = Math.hypot(to[0] - pos[0], to[1] - pos[1]); put({ air: 1, pen, from: pos, to, lift: clamp(d / (9 * u), 0.05, 0.8), d: Math.max(0.9 * u, d * 0.5) });
      }
      pos = to;
    };
    const stroke = (pen, pts, pace = 1, weight = 1, ink = pen) => {
      n += 1; const s = nib(pts, k, random(91 + n * 37), weight); reach(pen, [s[0].x, s[0].y]);
      put({ s, pen, ink, n, d: ((s.len / u) ** 0.82 * u * 1.25 + 0.4 * u) * pace }); const e = s[s.length - 1]; pos = [e.x, e.y];
    };
    for (const a of actions) {
      const pen = a.pen || 'dark'; const rnd = random(17 + n * 13);
      if (a.chapter) marks[a.chapter] = at;
      if (a.wait) at += a.wait * u;
      if (a.lay) lay();
      if (a.read) { reach(pen, a.read[0]); put({ air: 1, path: a.read, pen, lift: 0.22, d: a.pace * u }); pos = a.read[a.read.length - 1]; }
      if (a.hide) stroke(pen, scribble(a.hide, k, rnd), 0.58, 2.1, 'cover'), a.node && covers.push({ node: a.node, at: at - steps[steps.length - 1].d * 0.12 });
      if (a.under) stroke(pen, underline(a.under, k, rnd));
      if (a.ring) { a.ring.pts = ring(a.ring, k, 1 + n * 1.3); stroke(pen, a.ring.pts); }
      if (a.join) {
        const [p, q] = a.join; const right = (b) => Math.max(...b.pts.map((v) => v[0])); const s = [right(p), p.y + p.h * 0.62]; const e = [right(q), q.y + q.h * 0.42];
        const out = Math.max(s[0], e[0], (a.out || 0));
        // Rings far from the margin are joined directly, so the line does not run across the letter.
        const near = out - Math.min(s[0], e[0]) > 6 * k; const f = [mix(p.x, p.x + p.w, 0.6), Math.max(...p.pts.map((v) => v[1]))]; const h = [mix(q.x, q.x + q.w, 0.6), Math.min(...q.pts.map((v) => v[1]))];
        const pts = near ? curve(f, [f[0] + 0.7 * k, mix(f[1], h[1], 0.3)], [h[0] + 0.8 * k, mix(f[1], h[1], 0.7)], h, k) : curve(s, [out + 1.2 * k, s[1] + 0.5 * k], [out + 1.3 * k, e[1] - 0.8 * k], e, k); a.join.pts = pts; stroke(pen, pts);
      }
      if (a.tick) stroke(pen, tick(a.tick[0], a.tick[1], k));
      if (a.write) {
        const fs = a.size; let x = typeof a.at === 'function' ? a.at() : a.at[0]; const y0 = a.y ?? a.at[1]; const x0 = x;
        for (const g of a.write) {
          const word = HAND[g]; if (!word) continue;
          for (const s of word.s) stroke(pen, s.map((p) => [x + p[0] * fs, y0 + p[1] * fs - (x - x0) * 0.05, p[2] * fs]));
          x += (word.w + (g === 'or' ? 0.26 : /\d/.test(g) ? 0.12 : 0.1) + (a.gap && a.gap.includes(g) ? 0.2 : 0)) * fs;
        }
      }
    }
    lay(); at += 17 * u * 0.5;
    Object.assign(this, { steps, covers, marks, total: at, done: -1 });
    return this;
  }

  toStage(x, y) {
    const c = Math.cos(this.rot); const s = Math.sin(this.rot); const dx = x - this.S / 2; const dy = y - this.Sh / 2;
    return [this.L + this.S / 2 + dx * c - dy * s, this.T + this.Sh / 2 + dx * s + dy * c];
  }

  static lines(c, s, from, to, pen) {
    c.lineCap = 'round';
    for (const [col, f] of [[INK[pen][0], 1], [INK[pen][1], 0.66]]) {
      c.strokeStyle = col;
      for (let i = Math.max(1, from); i <= to; i++) { c.lineWidth = ((s[i - 1].w + s[i].w) / 2) * f; c.beginPath(); c.moveTo(s[i - 1].x, s[i - 1].y); c.lineTo(s[i].x, s[i].y); c.stroke(); }
    }
  }

  draw(t, images) {
    const { dpr, S, Sh, W, H, u } = this; const dry = this.wet.getContext('2d'); const c = this.ink.getContext('2d'); const g = this.pen.getContext('2d');
    const inked = this.steps.filter((k) => k.s); let full = -1;
    inked.forEach((k, i) => { if (t >= k.at + k.d) full = i; });
    // Finished strokes are kept on their own layer, so a frame only draws the stroke being written.
    if (full !== this.done) {
      if (full < this.done || this.done < 0) { dry.setTransform(1, 0, 0, 1, 0, 0); dry.clearRect(0, 0, this.wet.width, this.wet.height); this.done = -1; }
      dry.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let i = this.done + 1; i <= full; i++) PenDesk.lines(dry, inked[i].s, 1, inked[i].s.length - 1, inked[i].ink);
      this.done = full;
    }
    // Under the ink the words themselves go too, so nothing hidden can be read at its edges.
    for (const v of this.covers) v.node.style.color = t >= v.at ? 'transparent' : '';
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.ink.width, this.ink.height); c.drawImage(this.wet, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pose = {};
    for (const pen of ['dark', 'red']) pose[pen] = { tip: this.rest[pen], lift: 0, tilt: 0, lean: 0 };
    for (const k of this.steps) {
      if (t < k.at) continue;
      const q = clamp((t - k.at) / k.d);
      if (k.s) {
        const e = glide(q) * 0.45 + q * 0.55; const n = Math.max(1, Math.floor(e * (k.s.length - 1))); const z = k.s[n];
        if (q < 1) {
          PenDesk.lines(c, k.s, 1, n, k.ink);
          c.strokeStyle = 'rgba(255,236,232,.5)'; // still wet just behind the nib
          for (let i = Math.max(1, n - 22); i <= n; i++) { const b = k.s[i]; c.globalAlpha = (i - n + 22) / 22; c.lineWidth = b.w * 0.22; c.beginPath(); c.moveTo(k.s[i - 1].x - b.w * 0.15, k.s[i - 1].y - b.w * 0.2); c.lineTo(b.x - b.w * 0.15, b.y - b.w * 0.2); c.stroke(); }
          c.globalAlpha = 1;
        }
        pose[k.pen] = { tip: [z.x, z.y], lift: 0, tilt: LAST, lean: Math.cos(z.a) * 0.03 };
      } else if (k.path) {
        const f = q * (k.path.length - 1); const i = Math.min(k.path.length - 2, Math.floor(f)); const a = k.path[i]; const b = k.path[i + 1];
        pose[k.pen] = { tip: [mix(a[0], b[0], f - i), mix(a[1], b[1], f - i) - 0.2 * u], lift: k.lift, tilt: LAST, lean: 0 };
      } else {
        const e = glide(q); const bow = Math.sin(e * Math.PI);
        pose[k.pen] = {
          tip: [mix(k.from[0], k.to[0], e), mix(k.from[1], k.to[1], e) - bow * k.lift * 0.9 * u], lift: bow ** 0.8 * k.lift,
          tilt: k.up ? LAST * glide(clamp(q / 0.62)) : k.down ? LAST * (1 - glide(clamp((q - 0.36) / 0.64))) : LAST, lean: 0,
        };
      }
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (!images) return;
    const order = ['dark', 'red'].sort((a, b) => pose[a].tilt - pose[b].tilt);
    for (const pen of order) {
      const p = pose[pen]; const [x, y] = this.toStage(...p.tip); const i = clamp(Math.round(p.tilt), 0, LAST); const w = 20 * u; const h = 14 * u;
      g.save(); g.translate(x + p.lift * 1.5 * u, y + p.lift * 1.25 * u); g.rotate(p.lean * 0.6); g.globalAlpha = 0.92 - p.lift * 0.34; g.drawImage(images.shade[i], -1.4 * u, -10.4 * u, w, h); g.restore();
      g.save(); g.translate(x, y); g.rotate(p.lean); const z = 1 + p.lift * 0.045; g.scale(z, z); g.drawImage(images[pen][i], -1.4 * u, -10.4 * u, w, h); g.restore();
    }
  }
}

/** The clean brief slides in with a bend in the sheet that relaxes once it is down. */
export function slideBrief(node, q, u) {
  const p = clamp(q); const e = 1 - (1 - p) ** 4; const bend = (1 - glide(clamp((p - 0.12) / 0.88))) * 5;
  node.style.visibility = p > 0 ? 'visible' : 'hidden';
  node.style.transform = `translate(${(1 - e) * -7 * u}px, ${(1 - e) * 36 * u}px) rotate(${mix(-9, 1.7, e)}deg)`;
  const at = 5 - bend; // frame 0 is fully bent, frame 5 lies flat
  const f = Math.min(5, Math.floor(at));
  [...node.querySelectorAll('img')].forEach((im, i) => { im.style.opacity = i === f ? 1 : i === f + 1 ? at - f : 0; });
}
