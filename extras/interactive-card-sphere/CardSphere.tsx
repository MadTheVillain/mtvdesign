"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * CardSphere: an interactive field of cards on a transparent sphere. Each card's edges melt into a soft progressive blur.
 * Drag / flick / scroll (or arrow keys) to turn it; it coasts and settles one big "hero" card at the front.
 * Click a hero card to bring it to the front. Fills its container, sized from u = min(width, 0.8 * height).
 *
 *   <div style={{ height: 720 }}><CardSphere /></div>
 *
 * The card art is drawn in code (canvas) from the page colors, so there are no pictures to load.
 * Pass `draw` to paint your own. React 18+, no other dependencies.
 * The animation writes styles straight to DOM nodes in one requestAnimationFrame loop, no re-renders.
 * Reduced motion: no coasting; it turns only while you drag and snaps without gliding.
 */
import { useEffect, useRef, type CSSProperties } from 'react';

export type SphereColors = { ink: string; paper: string; paper2: string; mute: string };

export type CardSphereProps = {
  /** how many different designs are drawn (they repeat round the sphere) */
  designs?: number;
  /** paint your own card art: (ctx, width, height, index, colors) */
  draw?: (ctx: CanvasRenderingContext2D, w: number, h: number, index: number, colors: SphereColors) => void;
  /** how soft the edges of each card go, px of blur at the very edge (0 = sharp) */
  edgeBlur?: number;
  /** small text drawn on each card */
  label?: string;
  /** called when a hero card settles at the front (index 0 to 7) */
  onSettle?: (hero: number) => void;
  className?: string;
  style?: CSSProperties;
};

/* ---------- maths ---------- */
type Vec = { x: number; y: number; z: number };
type Quat = [number, number, number, number];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const bez = (x1: number, y1: number, x2: number, y2: number) => (x: number) => {
  let t = x;
  for (let i = 0; i < 6; i++) {
    const cx = 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3 - x;
    const d = 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t;
    if (Math.abs(d) < 1e-6) break;
    t = clamp(t - cx / d);
  }
  return 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
};
const SETTLE = bez(0.25, 0.75, 0.2, 1);                   // fast start, long glide
const V = (x: number, y: number, z: number): Vec => ({ x, y, z });
const norm = (a: Vec) => { const n = Math.hypot(a.x, a.y, a.z) || 1; return V(a.x / n, a.y / n, a.z / n); };
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec, b: Vec) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const qmul = (a: Quat, b: Quat): Quat => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
const qaxis = (axis: Vec, ang: number): Quat => { const s = Math.sin(ang / 2), a = norm(axis); return [Math.cos(ang / 2), a.x * s, a.y * s, a.z * s]; };
const qnorm = (q: Quat): Quat => { const n = Math.hypot(q[0], q[1], q[2], q[3]); return [q[0] / n, q[1] / n, q[2] / n, q[3] / n]; };
const qrot = (q: Quat, v: Vec): Vec => {
  const [w, x, y, z] = q, ix = w * v.x + y * v.z - z * v.y, iy = w * v.y + z * v.x - x * v.z, iz = w * v.z + x * v.y - y * v.x, iw = -x * v.x - y * v.y - z * v.z;
  return V(ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x);
};
const qslerp = (a: Quat, b: Quat, t: number): Quat => {
  let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (c < 0) { b = [-b[0], -b[1], -b[2], -b[3]]; c = -c; }
  if (c > 0.9995) return qnorm([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]);
  const th = Math.acos(c), s = Math.sin(th), ka = Math.sin((1 - t) * th) / s, kb = Math.sin(t * th) / s;
  return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb, a[3] * ka + b[3] * kb];
};
const qbetween = (from: Vec, to: Vec): Quat => {
  const c = clamp(dot(from, to), -1, 1);
  if (c > 0.99999) return [1, 0, 0, 0];
  return qaxis(c < -0.99999 ? V(0, 1, 0) : cross(from, to), Math.acos(c));
};
const fib = (n: number, i: number, off = 0) => {
  const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), t = Math.PI * (3 - Math.sqrt(5)) * i + off;
  return V(Math.cos(t) * r, y, Math.sin(t) * r);
};

