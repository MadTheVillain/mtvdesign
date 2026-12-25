// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * Edge Distortion Gallery: an infinite, draggable WebGL card grid with a
 * fisheye bend and a little color fringing toward the edges of the view.
 * React + TypeScript + three. The tiles are drawn in code (canvas), in the
 * page colors, so there are no pictures to load.
 *
 *   <EdgeDistortionGallery tiles={6} height={720} />
 *
 * Drag (or use the arrow keys) to move. It drifts slowly on its own.
 * Reduced motion: no drift, and it only redraws while you move it.
 */
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export type TileColors = { ink: string; paper: string; paper2: string; mute: string };

export interface EdgeDistortionGalleryProps {
  /** How many different tiles to draw (the grid repeats them). */
  tiles?: number;
  /** Paint your own tile: (ctx, width, height, index, colors). */
  draw?: (ctx: CanvasRenderingContext2D, w: number, h: number, index: number, colors: TileColors) => void;
  /** Grid rows and columns (default 5 x 5). */
  gridSize?: number;
  /** Idle drift speed in world units per frame, [x, y]. */
  drift?: [number, number];
  /** Strength of the fisheye bend (0 = flat). */
  bend?: number;
  /** Strength of the color fringing at the edges (0 = none). */
  fringe?: number;
  /** Height of the box (number = px). The width is 100%. */
  height?: number | string;
  /** Label shown on each tile. */
  label?: string;
  className?: string;
  style?: React.CSSProperties;
}

const CARD_W = 600, CARD_H = 750, STEP_X = 800, STEP_Y = 950;

