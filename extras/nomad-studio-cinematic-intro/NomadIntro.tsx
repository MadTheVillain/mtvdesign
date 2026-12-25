"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * NomadIntro (Cinematic Intro): a three-stage studio intro on paper and ink. 1) a hand-drawn asterisk mark draws itself,
 * 2) a 3D pocket player flies in inside a dark room (drag to turn it, press the play button below the screen), 3) the
 * camera dives into the player screen, and the screen IS the next page: an infinite, draggable canvas of work tiles with
 * "about us" / "contact us" cards that open simple pages (React 18/19 + TypeScript + three).
 *  - The player is built in code (no model files), the mark is an SVG, the work tiles are generative art drawn on a 2D
 *    canvas from a seed (give each work its own `art` number). Textures are made in code too.
 *  - Touch screens (pointer: coarse), reduced motion and browsers without WebGL take the lite path: mark, then straight
 *    to the canvas.
 *  - Nothing is sent anywhere: onPlay, onSkip, onTileClick, onRoute, onContact give you every action.
 *  - Colors come from the --ql-* tokens (paper = --ql-bg, ink = --ql-text); the room and the player are mixed from them.
 *
 * With `backdrop` the intro plays inside a rounded screen on the page color. In your app leave it off: it is a
 * full-height section (100dvh) that plays the intro once and stays on the canvas. `autoplay` runs a demo tour (spin,
 * press play, drift the canvas, open "about", replay) until the first real touch. `startStage` skips earlier stages.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import * as THREE from "three";

export type NomadWork = { id: string; title: string; /** Number that picks the drawing. */ art?: number };
export type NomadCard = { id: string; label: string; route: "about" | "contact" };
export type NomadStage = "mark" | "player" | "camera" | "work";

export type NomadIntroProps = {
  works?: NomadWork[];
  cards?: NomadCard[];
  name?: string;
  skipLabel?: string;
  hint?: string;
  screenLines?: string[];
  about?: { title: string; body: string; back: string };
  contact?: { title: string; body: string; cta: string; href: string; back: string };
  markDuration?: number;
  mode?: "auto" | "full" | "lite";
  /** Start at a later stage (the player or the canvas). */
  startStage?: "mark" | "player" | "work";
  onStageChange?: (s: NomadStage) => void;
  onPlay?: () => void;
  onSkip?: () => void;
  onTileClick?: (w: NomadWork) => void;
  onRoute?: (r: "about" | "contact" | null) => void;
  onContact?: (href: string) => void;
  backdrop?: boolean;
  autoplay?: boolean; autoplayIdle?: number;
  className?: string; style?: CSSProperties;
};

export const NOMAD_WORKS: NomadWork[] = [
  { id: "calm-desk", title: "calm desk", art: 1 }, { id: "paper-ledger", title: "paper ledger", art: 2 },
  { id: "slow-morning", title: "slow morning", art: 3 }, { id: "second-draft", title: "second draft", art: 4 },
  { id: "night-shift", title: "night shift", art: 5 }, { id: "small-orbit", title: "small orbit", art: 6 },
  { id: "quiet-loop", title: "quiet loop", art: 7 }, { id: "ink-study", title: "ink study", art: 8 },
];
export const NOMAD_CARDS: NomadCard[] = [{ id: "about", label: "about us", route: "about" }, { id: "contact", label: "contact us", route: "contact" }];
const ABOUT = { title: "about", body: "A small studio that makes calm tools and quiet films. This is sample text: replace it with a short paragraph about what you make, who it is for and how you work.", back: "back" };
const CONTACT = { title: "contact", body: "One line on what to get in touch about. This is sample text.", cta: "write to us", href: "#contact", back: "back" };
// 6 x 4 repeating pattern of item indexes (works 0-3, about card 4, works 5-8, contact card 9)
const GRID = [0, 5, 2, 7, 4, 1, 6, 9, 3, 8, 0, 5, 7, 2, 4, 1, 9, 6, 8, 3, 0, 5, 2, 7];
const ease = (p: number) => 1 - Math.pow(1 - p, 4);
const inOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* ---------------- colors from the tokens ---------------- */
type Pal = { paper: string; ink: string; ink2: string; room: string; light: string; dark: string; font: string };
const FALLBACK: Pal = { paper: "rgb(243,242,238)", ink: "rgb(17,17,16)", ink2: "rgb(109,107,100)", room: "rgb(17,17,16)", light: "rgb(250,249,246)", dark: "rgb(17,17,16)", font: "Inter, sans-serif" };
let probe: CanvasRenderingContext2D | null = null;
function rgbOf(color: string): number[] {
  if (!probe) { const c = document.createElement("canvas"); c.width = c.height = 1; probe = c.getContext("2d", { willReadFrequently: true }); }
  if (!probe) return [17, 17, 16];
  probe.clearRect(0, 0, 1, 1); probe.fillStyle = "#000"; probe.fillStyle = color; probe.fillRect(0, 0, 1, 1);
  const d = probe.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
}
const css = (c: number[]) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
const mixc = (a: string, b: string, t: number) => { const x = rgbOf(a), y = rgbOf(b); return css(x.map((v, i) => v + (y[i] - v) * t)); };
const lum = (c: number[]) => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
function readPal(el: HTMLElement | null): Pal {
  if (!el) return FALLBACK;
  const cs = getComputedStyle(el), v = (k: string, f: string) => cs.getPropertyValue(k).trim() || f;
  const bg = rgbOf(v("--ql-bg", "#f3f2ee")), text = rgbOf(v("--ql-text", "#111110")), sur = rgbOf(v("--ql-surface-1", "#faf9f6"));
  const lighter = lum(text) > lum(sur) ? text : sur, darker = lum(text) > lum(sur) ? sur : text;
  return { paper: css(bg), ink: css(text), ink2: css(rgbOf(v("--ql-text-3", "#6d6b64"))), room: css(lum(text) < lum(bg) ? text : bg), light: css(lighter), dark: css(darker), font: cs.fontFamily || FALLBACK.font };
}

