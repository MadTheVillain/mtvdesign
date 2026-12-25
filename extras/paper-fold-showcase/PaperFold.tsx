"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * PaperFold (Paper Fold Showcase): one poster on a quiet stage. Hover and the paper bends toward the pointer with a
 * halftone print showing through; click and it folds diagonally from the bottom-left corner like cloth, flips over and
 * hands you the next chapter (React 18/19 + TypeScript + three).
 *
 * The posters are drawn in code (canvas) from the page colors, so there are no pictures to load. Pass `draw` to paint
 * your own. The component fills its container: give the parent a height (for example 100vh).
 * SSR-safe (WebGL starts in an effect), CSS scoped under .pfs.
 * Reduced motion: no ambient waves and no autoplay; it only redraws while you hover or fold.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import * as THREE from "three";

export type PaperFoldColors = { ink: string; paper: string; paper2: string };
export type PaperFoldChapter = {
  title: string;
  credit: string;
  /** which built-in poster to draw (0 to 5, then it repeats); defaults to the chapter's position */
  art?: number;
};
export type PaperFoldProps = {
  chapters?: PaperFoldChapter[];
  /** paint your own poster: (ctx, width, height, index, colors) */
  draw?: (ctx: CanvasRenderingContext2D, w: number, h: number, index: number, colors: PaperFoldColors) => void;
  brand?: string;                        // top-left word after the dot ("Prints")
  brandMark?: string;                    // the word before the dot ("quantlab")
  meta?: string[];                       // top-right words
  eyebrow?: string;                      // small line above the title on the poster
  labels?: Partial<{ chapter: string; photo: string; hint: string; of: string }>;
  grain?: boolean;
  onFold?: (from: number) => void;       // a fold started (real click only)
  onChapterChange?: (index: number, chapter: PaperFoldChapter) => void;
  autoplay?: boolean;                    // demo: hover + fold by itself until touched (false)
  autoplayIdle?: number;
  className?: string;
  style?: CSSProperties;
};