const EDGE_DISTORTION_SHADER = {
  uniforms: { tDiffuse: { value: null }, uBend: { value: 0.3 }, uFringe: { value: 0.008 } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uBend;
    uniform float uFringe;
    varying vec2 vUv;
    void main() {
      vec2 uv  = vUv;
      vec2 pos = uv * 2.0 - 1.0;
      float r  = max(abs(pos.x), abs(pos.y));
      float edgeStrength = smoothstep(0.75, 1.05, r);
      float k = uBend * edgeStrength;
      vec2 distortedPos = pos / (1.0 + k * r * r);
      vec2 warpUv = distortedPos * 0.5 + 0.5;
      float offsetAmount = edgeStrength * uFringe;
      vec2 offset = normalize(pos + 0.0001) * offsetAmount;
      float red   = texture2D(tDiffuse, warpUv + offset).r;
      float green = texture2D(tDiffuse, warpUv).g;
      float blue  = texture2D(tDiffuse, warpUv - offset).b;
      gl_FragColor = vec4(red, green, blue, 1.0);
    }
  `,
};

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

/** Six built-in tile designs, repeated for higher indexes. */
function paintTile(ctx: CanvasRenderingContext2D, w: number, h: number, i: number, C: TileColors, label: string) {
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
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(w * 0.62, h * 0.4, w * 0.24, 0, 6.2832); ctx.fill();
  } else if (kind === 1) {
    for (let k = 0; k < 7; k++) {
      const rr = w * (0.42 - k * 0.055);
      ctx.globalAlpha = k % 2 ? 0.45 : 1;
      ctx.beginPath(); ctx.arc(w / 2, h * 0.72, rr, Math.PI, 0); ctx.lineTo(w / 2 + rr, h * 0.86); ctx.lineTo(w / 2 - rr, h * 0.86); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (kind === 2) {
    ctx.lineWidth = 4;
    for (let k = 1; k < 13; k++) { ctx.globalAlpha = 1 - k * 0.06; ctx.beginPath(); ctx.arc(w * 0.3, h * 0.62, k * w * 0.075, 0, 6.2832); ctx.stroke(); }
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(w * 0.3, h * 0.62, w * 0.05, 0, 6.2832); ctx.fill();
  } else if (kind === 3) {
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-0.5);
    for (let k = -14; k < 14; k++) { ctx.globalAlpha = 0.25 + 0.75 * ((k + 14) / 28); ctx.fillRect(-w, k * 44, w * 2, 14 + (k + 14) * 0.6); }
    ctx.restore(); ctx.globalAlpha = 1;
  } else if (kind === 4) {
    for (let y = 0; y < 26; y++) for (let x = 0; x < 20; x++) {
      const px = w * 0.08 + x * (w * 0.84) / 19, py = h * 0.1 + y * (h * 0.74) / 25;
      const d = Math.hypot(x - 14, y - 8) / 22;
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.5, 14 * (1 - d)), 0, 6.2832); ctx.fill();
    }
  } else {
    ctx.beginPath(); ctx.arc(w * 0.7, h * 0.3, w * 0.12, 0, 6.2832); ctx.fill();
    ctx.lineWidth = 6;
    for (let k = 0; k < 9; k++) {
      ctx.globalAlpha = 1 - k * 0.09; ctx.beginPath();
      for (let x = 0; x <= w; x += 8) { const y = h * (0.5 + k * 0.055) + Math.sin(x * 0.018 + k * 0.7 + rnd() * 0.05) * 26; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = dark ? alpha(C.paper, 0.85) : alpha(C.ink, 0.85);
  ctx.font = '600 28px Inter, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, 44, h - 46);
  ctx.textAlign = 'right';
  ctx.fillText(String(i + 1).padStart(2, '0'), w - 44, h - 46);
}

function createRoundedAlphaMask(w = CARD_W, h = CARD_H, radius = 40): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(0,0,0)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgb(255,255,255)';
  ctx.beginPath();
  const c = ctx as CanvasRenderingContext2D & { roundRect?: (x: number, y: number, w: number, h: number, r: number) => void };
  if (c.roundRect) c.roundRect(0, 0, w, h, radius);
  else ctx.rect(0, 0, w, h);
  ctx.fill();
  return new THREE.CanvasTexture(canvas);
}

export default function EdgeDistortionGallery({
  tiles = 6,
  draw,
  gridSize = 5,
  drift = [1.0, -0.5],
  bend = 0.3,
  fringe = 0.008,
  height = 720,
  label = 'quantlab',
  className,
  style,
}: EdgeDistortionGalleryProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const live = useRef({ bend, fringe });
  live.current = { bend, fringe };

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = box.clientWidth || 800, h = box.clientHeight || 600;

    // Scene, camera, renderer
    const scene = new THREE.Scene();
    const [br, bg, bb] = nums(resolveCss(box, 'var(--ql-bg, #f3f2ee)'));
    scene.background = new THREE.Color().setRGB(br / 255, bg / 255, bb / 255, THREE.LinearSRGBColorSpace);

    const frustumSize = 2000;
    const camera = new THREE.OrthographicCamera(0, 0, 0, 0, -1000, 1000);
    const fit = () => {
      const a = w / h;
      camera.left = (frustumSize * a) / -2; camera.right = (frustumSize * a) / 2;
      camera.top = frustumSize / 2; camera.bottom = -frustumSize / 2;
      camera.updateProjectionMatrix();
    };
    fit();
    camera.position.z = 100;

    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: false }); } catch { return; }
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.display = 'block';
    box.appendChild(renderer.domElement);

    // Tiles drawn in code, shared by all cards
    const C: TileColors = {
      ink: resolveCss(box, 'var(--ql-text, #111110)'),
      paper: resolveCss(box, 'var(--ql-surface-1, #faf9f6)'),
      paper2: resolveCss(box, 'var(--ql-surface-3, #e5e3dc)'),
      mute: resolveCss(box, 'var(--ql-text-3, #6d6b64)'),
    };
    const count = Math.max(1, Math.floor(tiles));
    const textures: THREE.CanvasTexture[] = [];
    for (let i = 0; i < count; i++) {
      const cv = document.createElement('canvas');
      cv.width = CARD_W; cv.height = CARD_H;
      const ctx = cv.getContext('2d')!;
      if (draw) draw(ctx, CARD_W, CARD_H, i, C); else paintTile(ctx, CARD_W, CARD_H, i, C, label);
      const t = new THREE.CanvasTexture(cv);
      t.anisotropy = 4;
      textures.push(t);
    }

    const alphaMap = createRoundedAlphaMask();
    const cardGeometry = new THREE.PlaneGeometry(CARD_W, CARD_H);
    const cards: THREE.Mesh[] = [];
    const materials: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < gridSize; i++) {
      for (let j = 0; j < gridSize; j++) {
        const material = new THREE.MeshBasicMaterial({ map: textures[(i * gridSize + j) % count], alphaMap, transparent: true, alphaTest: 0.1 });
        materials.push(material);
        const card = new THREE.Mesh(cardGeometry, material);
        const c = (gridSize - 1) / 2;
        card.position.x = (i - c) * STEP_X;
        card.position.y = (j - c) * -STEP_Y;
        scene.add(card);
        cards.push(card);
      }
    }

    // Post-processing
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const distortionPass = new ShaderPass(EDGE_DISTORTION_SHADER);
    distortionPass.renderToScreen = true;
    composer.addPass(distortionPass);
    composer.setSize(w, h);

    // Interaction state
    let dragging = false;
    let px = 0, py = 0;
    let dirty = true;
    const driftX = still ? 0 : drift[0], driftY = still ? 0 : drift[1];
    const panSpeed = () => (frustumSize / h) * 1.3;
    const move = (dx: number, dy: number) => { camera.position.x -= dx; camera.position.y += dy; dirty = true; };

    const onDown = (e: PointerEvent) => {
      dragging = true; px = e.clientX; py = e.clientY;
      try { box.setPointerCapture(e.pointerId); } catch { /* gone */ }
      box.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      move((e.clientX - px) * panSpeed(), (e.clientY - py) * panSpeed());
      px = e.clientX; py = e.clientY;
    };
    const onUp = () => { dragging = false; box.style.cursor = 'grab'; };
    const onKey = (e: KeyboardEvent) => {
      const k = 160;
      if (e.key === 'ArrowLeft') move(k, 0);
      else if (e.key === 'ArrowRight') move(-k, 0);
      else if (e.key === 'ArrowUp') move(0, -k);
      else if (e.key === 'ArrowDown') move(0, k);
      else return;
      e.preventDefault();
    };
    box.addEventListener('pointerdown', onDown);
    box.addEventListener('pointermove', onMove);
    box.addEventListener('pointerup', onUp);
    box.addEventListener('pointercancel', onUp);
    box.addEventListener('keydown', onKey);

    // Animate with infinite wrap
    const thresholdX = STEP_X * (gridSize / 2);
    const thresholdY = STEP_Y * (gridSize / 2);
    let raf = 0;
    let lastBend = -1, lastFringe = -1;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (document.hidden) return;
      if (!dragging && (driftX || driftY)) { camera.position.x += driftX; camera.position.y += driftY; dirty = true; }
      const L = live.current;
      if (L.bend !== lastBend || L.fringe !== lastFringe) {
        distortionPass.uniforms.uBend.value = L.bend; distortionPass.uniforms.uFringe.value = L.fringe;
        lastBend = L.bend; lastFringe = L.fringe; dirty = true;
      }
      if (!dirty) return;
      dirty = false;
      for (const card of cards) {
        if (card.position.x < camera.position.x - thresholdX) card.position.x += thresholdX * 2;
        if (card.position.x > camera.position.x + thresholdX) card.position.x -= thresholdX * 2;
        if (card.position.y < camera.position.y - thresholdY) card.position.y += thresholdY * 2;
        if (card.position.y > camera.position.y + thresholdY) card.position.y -= thresholdY * 2;
      }
      composer.render();
    };
    animate();

    // Resize
    const ro = new ResizeObserver(() => {
      const nw = box.clientWidth, nh = box.clientHeight;
      if (!nw || !nh) return;
      w = nw; h = nh;
      fit();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      dirty = true;
    });
    ro.observe(box);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      box.removeEventListener('pointerdown', onDown);
      box.removeEventListener('pointermove', onMove);
      box.removeEventListener('pointerup', onUp);
      box.removeEventListener('pointercancel', onUp);
      box.removeEventListener('keydown', onKey);
      materials.forEach(m => m.dispose());
      textures.forEach(t => t.dispose());
      cardGeometry.dispose();
      alphaMap.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    };
    // bend and fringe are read live
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiles, draw, gridSize, drift[0], drift[1], label]);

  return (
    <div
      ref={boxRef}
      className={`edge-gallery-box${className ? ' ' + className : ''}`}
      tabIndex={0}
      role="group"
      aria-label="Card grid. Drag or use the arrow keys to move."
      style={{ height: typeof height === 'number' ? `${height}px` : height, ...style }}
    >
      <style>{CSS}</style>
    </div>
  );
}

const CSS = `
.edge-gallery-box { position: relative; width: 100%; overflow: hidden; cursor: grab; touch-action: none; outline: none; background: var(--ql-bg, #f3f2ee); border-radius: var(--ql-r-4, 24px); font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); }
.edge-gallery-box:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: -2px; }
@media (prefers-reduced-motion: reduce) { .edge-gallery-box { scroll-behavior: auto; } }
`;

export function Demo() {
  return <EdgeDistortionGallery height={800} style={{ borderRadius: 0 }} />;
}