/* ---------------- one drawing per seed, made on the 2D canvas ---------------- */
function drawTile(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, p: Pal) {
  const k = ((seed % 5) + 5) % 5, a = rnd(seed), b = rnd(seed + 9), c = rnd(seed + 17);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = mixc(p.paper, p.ink, 0.07 + a * 0.05); ctx.fillRect(x, y, w, h);
  ctx.fillStyle = p.ink; ctx.strokeStyle = p.ink;
  if (k === 0) {            // a big disc and a small ring
    ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(x + w * (0.3 + a * 0.4), y + h * (0.45 + b * 0.2), h * (0.28 + c * 0.12), 0, 7); ctx.fill();
    ctx.globalAlpha = 0.5; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + w * 0.75, y + h * 0.3, h * 0.16, 0, 7); ctx.stroke();
  } else if (k === 1) {     // bars
    for (let i = 0; i < 6; i++) { ctx.globalAlpha = 0.25 + 0.65 * rnd(seed + i); ctx.fillRect(x + w * 0.1, y + h * (0.12 + i * 0.13), w * (0.2 + 0.7 * rnd(seed + i * 3)), h * 0.07); }
  } else if (k === 2) {     // arcs from a corner
    ctx.lineWidth = 2.5; for (let i = 1; i < 7; i++) { ctx.globalAlpha = 0.9 - i * 0.12; ctx.beginPath(); ctx.arc(x + (a > 0.5 ? w : 0), y + h, h * i * 0.17, 0, 7); ctx.stroke(); }
  } else if (k === 3) {     // dot grid that fades
    for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) { ctx.globalAlpha = Math.max(0.08, 1 - (i + j * (0.6 + b)) / 11); ctx.beginPath(); ctx.arc(x + w * (0.12 + i * 0.095), y + h * (0.16 + j * 0.14), 2.6, 0, 7); ctx.fill(); }
  } else {                  // a diagonal split with a disc
    ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h * (0.2 + a * 0.4)); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = p.paper; ctx.beginPath(); ctx.arc(x + w * (0.25 + b * 0.2), y + h * 0.35, h * 0.14, 0, 7); ctx.fill();
  }
  ctx.restore(); ctx.globalAlpha = 1;
}

/* ---------------- the work canvas: infinite drag grid, drawn in 2D ---------------- */
type Work = { cv: HTMLCanvasElement; resize: (w: number, h: number) => void; draw: () => void; step: () => void; nudge: (vx: number, vy: number) => void; hit: (x: number, y: number) => number; dpr: number; vx: number; vy: number; ox: number; oy: number; dirty: boolean };
function makeWork(cv: HTMLCanvasElement, items: (NomadWork | NomadCard)[], p: Pal): Work {
  const ctx = cv.getContext("2d")!;
  const W: Work = {
    cv, dpr: 1, vx: 0, vy: 0, ox: 0, oy: 0, dirty: true,
    resize(w, h) { const d = Math.min(2, window.devicePixelRatio || 1); W.dpr = d; cv.width = Math.max(1, Math.round(w * d)); cv.height = Math.max(1, Math.round(h * d)); W.dirty = true; },
    step() { if (W.vx || W.vy) { W.ox += W.vx; W.oy += W.vy; W.vx *= 0.94; W.vy *= 0.94; if (Math.abs(W.vx) < 0.01) W.vx = 0; if (Math.abs(W.vy) < 0.01) W.vy = 0; W.dirty = true; } },
    nudge(vx, vy) { W.vx = vx; W.vy = vy; },
    hit(x, y) { return cell(x, y); },
    draw() {
      W.dirty = false;
      const d = W.dpr, w = cv.width / d, h = cv.height / d;
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = p.paper; ctx.fillRect(0, 0, w, h);
      const { tw, th, gx, gy, px, py } = geo(w, h);
      const sx = Math.floor((-W.ox) / gx) - 1, sy = Math.floor((-W.oy - th) / gy) - 1;
      for (let c = sx; c < sx + Math.ceil(w / gx) + 3; c++) for (let r = sy; r < sy + Math.ceil(h / gy) + 3; r++) {
        const x = c * gx + W.ox + px, y = r * gy + W.oy + py + ((c % 2 + 2) % 2) * th * 0.5;
        if (x > w || y > h || x + tw < 0 || y + th < 0) continue;
        const it = items[idx(c, r)];
        if ("title" in it) {
          drawTile(ctx, x, y, tw, th, it.art ?? 1, p);
          ctx.fillStyle = p.ink2; ctx.font = `500 11px ${p.font}`; ctx.textBaseline = "top"; ctx.textAlign = "left";
          ctx.fillText(it.title.toUpperCase(), x, y + th + 9);
        } else {
          ctx.fillStyle = p.ink; ctx.font = `500 ${Math.round(tw * 0.085)}px ${p.font}`; ctx.textBaseline = "middle"; ctx.textAlign = "center";
          ctx.fillText(it.label.toUpperCase(), x + tw / 2, y + th / 2);
        }
      }
    },
  };
  const geo = (w: number, h: number) => { const tw = Math.max(150, Math.min(300, Math.max(w, h * 0.9) * 0.2)), th = tw * 0.625; return { tw, th, gx: tw + tw * 0.32, gy: th + tw * 0.34, px: tw * 0.2, py: th * 0.3 }; };
  const idx = (c: number, r: number) => { const cc = ((c % 6) + 6) % 6, rr = ((r % 4) + 4) % 4; return GRID[rr * 6 + cc] % items.length; };
  const cell = (x: number, y: number) => {
    const d = W.dpr, { tw, th, gx, gy, px, py } = geo(cv.width / d, cv.height / d);
    const c = Math.floor((x - W.ox - px) / gx); const lx = x - W.ox - px - c * gx; if (lx < 0 || lx > tw) return -1;
    const yy = y - W.oy - py - ((c % 2 + 2) % 2) * th * 0.5; const r = Math.floor(yy / gy); const ly = yy - r * gy; if (ly < 0 || ly > th) return -1;
    return idx(c, r);
  };
  return W;
}