const DEMO: PaperFoldChapter[] = [
  { title: "Quiet Hours", credit: "Plate one" },
  { title: "Ochre and Static", credit: "Plate two" },
  { title: "Long Shadow", credit: "Plate three" },
  { title: "Room Four", credit: "Plate four" },
  { title: "North Wind", credit: "Plate five" },
  { title: "Slow Burn", credit: "Plate six" },
];
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** Reads a CSS color (token plus fallback) as an opaque rgb string. */
function resolveCss(host: HTMLElement, expr: string): string {
  const d = document.createElement("span");
  d.style.color = expr; d.style.display = "none"; host.appendChild(d);
  const c = getComputedStyle(d).color; host.removeChild(d);
  const n = (c.match(/[\d.]+/g) || ["17", "17", "16"]).map(Number), k = /^color\(/.test(c) ? 255 : 1;
  return `rgb(${Math.round(n[0] * k)},${Math.round(n[1] * k)},${Math.round(n[2] * k)})`;
}
const rgb01 = (c: string) => (c.match(/[\d.]+/g) || ["250", "249", "246"]).slice(0, 3).map((v) => Number(v) / 255);

/** Six built-in poster designs. */
function paintPoster(ctx: CanvasRenderingContext2D, w: number, h: number, i: number, C: PaperFoldColors) {
  const kind = ((i % 6) + 6) % 6, dark = kind === 0 || kind === 3;
  const bg = dark ? C.ink : kind === 2 || kind === 5 ? C.paper2 : C.paper, fg = dark ? C.paper : C.ink;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); ctx.fillStyle = fg; ctx.strokeStyle = fg;
  if (kind === 0) {
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.44, w * 0.3, 0, 6.2832); ctx.fill();
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(w * 0.62, h * 0.38, w * 0.24, 0, 6.2832); ctx.fill();
  } else if (kind === 1) {
    for (let k = 0; k < 7; k++) { const rr = w * (0.42 - k * 0.055); ctx.globalAlpha = k % 2 ? 0.45 : 1; ctx.beginPath(); ctx.arc(w / 2, h * 0.66, rr, Math.PI, 0); ctx.lineTo(w / 2 + rr, h * 0.8); ctx.lineTo(w / 2 - rr, h * 0.8); ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = 1;
  } else if (kind === 2) {
    ctx.lineWidth = 5;
    for (let k = 1; k < 14; k++) { ctx.globalAlpha = 1 - k * 0.055; ctx.beginPath(); ctx.arc(w * 0.3, h * 0.58, k * w * 0.075, 0, 6.2832); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(w * 0.3, h * 0.58, w * 0.05, 0, 6.2832); ctx.fill();
  } else if (kind === 3) {
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-0.5);
    for (let k = -16; k < 16; k++) { ctx.globalAlpha = 0.25 + 0.75 * ((k + 16) / 32); ctx.fillRect(-w, k * 46, w * 2, 14 + (k + 16) * 0.6); }
    ctx.restore(); ctx.globalAlpha = 1;
  } else if (kind === 4) {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 22; x++) { const d = Math.hypot(x - 15, y - 10) / 26; ctx.beginPath(); ctx.arc(w * 0.08 + x * (w * 0.84) / 21, h * 0.08 + y * (h * 0.72) / 31, Math.max(1.5, 14 * (1 - d)), 0, 6.2832); ctx.fill(); }
  } else {
    ctx.beginPath(); ctx.arc(w * 0.7, h * 0.28, w * 0.12, 0, 6.2832); ctx.fill(); ctx.lineWidth = 7;
    for (let k = 0; k < 10; k++) { ctx.globalAlpha = 1 - k * 0.08; ctx.beginPath(); for (let x = 0; x <= w; x += 8) { const y = h * (0.46 + k * 0.05) + Math.sin(x * 0.018 + k * 0.7) * 28; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
}
const VERT = `varying vec2 vUv;
uniform float uTime, uAmplitude, uFoldProgress, uPointerStrength, uPointerAmplitude, uHalftoneDotSize, uHalftoneStrength, uMorphProgress, uDistortionStrength, uPointerActive;
uniform vec2 uFoldOrigin, uPointer, uHalftoneSize;
mat4 rotation3d(vec3 axis, float angle) {
  axis = normalize(axis); float s = sin(angle), c = cos(angle), oc = 1.0 - c;
  return mat4(oc*axis.x*axis.x + c, oc*axis.x*axis.y - axis.z*s, oc*axis.z*axis.x + axis.y*s, 0.0,
    oc*axis.x*axis.y + axis.z*s, oc*axis.y*axis.y + c, oc*axis.y*axis.z - axis.x*s, 0.0,
    oc*axis.z*axis.x - axis.y*s, oc*axis.y*axis.z + axis.x*s, oc*axis.z*axis.z + c, 0.0, 0.0, 0.0, 0.0, 1.0);
}
void main() {
  vUv = uv; vec3 p = position;
  float cornerDist = length(uv - uFoldOrigin), cornerAnchor = smoothstep(0.0, 0.35, cornerDist);
  float distFromFold = cornerDist - uFoldProgress * 2.2, fw = 0.85;
  float inFold = smoothstep(-fw, 0.0, distFromFold) * (1.0 - smoothstep(0.0, fw * 0.7, distFromFold));
  float foldAngle = 0.0;
  if (distFromFold < 0.0) foldAngle = smoothstep(-fw * 1.2, 0.0, distFromFold) * uFoldProgress * 0.7;
  float crease = inFold * cornerAnchor * uAmplitude * 0.7 * (1.0 + sin(distFromFold * 4.0 + uTime * 2.0) * 0.1);
  float fr = foldAngle * uAmplitude * 0.5; mat2 R = mat2(cos(fr), -sin(fr), sin(fr), cos(fr));
  float rotMask = smoothstep(0.0, -fw * 1.5, distFromFold);
  vec2 rp = mix(position.xy, (R * (position.xy - vec2(0.5)) + vec2(0.5)), rotMask * cornerAnchor);
  p.xy = mix(position.xy, rp, uFoldProgress * 0.35);
  float r1 = smoothstep(-fw*2.5, -fw*0.9, distFromFold) * (1.0 - smoothstep(-fw*0.9, 0.0, distFromFold));
  float r2 = smoothstep(-fw*4.0, -fw*2.2, distFromFold) * (1.0 - smoothstep(-fw*2.2, -fw*1.3, distFromFold));
  float r3 = smoothstep(-fw*6.0, -fw*3.5, distFromFold) * (1.0 - smoothstep(-fw*3.5, -fw*2.5, distFromFold));
  float settle = (r1 * 0.18 * sin(distFromFold * 7.5 + uTime * 2.0) + r2 * 0.12 * sin(distFromFold * 6.0 + uTime * 1.5 + 1.2) + r3 * 0.08 * sin(distFromFold * 4.5 + uTime * 1.1 + 2.3)) * uAmplitude * cornerAnchor;
  float pdist = length(uv - uPointer);
  float pd = pow(smoothstep(0.35, 0.0, pdist), 2.0) * (sin(pdist * 12.0 - uTime * 0.3) * 0.5 + 0.5) * uDistortionStrength * uPointerActive * 0.08;
  float bend = pow(smoothstep(0.6, 0.0, pdist), 1.8);
  float pr = bend * uPointerStrength * uPointerAmplitude * 0.7 + bend * uPointerStrength * uPointerAmplitude * 0.2 * sin(pdist * 12.0 + uTime * 3.0);
  pr *= uPointerActive;
  float w1 = sin(uv.x * 10.05 + uTime * 1.1) * sin(uv.y * 8.8 + uTime * 0.9) * uAmplitude * 0.06 * (1.0 - uFoldProgress * 0.5);
  float w2 = sin((uv.x + uv.y) * 6.28 + uTime * 0.7) * sin((uv.x - uv.y) * 5.65 + uTime * 0.5) * uAmplitude * 0.04 * (1.0 - uFoldProgress * 0.4);
  float drape = sin(uv.y * 4.71) * uAmplitude * 0.03 * (1.0 - uFoldProgress * 0.7);
  float ha = 0.35; mat2 HR = mat2(cos(ha), -sin(ha), sin(ha), cos(ha));
  vec2 hu = (HR * ((uv - 0.5) * uHalftoneSize) + 0.5 * uHalftoneSize) / uHalftoneDotSize;
  float hdot = smoothstep(0.48, 0.2, length(fract(hu) - 0.5));
  float hdisp = uMorphProgress * uHalftoneStrength * (hdot - 0.5) * 0.08;
  p.z = pr + pd + hdisp + drape + settle + w1 + w2 + crease;
  float fp2 = smoothstep(0.0 + uv.x * 0.3, 0.8 + uv.x * 0.2, uFoldProgress);
  p = (rotation3d(vec3(0.5 * (1.0 - fp2), 1.0, 0.0), 3.14 * fp2) * vec4(p, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const FRAG = `uniform sampler2D uTexture; uniform vec2 vUvScale, uPointer, uHalftoneSize; uniform float uOpacity, uHalftoneDotSize, uHalftoneStrength, uMorphProgress, uTime; uniform vec3 uHalftoneColor;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 uv2 = vUv; if (!gl_FrontFacing) uv2.x = 1.0 - uv2.x;
  vec2 uv = (uv2 - 0.5) * vUvScale + 0.5;
  vec4 color = texture2D(uTexture, uv);
  float luma = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
  float ha = 0.35; mat2 HR = mat2(cos(ha), -sin(ha), sin(ha), cos(ha));
  vec2 hu = (HR * ((uv - 0.5) * uHalftoneSize) + 0.5 * uHalftoneSize) / uHalftoneDotSize;
  float d = length(fract(hu) - 0.5), dr = mix(0.26, 0.68, 1.0 - luma), dotMask = smoothstep(dr, dr - 0.02, d);
  float s = uHalftoneStrength, e = s < 0.5 ? 2.0 * s * s : 1.0 - 2.0 * (1.0 - s) * (1.0 - s);
  float noise = (hash((uv - uPointer) * 60.0) - 0.5) * 0.04;
  float reveal = 1.0 - smoothstep(e * 1.4 - 0.4, e * 1.4, distance(uv, uPointer) + noise);
  float blend = clamp(smoothstep(0.0, 1.0, s) * (1.0 - uMorphProgress) * 1.2, 0.0, 1.0) * reveal;
  vec3 paper = mix(color.rgb, uHalftoneColor, 0.85), dots = mix(paper, color.rgb, dotMask);
  vec3 c = mix(mix(color.rgb, dots, blend), color.rgb, uMorphProgress);
  c += (hash(uv * 900.0) - 0.5) * 0.06 + (hash(uv * 240.0 + 5.7) - 0.5) * 0.035 + (hash(vec2(floor(uv.y * 600.0), 3.1)) - 0.5) * 0.02;
  c = mix(c, c * vec3(1.02, 0.98, 0.92), blend * 0.4);
  gl_FragColor = vec4(c, color.a * uOpacity);
}`;

export default function PaperFold({
  chapters = DEMO, draw, brand = "Prints", brandMark = "quantlab", meta = ["Vol. 001", "Paper fold studies", "2026"], eyebrow = "Featured edition",
  labels, grain = true, onFold, onChapterChange,
  autoplay = false, autoplayIdle = 6000, className, style,
}: PaperFoldProps) {
  const L = { chapter: "Chapter", photo: "Print", hint: "Click the poster to fold", of: "of", ...labels };
  const [idx, setIdx] = useState(0);
  const [folding, setFolding] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null), posterRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null);
  const api = useRef<{ fold: () => void; hover: (on: boolean, u?: number, v?: number) => void } | null>(null);
  const touring = useRef(false);
  const cfg = useRef({ chapters, draw, onFold, onChapterChange }); cfg.current = { chapters, draw, onFold, onChapterChange };

  useEffect(() => {
    const canvas = canvasRef.current, stage = stageRef.current, poster = posterRef.current;
    if (!canvas || !stage || !poster) return;
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const colors: PaperFoldColors = { ink: resolveCss(stage, "var(--ql-text, #111110)"), paper: resolveCss(stage, "var(--ql-surface-1, #faf9f6)"), paper2: resolveCss(stage, "var(--ql-surface-3, #e5e3dc)") };
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000); camera.position.z = 5;
    const U: Record<string, { value: any }> = {
      uTime: { value: 0 }, uAmplitude: { value: 0 }, uFoldProgress: { value: 0 }, uFoldOrigin: { value: new THREE.Vector2(0, 0) },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) }, uPointerStrength: { value: 1 }, uPointerAmplitude: { value: 0.6 },
      uHalftoneSize: { value: new THREE.Vector2(1, 1) }, uHalftoneDotSize: { value: 6.5 }, uHalftoneStrength: { value: 0 },
      uHalftoneColor: { value: new THREE.Vector3(...(rgb01(colors.paper) as [number, number, number])) }, uMorphProgress: { value: 1 }, uTexture: { value: null },
      vUvScale: { value: new THREE.Vector2(1, 1) }, uOpacity: { value: 0 }, uDistortionStrength: { value: 0.6 }, uPointerActive: { value: 0 },
    };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 90, 90), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, side: THREE.DoubleSide }));
    scene.add(mesh);
    // posters drawn in code, one texture per chapter
    const texes: THREE.CanvasTexture[] = cfg.current.chapters.map((ch, i) => {
      const cv = document.createElement("canvas"); cv.width = 600; cv.height = 800;
      const ctx = cv.getContext("2d")!;
      if (cfg.current.draw) cfg.current.draw(ctx, 600, 800, i, colors); else paintPoster(ctx, 600, 800, ch.art ?? i, colors);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; return t;
    });
    let cur = 0, folding = false, foldStart = 0, alive = true, needs = 90;
    const cover = (tex: THREE.Texture) => {
      const im = tex.image as HTMLCanvasElement, r = poster.getBoundingClientRect();
      const ia = im.width / im.height, pa = r.width / r.height;
      U.vUvScale.value.set(ia > pa ? pa / ia : 1, ia > pa ? 1 : ia / pa);
    };
    const load = (i: number) => {
      if (!texes.length || !alive) return;
      const tex = texes[i % texes.length];
      U.uTexture.value = tex; cover(tex); U.uOpacity.value = 1; needs = 90;
    };
    load(0);
    const place = () => {
      const c = canvas.getBoundingClientRect(), r = poster.getBoundingClientRect();
      if (!c.width || !c.height) return;
      renderer.setSize(c.width, c.height, false); camera.aspect = c.width / c.height; camera.updateProjectionMatrix();
      const vh = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z, vw = vh * camera.aspect;
      mesh.scale.set((r.width / c.width) * vw, (r.height / c.height) * vh, 1);
      mesh.position.set(((r.left + r.width / 2 - c.left) / c.width - 0.5) * vw, -((r.top + r.height / 2 - c.top) / c.height - 0.5) * vh, 0);
      U.uHalftoneSize.value.set(r.width * 0.06, r.height * 0.06);
    };
    let ht = 0, pt = 0.6;
    const pTarget = new THREE.Vector2(0.5, 0.5);
    const hover = (on: boolean, u?: number, v?: number) => {
      if (u !== undefined && v !== undefined) pTarget.set(u, v);
      U.uPointerActive.value = on ? 1 : 0; ht = on ? 0.7 : 0; pt = on ? 0.9 : 0.6; needs = 120;
    };
    const fold = () => {
      if (folding) return; folding = true; needs = 120; setFolding(true); foldStart = performance.now();
      U.uFoldOrigin.value.set(0, 0); U.uMorphProgress.value = 0; U.uHalftoneStrength.value = 1;
    };
    api.current = { fold, hover };
    const bell = (f: number) => f < 0.4 ? 1 - Math.pow(1 - f / 0.4, 4) : f <= 0.6 ? 1 : Math.pow((1 - f) / 0.4, 4);
    const t0 = performance.now(); let raf = 0;
    const tick = (now: number) => {
      if (still && !folding && needs <= 0) { raf = requestAnimationFrame(tick); return; }
      needs--;
      const t = still ? 0 : (now - t0) / 1000; U.uTime.value = t; place();
      U.uPointer.value.lerp(pTarget, 0.08);
      if (folding) {
        const f = Math.min(1, (now - foldStart) / 1800);
        U.uFoldProgress.value = -(Math.cos(Math.PI * f) - 1) / 2; U.uAmplitude.value = 0.5 * bell(f);
        const k = Math.min(1, f / 0.35); U.uHalftoneStrength.value = 1 - k; U.uMorphProgress.value = k;
        if (f >= 1) {
          folding = false; const n = cfg.current.chapters.length || 1; cur = (cur + 1) % n;
          setIdx(cur); setFolding(false); load(cur);
          U.uFoldProgress.value = 0; U.uMorphProgress.value = 1; U.uHalftoneStrength.value = 0;
          if (!touring.current) cfg.current.onChapterChange?.(cur, cfg.current.chapters[cur]);
        }
      } else {
        U.uHalftoneStrength.value += (ht - U.uHalftoneStrength.value) * 0.06;
        U.uPointerAmplitude.value += (pt - U.uPointerAmplitude.value) * 0.08;
        const wake = still ? 0 : 1;
        U.uAmplitude.value += ((0.08 + Math.sin(t * 0.6) * 0.02) * wake - U.uAmplitude.value) * 0.05;
      }
      renderer.render(scene, camera); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const uvOf = (e: PointerEvent) => { const r = poster.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height] as const; };
    const enter = (e: PointerEvent) => { if (!e.isTrusted) return; const [u, v] = uvOf(e); hover(true, u, v); };
    const move = (e: PointerEvent) => { if (!e.isTrusted) return; const [u, v] = uvOf(e); pTarget.set(u, v); };
    const leave = (e: PointerEvent) => { if (e.isTrusted) hover(false); };
    poster.addEventListener("pointerenter", enter); poster.addEventListener("pointermove", move); poster.addEventListener("pointerleave", leave);
    return () => {
      alive = false; cancelAnimationFrame(raf); api.current = null;
      poster.removeEventListener("pointerenter", enter); poster.removeEventListener("pointermove", move); poster.removeEventListener("pointerleave", leave);
      texes.forEach((t) => t.dispose()); mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); renderer.dispose();
    };
  }, []);

  const click = () => { if (folding) return; if (!touring.current) onFold?.(idx); api.current?.fold(); };

  // demo: the pointer drifts over the poster, then it folds; first real touch stops it
  const play = autoplay;
  useEffect(() => {
    const stage = stageRef.current;
    if (!play || !stage || typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let run = 0, idle = 0, raf = 0;
    const wait = (ms: number, me: number) => new Promise<void>((ok, no) => setTimeout(() => (me === run ? ok() : no()), ms));
    const tour = async () => {
      const me = ++run; touring.current = true;
      try {
        await wait(2500, me);
        for (;;) {
          const t0 = performance.now();
          api.current?.hover(true, 0.3, 0.6);
          await new Promise<void>((ok, no) => { const s = (n: number) => { if (me !== run) return no(); const k = (n - t0) / 1600; api.current?.hover(true, 0.3 + 0.4 * k, 0.6 - 0.25 * Math.sin(k * 3)); if (k < 1) raf = requestAnimationFrame(s); else ok(); }; raf = requestAnimationFrame(s); });
          api.current?.hover(false); await wait(400, me);
          api.current?.fold(); await wait(3000, me);
        }
      } catch { /* stopped */ }
    };
    const stop = (e: Event) => { if (!e.isTrusted) return; run++; cancelAnimationFrame(raf); touring.current = false; clearTimeout(idle); idle = window.setTimeout(tour, autoplayIdle); };
    tour();
    const evs = ["pointerdown", "pointermove", "touchstart", "wheel"] as const;
    evs.forEach((ev) => stage.addEventListener(ev, stop, { passive: true }));
    return () => { run++; cancelAnimationFrame(raf); touring.current = false; clearTimeout(idle); evs.forEach((ev) => stage.removeEventListener(ev, stop)); };
  }, [play, autoplayIdle]);

  const n = chapters.length, ch = chapters[idx % Math.max(1, n)];
  const pad = (k: number) => String(k).padStart(2, "0");
  const inner = (
    <div ref={stageRef} className={"pfs-stage" + (folding ? " folding" : "")}>
      <canvas ref={canvasRef} className="pfs-canvas" aria-hidden="true" />
      <div className="pfs-top">
        <div className="pfs-brand">{brandMark}<span className="pfs-dot">.</span> {brand}</div>
        <div className="pfs-meta">{meta.map((m) => <span key={m}>{m}</span>)}</div>
      </div>
      <div className="pfs-side pfs-l"><span>{L.chapter}</span><b>{ch?.title}</b></div>
      <div ref={posterRef} className="pfs-poster" role="button" tabIndex={0} aria-label={`${ch?.title}. ${L.hint}`} onClick={click} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); click(); } }}>
        <div className="pfs-idx">{ROMAN[idx] ?? idx + 1}</div>
        <div className="pfs-label">{eyebrow}<span className="pfs-title">{ch?.title}</span></div>
      </div>
      <div className="pfs-side pfs-r"><span>{L.photo}</span><b>{ch?.credit}</b></div>
      <div className="pfs-hint"><i />{L.hint}</div>
      <div className="pfs-count"><b>{pad(idx + 1)}</b><span>{L.of} {pad(n)}</span></div>
      {grain && <div className="pfs-grain" aria-hidden="true" />}
    </div>
  );
  return (
    <div className={"pfs" + (className ? " " + className : "")} style={style}>
      {inner}
      <style>{CSS}</style>
    </div>
  );
}

const CSS = `/* shield: a site's own resets must not change the component */
:where(.pfs) { line-height: normal; -webkit-text-size-adjust: auto; }
:where(.pfs) :where(*), :where(.pfs) :where(*)::before, :where(.pfs) :where(*)::after { box-sizing: border-box; margin: 0; padding: 0; border: 0 solid; }
:where(.pfs) :where(canvas) { display: block; max-width: none; }

.pfs { box-sizing: border-box; position: relative; width: 100%; height: 100%; color: var(--ql-text, #111110); font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); }
.pfs .pfs-stage { position: relative; width: 100%; height: 100%; min-height: 420px; background: var(--ql-bg, #f3f2ee); display: flex; align-items: center; justify-content: center; overflow: hidden; container-type: size; }
.pfs .pfs-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 15; }
.pfs .pfs-top { position: absolute; top: 0; left: 0; right: 0; z-index: 30; display: flex; justify-content: space-between; align-items: center; padding: 24px 32px; }
.pfs .pfs-brand { font: 600 var(--ql-t-20, 1.25rem)/1 var(--ql-font-display, var(--ql-font, Inter, sans-serif)); letter-spacing: -.03em; }
.pfs .pfs-meta { display: flex; gap: 22px; font-size: var(--ql-t-11, .6875rem); letter-spacing: .18em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); }
.pfs .pfs-poster { position: relative; width: min(30cqw, 380px, 46cqh); aspect-ratio: 3 / 4; cursor: pointer; outline: none; }
.pfs .pfs-poster:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 8px; }
.pfs .pfs-label { position: absolute; left: 12px; bottom: 12px; z-index: 20; max-width: calc(100% - 24px); padding: 8px 14px; border-radius: var(--ql-r-3, 16px); background: var(--ql-surface-1, #faf9f6); color: var(--ql-text, #111110); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09), 0 1px 2px rgba(17,17,16,.05)); font-size: var(--ql-t-11, .6875rem); letter-spacing: .16em; text-transform: uppercase; transition: opacity var(--ql-m-move, 400ms) ease; }
.pfs .pfs-title { display: block; margin-top: 3px; font: 600 var(--ql-t-16, 1rem)/1.2 var(--ql-font-display, var(--ql-font, Inter, sans-serif)); letter-spacing: -.02em; text-transform: none; }
.pfs .pfs-idx { position: absolute; right: 12px; top: 12px; z-index: 20; min-width: 36px; height: 36px; padding: 0 10px; display: grid; place-items: center; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-1, #faf9f6); color: var(--ql-text, #111110); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09), 0 1px 2px rgba(17,17,16,.05)); font: 600 var(--ql-t-13, .8125rem)/1 var(--ql-font, Inter, sans-serif); transition: opacity var(--ql-m-move, 400ms) ease; }
.pfs .folding .pfs-label, .pfs .folding .pfs-idx { opacity: 0; }
.pfs .pfs-side { position: absolute; top: 50%; transform: translateY(-50%); z-index: 20; display: flex; flex-direction: column; gap: 6px; transition: opacity var(--ql-m-move, 400ms) ease; }
.pfs .pfs-side span { font-size: var(--ql-t-11, .6875rem); letter-spacing: .24em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); }
.pfs .pfs-side b { font: 600 var(--ql-t-20, 1.25rem)/1.2 var(--ql-font-display, var(--ql-font, Inter, sans-serif)); letter-spacing: -.03em; }
.pfs .pfs-l { left: 48px; }
.pfs .pfs-r { right: 48px; text-align: right; }
.pfs .pfs-hint { position: absolute; bottom: 30px; left: 50%; transform: translateX(-50%); z-index: 20; display: flex; align-items: center; gap: 10px; white-space: nowrap; font-size: var(--ql-t-11, .6875rem); letter-spacing: .32em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); transition: opacity var(--ql-m-move, 400ms) ease; }
.pfs .pfs-hint i { width: 6px; height: 6px; border-radius: 50%; background: var(--ql-text, #111110); animation: pfs-pulse 2s ease-in-out infinite; }
@keyframes pfs-pulse { 0%, 100% { opacity: .3; transform: scale(1); } 50% { opacity: 1; transform: scale(1.4); } }
.pfs .folding .pfs-side, .pfs .folding .pfs-hint { opacity: .25; }
.pfs .pfs-count { position: absolute; right: 32px; bottom: 26px; z-index: 20; text-align: right; }
.pfs .pfs-count b { display: block; font: 600 var(--ql-t-40, 2.5rem)/1 var(--ql-font-display, var(--ql-font, Inter, sans-serif)); letter-spacing: -.04em; }
.pfs .pfs-count span { font-size: var(--ql-t-11, .6875rem); letter-spacing: .2em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); }
.pfs .pfs-grain { position: absolute; inset: 0; z-index: 200; pointer-events: none; opacity: .35; background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/><feColorMatrix values='0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .08 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>"); }
@container (max-width: 700px) {
  .pfs .pfs-meta span:not(:first-child) { display: none; }
  .pfs .pfs-side { display: none; }
  .pfs .pfs-poster { width: min(62cqw, 46cqh * .75); }
  .pfs .pfs-top { padding: 20px; }
  .pfs .pfs-count { right: 20px; bottom: 20px; }
  .pfs .pfs-count b { font-size: var(--ql-t-28, 1.75rem); }
  .pfs .pfs-hint { bottom: 90px; letter-spacing: .22em; }
}
@media (prefers-reduced-motion: reduce) { .pfs .pfs-hint i { animation: none; } }
`;

export function Demo() {
  return (
    <div style={{ height: 800 }}>
      <PaperFold />
    </div>
  );
}