/* ---------- card art, drawn in code ---------- */
/** Reads a CSS color (token plus fallback) as a computed color string. */
function resolveCss(host: HTMLElement, expr: string): string {
  const d = document.createElement('span');
  d.style.color = expr; d.style.display = 'none'; host.appendChild(d);
  const c = getComputedStyle(d).color; host.removeChild(d);
  const n = (c.match(/[\d.]+/g) || ['17', '17', '16']).map(Number), k = /^color\(/.test(c) ? 255 : 1;
  return `rgb(${Math.round(n[0] * k)},${Math.round(n[1] * k)},${Math.round(n[2] * k)})`; // opaque, so shapes cover cleanly
}
const nums = (c: string) => {
  const n = (c.match(/[\d.]+/g) || ['17', '17', '16']).map(Number);
  const k = /^color\(/.test(c) ? 255 : 1;
  return [n[0] * k, n[1] * k, n[2] * k];
};
const alpha = (c: string, a: number) => { const [r, g, b] = nums(c); return `rgba(${r | 0},${g | 0},${b | 0},${a})`; };

function paintCard(ctx: CanvasRenderingContext2D, w: number, h: number, i: number, C: SphereColors, label: string) {
  let s = 31 + i * 7919;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const kind = ((i % 6) + 6) % 6;
  const dark = kind === 0 || kind === 3;
  const bg = dark ? C.ink : kind === 2 || kind === 5 ? C.paper2 : C.paper;
  const fg = dark ? C.paper : C.ink;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = fg; ctx.fillStyle = fg;
  if (kind === 0) {
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.46, w * 0.3, 0, 6.2832); ctx.fill();
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(w * 0.62, h * 0.4, w * 0.24, 0, 6.2832); ctx.fill();
  } else if (kind === 1) {
    for (let k = 0; k < 7; k++) {
      const rr = w * (0.42 - k * 0.055); ctx.globalAlpha = k % 2 ? 0.45 : 1;
      ctx.beginPath(); ctx.arc(w / 2, h * 0.72, rr, Math.PI, 0); ctx.lineTo(w / 2 + rr, h * 0.86); ctx.lineTo(w / 2 - rr, h * 0.86); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (kind === 2) {
    ctx.lineWidth = 4;
    for (let k = 1; k < 13; k++) { ctx.globalAlpha = 1 - k * 0.06; ctx.beginPath(); ctx.arc(w * 0.3, h * 0.62, k * w * 0.075, 0, 6.2832); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(w * 0.3, h * 0.62, w * 0.05, 0, 6.2832); ctx.fill();
  } else if (kind === 3) {
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-0.5);
    for (let k = -14; k < 14; k++) { ctx.globalAlpha = 0.25 + 0.75 * ((k + 14) / 28); ctx.fillRect(-w, k * 44, w * 2, 14 + (k + 14) * 0.6); }
    ctx.restore(); ctx.globalAlpha = 1;
  } else if (kind === 4) {
    for (let y = 0; y < 26; y++) for (let x = 0; x < 20; x++) {
      const px = w * 0.08 + x * (w * 0.84) / 19, py = h * 0.1 + y * (h * 0.74) / 25, d = Math.hypot(x - 14, y - 8) / 22;
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.5, 14 * (1 - d)), 0, 6.2832); ctx.fill();
    }
  } else {
    ctx.beginPath(); ctx.arc(w * 0.7, h * 0.3, w * 0.12, 0, 6.2832); ctx.fill(); ctx.lineWidth = 6;
    for (let k = 0; k < 9; k++) {
      ctx.globalAlpha = 1 - k * 0.09; ctx.beginPath();
      for (let x = 0; x <= w; x += 8) { const y = h * (0.5 + k * 0.055) + Math.sin(x * 0.018 + k * 0.7 + rnd() * 0.05) * 26; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = dark ? alpha(C.paper, 0.85) : alpha(C.ink, 0.85);
  ctx.font = '600 28px Inter, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'left'; ctx.fillText(label, 44, h - 46);
  ctx.textAlign = 'right'; ctx.fillText(String(i + 1).padStart(2, '0'), w - 44, h - 46);
}

type Card = { w: number; h: number; rz: number; p: Vec; hero?: boolean; el?: HTMLDivElement; hv?: number };

const HEROES: Omit<Card, 'p'>[] = [
  { w: 412, h: 515, rz: -1.5 }, { w: 420, h: 528, rz: 0.5 }, { w: 390, h: 495, rz: -1 }, { w: 415, h: 516, rz: 1 },
  { w: 410, h: 501, rz: -0.5 }, { w: 420, h: 525, rz: 1.5 }, { w: 421, h: 533, rz: -1 }, { w: 420, h: 525, rz: 0.8 },
];
const P = 2;                                               // camera distance / sphere radius
const NS = 64;                                             // small-card slots on the sphere

/** builds the same field every time (seeded) */
function buildCards(): Card[] {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const heroes: Card[] = HEROES.map((o, i) => ({ ...o, p: fib(8, i, 1.1), hero: true }));
  const small: Card[] = [];
  for (let i = 0; i < NS; i++) {
    const p = fib(NS, i, 0.37);
    p.x += (rnd() - 0.5) * 0.08; p.y += (rnd() - 0.5) * 0.08; p.z += (rnd() - 0.5) * 0.08;
    const q = norm(p);
    if (heroes.some((h) => dot(h.p, q) > 0.9)) continue;   // keep air around each hero
    const w = 110 + rnd() * 120;
    small.push({ w, h: w * (1.05 + rnd() * 0.3), p: q, rz: (rnd() - 0.5) * 8 });
  }
  return [...heroes, ...small];
}

const CSS = `
.csph{position:relative;width:100%;height:100%;min-height:320px;overflow:hidden;contain:strict;user-select:none;-webkit-user-select:none;outline:none;touch-action:none;cursor:grab;color:var(--ql-text,#111110);font-family:var(--ql-font,Inter,-apple-system,"Segoe UI",sans-serif)}
.csph:focus-visible{outline:2px solid var(--ql-focus,#2a4bd7);outline-offset:-2px;border-radius:var(--ql-r-4,24px)}
.csph.grabbing{cursor:grabbing}
.csph-c{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform,opacity;overflow:hidden;backface-visibility:hidden;box-sizing:border-box;background:var(--ql-surface-3,#e5e3dc)}
.csph-c img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;-webkit-user-drag:none}
.csph-c .csph-bl{inset:calc(var(--eb) * -1);width:calc(100% + var(--eb) * 2);height:calc(100% + var(--eb) * 2);filter:blur(var(--eb));transform:scale(1.02);
  -webkit-mask:radial-gradient(farthest-side at 50% 50%,transparent 58%,#000 100%);mask:radial-gradient(farthest-side at 50% 50%,transparent 58%,#000 100%)}
.csph-c::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px var(--ql-hairline,rgba(17,17,16,.1));pointer-events:none}
@media (prefers-reduced-motion:reduce){.csph-c{will-change:auto}}
`;

export default function CardSphere({
  designs = 6, draw, edgeBlur = 26, label = 'quantlab', onSettle, className, style,
}: CardSphereProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cb = useRef({ onSettle });
  cb.current = { onSettle };

  useEffect(() => {
    const root = rootRef.current!;
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ALL = buildCards();
    const heroes = ALL.filter((o) => o.hero);
    const C: SphereColors = {
      ink: resolveCss(root, 'var(--ql-text, #111110)'),
      paper: resolveCss(root, 'var(--ql-surface-1, #faf9f6)'),
      paper2: resolveCss(root, 'var(--ql-surface-3, #e5e3dc)'),
      mute: resolveCss(root, 'var(--ql-text-3, #6d6b64)'),
    };
    const nd = Math.max(1, Math.floor(designs));
    const art: string[] = [];
    for (let i = 0; i < nd; i++) {
      const cv = document.createElement('canvas'); cv.width = 420; cv.height = 525;
      const ctx = cv.getContext('2d')!;
      if (draw) draw(ctx, 420, 525, i, C); else paintCard(ctx, 420, 525, i, C, label);
      art.push(cv.toDataURL('image/png'));
    }
    ALL.forEach((o, i) => {
      const e = document.createElement('div');
      const src = art[(o.hero ? i : i * 5 + 3) % nd];
      e.className = 'csph-c';
      e.style.width = o.w + 'px'; e.style.height = o.h + 'px'; e.style.borderRadius = Math.max(6, o.w * 0.045) + 'px';
      e.style.setProperty('--eb', (edgeBlur * o.w / 420) + 'px');
      e.innerHTML = `<img src="${src}" alt="" decoding="async" draggable="false">` + (edgeBlur > 0 ? `<img class="csph-bl" src="${src}" alt="" decoding="async" draggable="false">` : '');
      (e as HTMLDivElement & { _o?: Card })._o = o;
      root.appendChild(e); o.el = e; o.hv = 1;
    });

    let W = 0, H = 0, u = 1, F = 1, Ax = 1, Ay = 1;
    let awake = 0;                                                // keep drawing until this time (hover easing, resize)
    const size = () => {
      const r = root.getBoundingClientRect(); W = r.width; H = r.height;
      u = Math.min(W, H * 0.8) / 720; F = 502 * u;
      // stretch the sphere into an ellipsoid that fills the frame
      Ax = Math.max(1, (W / 2) / (F * 0.577) * 0.97); Ay = Math.max(1, (H / 2) / (F * 0.577) * 0.97);
      awake = performance.now() + 400;
    };
    size();
    const ro = new ResizeObserver(size); ro.observe(root);

    const FRONT = V(0, 0, 1);
    let rot = qbetween(heroes[0].p, FRONT);
    let wv = V(0, 0, 0);
    let drag: { x: number; y: number; moved: number } | null = null;
    let snap: { from: Quat; to: Quat; t0: number; ms: number; hero: number } | null = null;
    let hover: Card | null = null, lastInput = 0, settled = true;   // settled: at rest, no snap needed
    let pdx = 0, pdy = 0;                                          // drag still to apply (eased in over a few frames)

    const startSnap = (target?: Card | null) => {
      const sp = Math.hypot(wv.x, wv.y, wv.z);
      const ahead = sp > 0 ? qnorm(qmul(qaxis(wv, Math.min(2.4, sp * 0.3)), rot)) : rot;
      let best = target || heroes[0], bz = -2;
      if (!target) for (const h of heroes) { const z = qrot(ahead, h.p).z; if (z > bz) { bz = z; best = h; } }
      const to = qnorm(qmul(qbetween(qrot(rot, best.p), FRONT), rot));
      const ang = 2 * Math.acos(clamp(Math.abs(rot[0] * to[0] + rot[1] * to[1] + rot[2] * to[2] + rot[3] * to[3])));
      snap = { from: rot, to, t0: performance.now(), ms: still ? 1 : 620 + ang * 340, hero: heroes.indexOf(best) }; settled = false;
    };

    const render = (dt: number) => {
      const cx = W / 2, cy = H / 2;
      if (pdx || pdy) {                                            // the sphere follows the finger softly, never in jumps
        const f = drag ? 1 - Math.pow(0.0004, dt) : 1;
        const ax = pdx * f, ay = pdy * f; pdx -= ax; pdy -= ay; turn(ax, ay);
        if (Math.abs(pdx) < 0.01 && Math.abs(pdy) < 0.01) { pdx = 0; pdy = 0; }
      }
      if (!drag && !snap) {
        const sp = Math.hypot(wv.x, wv.y, wv.z);
        if (sp > 0.02) { rot = qnorm(qmul(qaxis(wv, sp * dt), rot)); const k = Math.pow(0.915, dt * 30); wv = V(wv.x * k, wv.y * k, wv.z * k); }
        if (!settled && sp < 1.6 && performance.now() - lastInput > 60) startSnap();
      }
      if (snap) {
        const t = clamp((performance.now() - snap.t0) / snap.ms);
        rot = qslerp(snap.from, snap.to, SETTLE(t));
        if (t >= 1) { const h = snap.hero; snap = null; wv = V(0, 0, 0); settled = true; cb.current.onSettle?.(h); }
      }
      for (const o of ALL) {
        const e = o.el!;
        const q = qrot(rot, o.p), d = P - q.z, s = 1 / d;
        const sx = cx + q.x * F * s * Ax, sy = cy - q.y * F * s * Ay;
        const k = clamp((q.z - 0.2) / 0.55);
        const hf = o.hero ? lerp(0.5, 1, k * k * (3 - 2 * k)) : 0.5;   // heroes grow only near the front
        const sc = s * u * hf;
        const ry = Math.atan2(q.x, Math.max(0.2, q.z)) * 57.3 * 0.35, rx = Math.atan2(q.y, Math.max(0.2, q.z)) * 57.3 * 0.35;
        o.hv = lerp(o.hv ?? 1, o === hover ? 1.04 : 1, 1 - Math.pow(0.001, dt));
        const ew = o.w * sc * o.hv, eh = o.h * sc * o.hv;
        if (sx + ew < -40 || sx - ew > W + 40 || sy + eh < -40 || sy - eh > H + 40) { if (e.style.display !== 'none') e.style.display = 'none'; continue; }
        if (e.style.display === 'none') e.style.display = '';
        e.style.transform = `translate3d(${sx}px,${sy}px,0) scale(${sc * o.hv}) perspective(${o.w * 2.6}px) rotateX(${rx}deg) rotateY(${ry}deg) rotate(${o.rz}deg) translate(${-o.w / 2}px,${-o.h / 2}px)`;
        const zi = String(Math.round((3 - d) * 1000)); if (e.style.zIndex !== zi) e.style.zIndex = zi;
        e.style.opacity = String(o.hero ? clamp((q.z + 0.9) / 0.3) : clamp((q.z + 0.8) / 0.35));
      }
    };

    const samples: [number, number, number][] = [];
    const turn = (dx: number, dy: number) => {
      const ang = Math.hypot(dx / Ax, dy / Ay) / (F * 0.5);
      if (ang > 0) rot = qnorm(qmul(qaxis(V(dy / Ay, dx / Ax, 0), ang), rot));
    };
    const flick = (vx: number, vy: number) => { if (still) { wv = V(0, 0, 0); return; } const k = 1 / (F * 0.5); wv = V((vy / Ay) * k, (vx / Ax) * k, 0); };
    const cardAt = (t: EventTarget | null) => ((t as Element | null)?.closest?.('.csph-c') as (HTMLElement & { _o?: Card }) | null)?._o ?? null;
    const onDown = (e: PointerEvent) => {
      root.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, moved: 0 }; snap = null; wv = V(0, 0, 0); settled = false;
      samples.length = 0; root.classList.add('grabbing');
    };
    const onMove = (e: PointerEvent) => {
      if (!drag) { const h = cardAt(e.target); if (h !== hover) { hover = h; awake = performance.now() + 700; } return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      pdx += dx; pdy += dy;
      const now = performance.now(); samples.push([now, dx, dy]);
      while (samples.length && now - samples[0][0] > 90) samples.shift();
    };
    const onUp = (e: PointerEvent) => {
      if (!drag) return;
      root.classList.remove('grabbing');
      const moved = drag.moved; drag = null; lastInput = performance.now();
      if (moved < 6) { const o = cardAt(e.target); startSnap(o && o.hero ? o : null); return; }   // click → bring it to the front
      const span = samples.length > 1 ? Math.max(0.016, (samples[samples.length - 1][0] - samples[0][0]) / 1000) : 0.016;
      flick(samples.reduce((a, s) => a + s[1], 0) / span, samples.reduce((a, s) => a + s[2], 0) / span);
    };
    const onLeave = () => { if (!drag) hover = null; };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault(); snap = null; settled = false;
      const dx = -(e.shiftKey ? e.deltaY : e.deltaX), dy = e.shiftKey ? 0 : -e.deltaY;
      pdx += dx * 0.6; pdy += dy * 0.6; flick(dx * 7, dy * 7); lastInput = performance.now() + 120;
    };
    const onKey = (e: KeyboardEvent) => {
      const m = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
      if (m) { e.preventDefault(); snap = null; settled = false; flick(-m[0] * 1500 * u, -m[1] * 1500 * u); lastInput = performance.now(); }
    };
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onUp);
    root.addEventListener('pointerleave', onLeave);
    root.addEventListener('wheel', onWheel, { passive: false });
    root.addEventListener('keydown', onKey);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (document.hidden) return;
      if (drag || snap || pdx || pdy || !settled || Math.hypot(wv.x, wv.y, wv.z) > 0.02 || now < awake) render(dt);
    };
    render(0);
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp);
      root.removeEventListener('pointercancel', onUp);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('wheel', onWheel);
      root.removeEventListener('keydown', onKey);
      ALL.forEach((o) => o.el?.remove());
    };
    // the art is part of the build: new settings rebuild the cards
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designs, draw, edgeBlur, label]);

  return (
    <>
      <style>{CSS}</style>
      <div
        ref={rootRef}
        className={['csph', className].filter(Boolean).join(' ')}
        style={style}
        tabIndex={0}
        role="application"
        aria-label="Card sphere. Drag, scroll or use the arrow keys to turn it."
      />
    </>
  );
}

export function Demo() {
  return (
    <div style={{ height: 800 }}>
      <CardSphere />
    </div>
  );
}