/* ---------------- the 3D acts: a pocket player built in code, camera dive into its screen ---------------- */
type GL = { press: (x: number, y: number) => boolean; hover: (x: number, y: number) => boolean; grab: (x: number, y: number) => void; move: (x: number, y: number) => void; release: () => number; spin: (v: number) => void; toCamera: (onReveal: () => void) => void; resize: (w: number, h: number) => void; dispose: () => void };
function makeGL(canvas: HTMLCanvasElement, work: Work, o: { pal: Pal; lines: string[]; name: string; onVig: (v: number) => void; reduced: boolean }): GL | null {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { return null; }
  const P = o.pal, mono = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
  // soft studio environment from a tiny room (light panels around a dark box)
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); envScene.background = new THREE.Color(mixc(P.dark, P.light, 0.16));
  const lightBox = (c: string, x: number, y: number, z: number, s: [number, number, number]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); envScene.add(m); };
  const cool = mixc(P.light, P.dark, 0.1);
  lightBox(P.light, 0, 6, 0, [10, 0.2, 10]); lightBox(cool, -6, 1, 0, [0.2, 6, 8]); lightBox(P.light, 6, 1, 2, [0.2, 5, 6]); lightBox(P.light, 0, 1, 7, [6, 4, 0.2]);
  const env = pm.fromScene(envScene, 0.04).texture; scene.environment = env;
  const rims: [string, number, number, number][] = [[P.light, 4, 1, 2], [cool, -4, 0.5, 2], [P.light, 0, 4, 1], [cool, 0, -4, 1], [P.light, 0, 0, 5]];
  rims.forEach(([c, x, y, z]) => { const l = new THREE.PointLight(c, 14, 20, 2); l.position.set(x, y, z); scene.add(l); });

  // player: rounded slab, screen, a pad with prev / play / next
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body); scene.add(g);
  const W = 1.6, H = 2.62, D = 0.3, R = 0.2;
  const sh = new THREE.Shape(); const x0 = -W / 2 + R, y0 = -H / 2 + R;
  sh.moveTo(x0, -H / 2); sh.lineTo(W / 2 - R, -H / 2); sh.quadraticCurveTo(W / 2, -H / 2, W / 2, y0); sh.lineTo(W / 2, H / 2 - R); sh.quadraticCurveTo(W / 2, H / 2, W / 2 - R, H / 2);
  sh.lineTo(x0, H / 2); sh.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - R); sh.lineTo(-W / 2, y0); sh.quadraticCurveTo(-W / 2, -H / 2, x0, -H / 2);
  const bodyGeo = new THREE.ExtrudeGeometry(sh, { depth: D - 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 6, curveSegments: 18 });
  bodyGeo.translate(0, 0, -(D - 0.08) / 2);
  const shell = new THREE.Mesh(bodyGeo, new THREE.MeshPhysicalMaterial({ color: P.light, roughness: 0.32, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.15 }));
  body.add(shell);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.12, H - 0.12), new THREE.MeshStandardMaterial({ color: mixc(P.light, P.dark, 0.22), metalness: 1, roughness: 0.34 }));
  back.position.z = -D / 2 - 0.001; back.rotation.y = Math.PI; body.add(back);
  const SW = 1.3, SH = 0.98, SY = 0.6, FZ = D / 2 + 0.008;
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(SW + 0.08, SH + 0.08), new THREE.MeshBasicMaterial({ color: P.dark })); bezel.position.set(0, SY, FZ - 0.003); body.add(bezel);
  const lcd = document.createElement("canvas"); lcd.width = 520; lcd.height = 392;
  const lctx = lcd.getContext("2d")!;
  const lcdBg = mixc(P.light, P.dark, 0.14);
  const drawLcd = (t: number) => {
    lctx.fillStyle = lcdBg; lctx.fillRect(0, 0, 520, 392);
    const gr = lctx.createLinearGradient(0, 0, 0, 392); gr.addColorStop(0, "rgba(255,255,255,.3)"); gr.addColorStop(1, "rgba(0,0,0,.08)"); lctx.fillStyle = gr; lctx.fillRect(0, 0, 520, 392);
    lctx.fillStyle = P.dark; lctx.font = `34px ${mono}`; lctx.textBaseline = "top";
    lctx.fillText(o.name, 26, 22); lctx.fillRect(26, 70, 468, 3);
    o.lines.forEach((ln, i) => {
      const y = 96 + i * 54;
      if (i === 0) { lctx.fillStyle = P.dark; lctx.fillRect(18, y - 6, 484, 50); lctx.fillStyle = lcdBg; } else lctx.fillStyle = P.dark;
      lctx.fillText(ln, 34, y); if (i === 0) lctx.fillText(Math.floor(t / 500) % 2 ? ">" : " ", 470, y);
    });
  };
  drawLcd(0);
  const lcdTex = new THREE.CanvasTexture(lcd); lcdTex.colorSpace = THREE.SRGBColorSpace;
  const workTex = new THREE.CanvasTexture(work.cv); workTex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: lcdTex, toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), screenMat); screen.position.set(0, SY, FZ); body.add(screen);
  // the pad: a rounded plate with a previous button, a big play button and a next button
  const pc = document.createElement("canvas"); pc.width = 512; pc.height = 256; const px = pc.getContext("2d")!;
  const padBg = mixc(P.light, P.dark, 0.06), btnBg = mixc(P.light, P.dark, 0.13), glyph = mixc(P.light, P.dark, 0.62);
  px.fillStyle = padBg; px.beginPath(); px.roundRect(0, 0, 512, 256, 128); px.fill();
  px.fillStyle = btnBg; [[96, 128, 46], [416, 128, 46]].forEach(([cx, cy, r]) => { px.beginPath(); px.arc(cx, cy, r, 0, 7); px.fill(); });
  px.fillStyle = P.dark; px.beginPath(); px.arc(256, 128, 74, 0, 7); px.fill();
  px.fillStyle = P.light; px.beginPath(); px.moveTo(234, 94); px.lineTo(290, 128); px.lineTo(234, 162); px.closePath(); px.fill();
  px.fillStyle = glyph;
  px.beginPath(); px.moveTo(112, 108); px.lineTo(88, 128); px.lineTo(112, 148); px.closePath(); px.fill(); px.fillRect(78, 108, 6, 40);
  px.beginPath(); px.moveTo(400, 108); px.lineTo(424, 128); px.lineTo(400, 148); px.closePath(); px.fill(); px.fillRect(428, 108, 6, 40);
  const padTex = new THREE.CanvasTexture(pc); padTex.colorSpace = THREE.SRGBColorSpace;
  const PADY = -0.66, PW = 1.2, PH = 0.6;
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.55, transparent: true })); pad.position.set(0, PADY, FZ); body.add(pad);

  let w = 1, h = 1, rest = 6;
  const fitDist = () => { const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)); return Math.max(1.75 / t, 1.15 / (t * cam.aspect)); };
  const resize = (nw: number, nh: number) => { w = Math.max(1, nw); h = Math.max(1, nh); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); rest = fitDist(); };

  // state
  const t0 = performance.now(); let fly = 0, tilt = THREE.MathUtils.degToRad(-6);
  let rx = 0.08, ry = -0.5, vx = 0, vy = 0.012, dragging = false, lx = 0, ly = 0, travel = 0;
  let swapped = false;
  let camAct: { t: number; onReveal: () => void; q0: THREE.Quaternion; revealed: boolean } | null = null;
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  const glyphAt = (x: number, y: number) => {
    v2.set((x / w) * 2 - 1, -(y / h) * 2 + 1); ray.setFromCamera(v2, cam);
    const hit = ray.intersectObject(pad)[0]; if (!hit || !hit.uv) return false;
    const du = (hit.uv.x - 0.5) / 0.15, dv = (hit.uv.y - 0.5) / 0.29;
    return du * du + dv * dv < 1;
  };
  let raf = 0, alive = true;
  const loop = (now: number) => {
    if (!alive) return; raf = requestAnimationFrame(loop);
    const el = now - t0; fly = ease(Math.min(1, Math.max(0, el / (o.reduced ? 60 : 1100))));
    if (!camAct) {
      if (!dragging) {
        ry += vy; rx += vx; vx *= 0.93; vy *= 0.97; rx += (0.08 - rx) * 0.03;
        // settle back to the front (nearest full turn) with a slow idle sway
        if (Math.abs(vy) < 0.004) { const front = Math.round(ry / (Math.PI * 2)) * Math.PI * 2 - 0.22 + Math.sin(el / 1400) * 0.12; ry += (front - ry) * 0.035; }
      }
      g.position.set(0, 0, -2.6 * (1 - fly)); body.rotation.set(rx, ry, tilt * (1 - Math.min(1, Math.abs(ry) * 0.2)));
      cam.position.set(0, 0, rest); cam.lookAt(0, 0, 0);
      o.onVig(fly);
      if (Math.floor(el / 500) !== Math.floor((el - 16) / 500)) { drawLcd(el); lcdTex.needsUpdate = true; }
    } else {
      const p = Math.min(1, (now - camAct.t) / (o.reduced ? 400 : 2600));
      const a = inOut(Math.min(1, p / 0.32)), b = inOut(Math.max(0, (p - 0.28) / 0.72));
      body.quaternion.copy(camAct.q0).slerp(new THREE.Quaternion(), a);
      g.position.set(0, 0, 0);
      // screen texture becomes the work canvas once the dive starts
      if (b > 0 && !swapped) { swapped = true; screenMat.map = workTex; screenMat.needsUpdate = true; }
      if (screenMat.map === workTex) {
        const sa = SW / SH, va = w / h; const rxp = va >= sa ? 1 : sa / va, ryp = va >= sa ? va / sa : 1;
        workTex.repeat.set(1 / rxp, 1 / ryp); workTex.offset.set((1 - 1 / rxp) / 2, (1 - 1 / ryp) / 2);
        workTex.needsUpdate = true;
      }
      const tn = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), sa = SW / SH, va = w / h;
      const dEnd = va >= sa ? (SW / 2) / (tn * va) : (SH / 2) / tn;
      const z = THREE.MathUtils.lerp(rest, FZ + dEnd, b), yy = THREE.MathUtils.lerp(0, SY, b);
      cam.position.set(0, yy, z); cam.lookAt(0, yy, 0);
      o.onVig(1 - b);
      if (p >= 1 && !camAct.revealed) { camAct.revealed = true; camAct.onReveal(); }
    }
    try { renderer.render(scene, cam); } catch { /* keep going */ }
  };
  raf = requestAnimationFrame(loop);
  return {
    resize,
    hover: (x, y) => glyphAt(x, y),
    press: (x, y) => glyphAt(x, y),
    grab: (x, y) => { dragging = true; lx = x; ly = y; travel = 0; vx = vy = 0; },
    move: (x, y) => { if (!dragging) return; const dx = x - lx, dy = y - ly; lx = x; ly = y; travel += Math.abs(dx) + Math.abs(dy); ry += dx * 0.01; rx = Math.max(-0.9, Math.min(0.9, rx + dy * 0.01)); vy = dx * 0.01; vx = dy * 0.004; },
    release: () => { dragging = false; return travel; },
    spin: (v) => { vy = v; },
    toCamera: (onReveal) => { if (camAct) return; camAct = { t: performance.now(), onReveal, q0: body.quaternion.clone(), revealed: false }; },
    dispose: () => {
      alive = false; cancelAnimationFrame(raf);
      scene.traverse((ob) => { const m = ob as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mt = m.material as THREE.Material | undefined; if (mt) mt.dispose(); });
      [lcdTex, workTex, padTex, env].forEach((t) => t.dispose()); pm.dispose(); renderer.dispose();
    },
  };
}

/* ---------------- the component ---------------- */
const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
function webglOk() { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } }

export default function NomadIntro({
  works = NOMAD_WORKS, cards = NOMAD_CARDS, name = "quantlab", skipLabel = "skip intro", hint = "drag to explore",
  screenLines = ["play reel", "works", "about", "contact"], about = ABOUT, contact = CONTACT,
  markDuration = 5600, mode = "auto", startStage = "mark",
  onStageChange, onPlay, onSkip, onTileClick, onRoute, onContact,
  backdrop = false, autoplay = false, autoplayIdle = 6000, className, style,
}: NomadIntroProps = {}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [pal, setPal] = useState<Pal>(FALLBACK);
  const palRef = useRef(pal); palRef.current = pal;
  const [stage, setStageS] = useState<NomadStage>("mark");
  const [run, setRun] = useState(0); // bumps to replay the intro
  const [drawn, setDrawn] = useState(backdrop); // the mark waits fully drawn at first (like a video poster)
  const [markOut, setMarkOut] = useState(false);
  const [skipLit, setSkipLit] = useState(false);
  const [hintOn, setHintOn] = useState<"off" | "on" | "gone">("off");
  const [page, setPageS] = useState<"about" | "contact" | null>(null);
  const [hot, setHot] = useState<"" | "hot" | "turn">("");
  const stageRef = useRef<HTMLDivElement>(null), glRef = useRef<HTMLCanvasElement>(null), cvRef = useRef<HTMLCanvasElement>(null), vigRef = useRef<HTMLDivElement>(null);
  const work = useRef<Work | null>(null), gl = useRef<GL | null>(null), stageNow = useRef<NomadStage>("mark");
  const touring = useRef(false), firstDrag = useRef(false), started = useRef(false);
  const items = useRef<(NomadWork | NomadCard)[]>([]); items.current = [...works.slice(0, 4), cards[0], ...works.slice(4), cards[1]].filter(Boolean) as (NomadWork | NomadCard)[];
  const q = () => touring.current;
  const lite = () => mode === "lite" || reduced() || !webglOk() || (mode === "auto" && !!window.matchMedia?.("(pointer: coarse)").matches);

  const setStage = (s: NomadStage) => { stageNow.current = s; setStageS(s); if (!q()) onStageChange?.(s); };
  const setPage = (p: "about" | "contact" | null) => { setPageS(p); if (!q()) onRoute?.(p); };

  // colors follow the page theme
  useEffect(() => {
    const el = rootRef.current; if (!el) return;
    const read = () => setPal(readPal(el));
    read();
    const host = el.closest("[data-theme]") ?? document.documentElement;
    const mo = new MutationObserver(read); mo.observe(host, { attributes: true, attributeFilter: ["data-theme", "class"] });
    return () => mo.disconnect();
  }, []);

  // the first stage can be chosen (the demo starts at the player)
  useEffect(() => {
    if (started.current) return; started.current = true;
    if (startStage === "mark") return;
    setDrawn(false);
    const to: NomadStage = startStage === "player" && !lite() ? "player" : "work";
    if (to === "work") setHintOn("on");
    stageNow.current = to; setStageS(to); setMarkOut(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the work canvas engine: lives for the whole component, draws only when something moves
  useEffect(() => {
    const cv = cvRef.current, st = stageRef.current; if (!cv || !st) return;
    const keep = work.current ? { ox: work.current.ox, oy: work.current.oy } : null;
    const W = makeWork(cv, items.current, pal); work.current = W; if (keep) { W.ox = keep.ox; W.oy = keep.oy; }
    const size = () => W.resize(st.clientWidth, st.clientHeight);
    size(); let pend = 0; const ro = new ResizeObserver(() => { cancelAnimationFrame(pend); pend = requestAnimationFrame(() => { size(); gl.current?.resize(st.clientWidth, st.clientHeight); }); }); ro.observe(st);
    let raf = 0; const loop = () => { raf = requestAnimationFrame(loop); if (stageNow.current === "camera" || stageNow.current === "work") { W.step(); if (W.dirty || stageNow.current === "camera") W.draw(); } };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); cancelAnimationFrame(pend); ro.disconnect(); work.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pal, works, cards]);

  // stage 1: the mark
  useEffect(() => {
    if (stage !== "mark") return;
    setMarkOut(false); setSkipLit(false); setHintOn("off"); setPageS(null); firstDrag.current = false;
    if (work.current) { work.current.ox = 0; work.current.oy = 0; work.current.vx = work.current.vy = 0; work.current.dirty = true; }
    const hold = drawn ? (backdrop && run === 0 ? 5000 : 1200) : reduced() ? 900 : markDuration;
    const t1 = window.setTimeout(() => { setMarkOut(true); setSkipLit(true); }, hold);
    const t2 = window.setTimeout(() => stageNow.current === "mark" && setStage(lite() ? "work" : "player"), hold + 480);
    return () => { clearTimeout(t1); clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, run]);

  // stages 2 + 3: one GL for the player and the camera dive
  useEffect(() => {
    if (stage !== "player") return;
    const c = glRef.current, st = stageRef.current, W = work.current; if (!c || !st || !W) return;
    const G = makeGL(c, W, { pal: palRef.current, lines: screenLines, name, reduced: reduced(), onVig: (v) => { const el = vigRef.current; if (!el) return; el.style.opacity = String(v); el.hidden = v < 0.002; } });
    if (!G) { setStage("work"); return; }
    gl.current = G; G.resize(st.clientWidth, st.clientHeight);
    if (startStage === "player") setSkipLit(true);
    return () => { /* disposed by the camera act or unmount */ };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);
  useEffect(() => () => { gl.current?.dispose(); gl.current = null; }, []);

  const toCamera = () => {
    const G = gl.current; if (!G || stageNow.current !== "player") return;
    if (!q()) onPlay?.();
    setStage("camera"); setHot("");
    G.toCamera(() => { setSkipLit(false); showWork(); window.setTimeout(() => { G.dispose(); if (gl.current === G) gl.current = null; }, 60); });
  };
  const showWork = () => { setStage("work"); if (work.current) work.current.dirty = true; if (vigRef.current) { vigRef.current.style.opacity = "0"; vigRef.current.hidden = true; } };
  const skip = () => { if (!skipLit) return; if (!q()) onSkip?.(); gl.current?.dispose(); gl.current = null; setSkipLit(false); setMarkOut(true); showWork(); };

  // hint timing once the canvas is resident
  useEffect(() => {
    if (stage !== "work") return;
    const a = window.setTimeout(() => setHintOn((h) => (h === "off" ? "on" : h)), 500), b = window.setTimeout(() => setHintOn("gone"), 7500);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [stage]);

  // pointer on the player
  const gp = useRef({ down: false, id: -1 });
  const pt = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); return [(e.clientX - r.left) * (e.currentTarget.clientWidth / r.width || 1), (e.clientY - r.top) * (e.currentTarget.clientHeight / r.height || 1)] as const; };
  const glDown = (e: React.PointerEvent<HTMLCanvasElement>) => { const G = gl.current; if (!G || stageNow.current !== "player") return; e.currentTarget.setPointerCapture(e.pointerId); gp.current = { down: true, id: e.pointerId }; const [x, y] = pt(e); G.grab(x, y); setHot("turn"); };
  const glMove = (e: React.PointerEvent<HTMLCanvasElement>) => { const G = gl.current; if (!G || stageNow.current !== "player") return; const [x, y] = pt(e); if (gp.current.down) G.move(x, y); else setHot(G.hover(x, y) ? "hot" : ""); };
  const glUp = (e: React.PointerEvent<HTMLCanvasElement>) => { const G = gl.current; if (!G || !gp.current.down) return; gp.current.down = false; const tr = G.release(); const [x, y] = pt(e); setHot(G.hover(x, y) ? "hot" : ""); if (tr <= 7 && G.press(x, y)) toCamera(); };

  // pointer on the work canvas
  const wp = useRef({ down: false, x: 0, y: 0, lx: 0, ly: 0, lt: 0, travel: 0, vx: 0, vy: 0 });
  const cvDown = (e: React.PointerEvent<HTMLCanvasElement>) => { if (stageNow.current !== "work") return; e.currentTarget.setPointerCapture(e.pointerId); const [x, y] = pt(e); const W = work.current; if (W) { W.vx = W.vy = 0; } wp.current = { down: true, x, y, lx: x, ly: y, lt: performance.now(), travel: 0, vx: 0, vy: 0 }; };
  const cvMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const W = work.current; if (!W || stageNow.current !== "work") return; const [x, y] = pt(e); const s = wp.current;
    if (!s.down) { const i = W.hit(x, y); setHot(i >= 0 ? "hot" : ""); return; }
    const dx = x - s.lx, dy = y - s.ly; W.ox += dx; W.oy += dy; W.dirty = true; s.travel += Math.abs(dx) + Math.abs(dy); s.vx = dx; s.vy = dy; s.lx = x; s.ly = y; setHot("turn");
    if (s.travel > 7 && !firstDrag.current) { firstDrag.current = true; setHintOn("gone"); }
  };
  const cvUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const W = work.current, s = wp.current; if (!W || !s.down) return; s.down = false; setHot("");
    if (s.travel > 7) { W.nudge(s.vx, s.vy); return; }
    const [x, y] = pt(e); const i = W.hit(x, y); if (i < 0) return; const it = items.current[i];
    if ("route" in it) setPage(it.route); else if (!q()) onTileClick?.(it);
  };
  const cvWheel = (e: React.WheelEvent) => { const W = work.current; if (!W || stageNow.current !== "work") return; let dx = e.deltaX, dy = e.deltaY; if (e.shiftKey) [dx, dy] = [dy, dx]; W.ox -= dx; W.oy -= dy; W.dirty = true; if (!firstDrag.current) { firstDrag.current = true; setHintOn("gone"); } };
  // keyboard: arrows move the canvas, Enter or Space on the play button below
  const cvKey = (e: React.KeyboardEvent) => {
    const W = work.current; if (!W || stageNow.current !== "work") return;
    const s = 80, d: Record<string, [number, number]> = { ArrowLeft: [s, 0], ArrowRight: [-s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] };
    if (d[e.key]) { e.preventDefault(); W.ox += d[e.key][0]; W.oy += d[e.key][1]; W.dirty = true; if (!firstDrag.current) { firstDrag.current = true; setHintOn("gone"); } }
  };

  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") setPageS(null); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, []);

  // demo tour: spin + press play on the player, drift the canvas, open about, back, replay; first real touch stops it
  useEffect(() => {
    if (!autoplay || reduced()) return;
    const root = stageRef.current; if (!root) return;
    let gen = 0, idle = 0, rafp = 0;
    const wait = (ms: number, me: number) => new Promise<void>((ok, no) => setTimeout(() => (me === gen ? ok() : no()), ms));
    const drift = (ms: number, me: number, vx: number, vy: number) => new Promise<void>((ok, no) => { const s = performance.now(); const f = (n: number) => { if (me !== gen) return no(); const W = work.current; if (W) { W.ox += vx; W.oy += vy; W.dirty = true; } if (n - s < ms) rafp = requestAnimationFrame(f); else ok(); }; rafp = requestAnimationFrame(f); });
    const until = async (s: NomadStage, me: number) => { while (stageNow.current !== s) await wait(150, me); };
    const tour = async () => {
      const me = ++gen; touring.current = true;
      try {
        if (stageNow.current === "mark") await until("player", me);
        if (stageNow.current === "player") { await wait(3200, me); gl.current?.spin(0.09); await wait(1700, me); toCamera(); }
        await until("work", me); await wait(900, me);
        await drift(2600, me, -1.4, -0.6); await wait(400, me);
        setPageS("about"); await wait(2200, me); setPageS(null); await wait(700, me);
        await drift(2000, me, 1.0, -0.9); await wait(1200, me);
        setDrawn(false); stageNow.current = "mark"; setStageS("mark"); setRun((r) => r + 1);
        touring.current = false; tour();
      } catch { /* stopped */ }
    };
    const stop = (e: Event) => { if (!e.isTrusted) return; gen++; cancelAnimationFrame(rafp); touring.current = false; clearTimeout(idle); idle = window.setTimeout(tour, autoplayIdle); };
    tour();
    const evs = ["pointerdown", "wheel", "touchstart", "keydown"] as const;
    evs.forEach((ev) => root.addEventListener(ev, stop, { passive: true, capture: true }));
    return () => { gen++; cancelAnimationFrame(rafp); touring.current = false; clearTimeout(idle); evs.forEach((ev) => root.removeEventListener(ev, stop, { capture: true })); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, autoplayIdle]);

  const dark = stage === "player";
  const S = 100, arms = [0, 60, 120];
  const inner = (
    <div ref={stageRef} className={"nmd-stage" + (dark ? " is-dark" : "")} data-stage={page ? "page" : stage}>
      <canvas ref={cvRef} className={"nmd-cv" + (stage === "work" ? " is-on" : "") + (hot === "turn" && stage === "work" ? " is-drag" : hot === "hot" && stage === "work" ? " is-hot" : "")}
        onPointerDown={cvDown} onPointerMove={cvMove} onPointerUp={cvUp} onPointerCancel={cvUp} onWheel={cvWheel} onKeyDown={cvKey}
        tabIndex={stage === "work" ? 0 : -1} role="img" aria-label="Canvas of work, drag or use the arrow keys to explore" />
      {(stage === "player" || stage === "camera") && (
        <canvas ref={glRef} className={"nmd-gl is-lit" + (stage === "player" ? " is-live" : "") + (hot === "hot" ? " is-hot" : hot === "turn" ? " is-turning" : "")}
          onPointerDown={glDown} onPointerMove={glMove} onPointerUp={glUp} onPointerCancel={glUp} role="img" aria-label="Pocket player: drag to turn it, press the play button" />
      )}
      {stage === "player" && <button type="button" className="nmd-play" onClick={toCamera}>play</button>}
      {stage === "mark" && (
        <div className={"nmd-mark" + (markOut ? " is-out" : "")} key={run}>
          <svg viewBox={`0 0 ${S} ${S}`} className={drawn ? "is-drawn" : "is-drawing"} style={{ ["--nmd-dur" as string]: Math.min(2600, markDuration * 0.5) + "ms" }} aria-hidden="true">
            {arms.map((a, i) => (
              <path key={a} pathLength={1} style={{ animationDelay: i * (Math.min(2600, markDuration * 0.5) / 3.2) + 200 + "ms" }} transform={`rotate(${a} 50 50)`}
                d={i === 0 ? "M50 12 C48.6 28 51.4 40 50 50 C48.8 61 51.2 74 50.4 88" : i === 1 ? "M50.6 13 C49 30 51.6 41 49.8 50 C48.6 62 51 73 49.6 87" : "M49.4 12.5 C51 27 48.8 39 50.2 50 C51.4 60 48.9 72 50.5 88.5"} />
            ))}
          </svg>
        </div>
      )}
      <div ref={vigRef} className="nmd-vig" hidden style={{ opacity: 0 }} />
      <div className={"nmd-hint" + (hintOn === "on" ? " is-on" : hintOn === "gone" ? " is-gone" : "")}>{hint}</div>
      <button type="button" className={"nmd-skip" + (skipLit && stage !== "work" ? " is-lit" : "")} onClick={skip} tabIndex={skipLit && stage !== "work" ? 0 : -1}>{skipLabel}</button>
      {(["about", "contact"] as const).map((p) => (
        <section key={p} className={"nmd-page" + (page === p ? " is-lit" : "")} aria-hidden={page !== p}>
          <div className="nmd-pin">
            <h1 className="nmd-pt">{p === "about" ? about.title : contact.title}</h1>
            <p className="nmd-pp">{p === "about" ? about.body : contact.body}</p>
            {p === "contact" && <a className="nmd-cta" href={contact.href} tabIndex={page === p ? 0 : -1} onClick={(e) => { if (q()) { e.preventDefault(); return; } onContact?.(contact.href); }}>{contact.cta}</a>}
            <button type="button" className="nmd-back" tabIndex={page === p ? 0 : -1} onClick={() => setPage(null)}>{p === "about" ? about.back : contact.back}</button>
          </div>
        </section>
      ))}
    </div>
  );
  return (
    <div ref={rootRef} className={"nmd" + (backdrop ? " nmd-bd" : "") + (className ? " " + className : "")} style={{ ["--paper" as string]: pal.paper, ["--ink" as string]: pal.ink, ["--ink-2" as string]: dark ? pal.light : pal.ink2, ["--room" as string]: pal.room, ...style }}>
      <style>{CSS}</style>
      {backdrop ? <div className="nmd-screen">{inner}</div> : inner}
    </div>
  );
}

export function Demo() {
  return <NomadIntro backdrop autoplay startStage="player" />;
}

const CSS = `
.nmd *, .nmd *::before, .nmd *::after { box-sizing: border-box; }
.nmd button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; appearance: none; cursor: pointer; }
.nmd h1, .nmd p { margin: 0; }
.nmd canvas, .nmd svg { display: block; max-width: none; }
.nmd { --nmd-m: var(--ql-m-move, 400ms); box-sizing: border-box; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; color: var(--ink); width: 100%;
  --ease-out: cubic-bezier(.16,1,.3,1); --ease-in-out: cubic-bezier(.65,0,.35,1); }
.nmd.nmd-bd { display: grid; place-items: center; min-height: 100dvh; padding: 32px; background: var(--ql-bg, #f3f2ee); }
.nmd .nmd-screen { position: relative; width: 90%; max-width: 1100px; aspect-ratio: 16/10; max-height: calc(100dvh - 64px); overflow: hidden; border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
.nmd .nmd-screen .nmd-stage { position: absolute; inset: 0; height: auto; }
@media (max-width: 640px) {
  .nmd.nmd-bd { padding: 16px; }
  .nmd .nmd-screen { width: 100%; aspect-ratio: 9/16; max-height: calc(100dvh - 32px); }
}
.nmd .nmd-stage { position: relative; width: 100%; height: 100dvh; overflow: hidden; overscroll-behavior: none; background: var(--paper); container-type: size;
  transition: background-color calc(var(--nmd-m) * 2) var(--ease-in-out); user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.nmd .nmd-stage.is-dark { background: var(--room); }
.nmd .nmd-cv { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 10; touch-action: none; cursor: grab; opacity: 0; pointer-events: none; -webkit-touch-callout: none; }
.nmd .nmd-cv.is-on { opacity: 1; pointer-events: auto; transition: opacity calc(var(--nmd-m) * 1.75) var(--ease-out); }
.nmd .nmd-cv.is-drag { cursor: grabbing; }
.nmd .nmd-cv.is-hot { cursor: pointer; }
.nmd .nmd-gl { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 20; pointer-events: none; touch-action: none; }
.nmd .nmd-gl.is-live { pointer-events: auto; cursor: grab; }
.nmd .nmd-gl.is-hot { cursor: pointer; }
.nmd .nmd-gl.is-turning { cursor: grabbing; }
.nmd :focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.nmd .nmd-play { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 45; min-height: 44px; min-width: 88px; padding: 0 18px; border-radius: var(--ql-r-pill, 999px);
  font-size: var(--ql-t-12, .75rem); letter-spacing: .14em; text-transform: uppercase; color: var(--ink-2); opacity: 0; transition: opacity var(--ql-m-fast, 160ms); }
.nmd .nmd-play:focus-visible { opacity: 1; background: var(--ql-surface-1, #faf9f6); color: var(--ql-text, #111110); }
.nmd .nmd-mark { position: absolute; inset: 0; z-index: 30; display: grid; place-items: center; background: var(--paper); transition: opacity calc(var(--nmd-m) * 1.55) var(--ease-in-out); }
.nmd .nmd-mark.is-out { opacity: 0; pointer-events: none; }
.nmd .nmd-mark svg { width: min(42cqh, 42cqw); height: min(42cqh, 42cqw); overflow: visible; }
.nmd .nmd-mark path { fill: none; stroke: var(--ink); stroke-width: 7.5; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 0; }
.nmd .nmd-mark .is-drawing path { stroke-dashoffset: 1; animation: nmdDraw calc(var(--nmd-dur) / 3) cubic-bezier(.55,.1,.3,1) forwards; }
@keyframes nmdDraw { to { stroke-dashoffset: 0; } }
@media (pointer: coarse) { .nmd .nmd-mark svg { width: min(58cqw, 44cqh); height: min(58cqw, 44cqh); } }
.nmd .nmd-vig { position: absolute; inset: 0; z-index: 50; pointer-events: none; background: radial-gradient(120% 88% at 50% 50%, transparent 30%, color-mix(in srgb, var(--room) 10%, transparent) 55%, color-mix(in srgb, var(--room) 30%, transparent) 78%, color-mix(in srgb, var(--room) 62%, transparent) 100%); }
.nmd .nmd-vig[hidden] { display: none; }
.nmd .nmd-hint { position: absolute; left: 50%; transform: translateX(-50%); bottom: calc(clamp(18px, 3.4cqh, 34px) + env(safe-area-inset-bottom, 0px)); z-index: 40; pointer-events: none;
  font-size: var(--ql-t-11, .6875rem); font-weight: 500; text-transform: uppercase; letter-spacing: .16em; color: var(--ink-2); opacity: 0; transition: opacity calc(var(--nmd-m) * 2.25) var(--ease-out); white-space: nowrap; }
.nmd .nmd-hint.is-on { opacity: .75; }
.nmd .nmd-hint.is-gone { opacity: 0; }
.nmd .nmd-skip { position: absolute; right: calc(18px + env(safe-area-inset-right, 0px)); bottom: calc(14px + env(safe-area-inset-bottom, 0px)); z-index: 60; min-height: 44px; padding: .6rem .9rem;
  font-size: var(--ql-t-11, .6875rem); font-weight: 500; letter-spacing: .18em; text-transform: uppercase; color: var(--ink-2); opacity: 0; pointer-events: none; transition: opacity calc(var(--nmd-m) * 1.55) var(--ease-out), color var(--ql-m-fast, 160ms); }
.nmd .nmd-skip.is-lit { opacity: .8; pointer-events: auto; }
@media (hover: hover) and (pointer: fine) { .nmd .nmd-skip.is-lit:hover { opacity: 1; } .nmd .nmd-back:hover, .nmd .nmd-cta:hover { opacity: .6; } }
.nmd .nmd-page { position: absolute; inset: 0; z-index: 70; background: var(--paper); opacity: 0; visibility: hidden; transition: opacity calc(var(--nmd-m) * 1.55) var(--ease-out), visibility 0s linear calc(var(--nmd-m) * 1.55); overflow-y: auto; scrollbar-width: none; }
.nmd .nmd-page::-webkit-scrollbar { display: none; }
.nmd .nmd-page.is-lit { opacity: 1; visibility: visible; transition: opacity calc(var(--nmd-m) * 1.55) var(--ease-out), visibility 0s; }
.nmd .nmd-pin { min-height: 100%; display: flex; flex-direction: column; justify-content: center; padding: clamp(28px, 6cqw, 80px); max-width: 46rem; }
.nmd .nmd-pt { font: 400 clamp(2.4rem, 9cqw, 5.5rem)/1 var(--ql-font-display, Inter, sans-serif); letter-spacing: -.035em; margin-bottom: 1.6rem; color: var(--ink); }
.nmd .nmd-pp { font-size: var(--ql-t-16, 1rem); line-height: 1.6; color: var(--ink-2); max-width: 34rem; }
.nmd .nmd-cta { display: inline-flex; align-items: center; min-height: 44px; margin-top: 1.6rem; font-size: var(--ql-t-16, 1rem); font-weight: 500; color: var(--ink); text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; transition: opacity var(--ql-m-fast, 160ms); align-self: flex-start; }
.nmd .nmd-back { align-self: flex-start; margin-top: 1.6rem; min-height: 44px; font-size: var(--ql-t-11, .6875rem); font-weight: 500; letter-spacing: .18em; text-transform: uppercase; color: var(--ink-2); transition: opacity var(--ql-m-fast, 160ms); }
@media (max-width: 640px) { .nmd .nmd-hint { font-size: var(--ql-t-12, .75rem); letter-spacing: .14em; } .nmd .nmd-skip { padding: .7rem 1rem; } }
@media (prefers-reduced-motion: reduce) { .nmd .nmd-mark, .nmd .nmd-gl, .nmd .nmd-page, .nmd .nmd-hint, .nmd .nmd-skip, .nmd .nmd-stage, .nmd .nmd-cv { transition-duration: 1ms !important; } .nmd .nmd-mark .is-drawing path { animation-duration: 1ms; } }
`;
