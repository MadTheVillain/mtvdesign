"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * HelixRibbon: a looping, twisting 3D ribbon of poster cards threads in front of and behind a giant word.
 * Scroll, drag or use the arrow keys to make the ribbon flow, move the pointer to turn it, and switch to a
 * "Double Roller" view (two rolling cylinders of posters) with the button top right.
 * React 18/19 + TypeScript + three (WebGL). Seven poster designs are drawn in code from the theme tokens, or pass
 * `renderPoster` to draw your own.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import * as THREE from "three";

export type HelixMode = "ribbon" | "roller";
export type PosterPalette = { text: string; bg: string; s1: string; s2: string; s3: string; up: string; down: string; onAccent: string; accent: string; font: string };

export type HelixRibbonProps = {
  word?: string;                          // giant background word ("PORTFOLIO")
  hint?: string;                          // bottom label
  toRollerLabel?: string;                 // button text in ribbon mode
  toRibbonLabel?: string;                 // button text in roller mode
  renderPoster?: (ctx: CanvasRenderingContext2D, index: number, w: number, h: number, palette: PosterPalette) => void; // draw your own poster (index 0 to 6)
  initialMode?: HelixMode;                // "ribbon"
  idleSpeed?: number;                     // idle drift per frame (0.002)
  height?: string;                        // section height ("100dvh")
  onModeChange?: (mode: HelixMode) => void;
  onFlow?: (delta: number, source: "wheel" | "drag" | "key") => void;
  className?: string;
  style?: CSSProperties;
};

const CSS = `
.helixr-root, .helixr-root *, .helixr-root *::before, .helixr-root *::after { box-sizing: border-box; }
.helixr-root { position: relative; width: 100%; overflow: hidden; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); background: var(--ql-bg, #f3f2ee); color: var(--ql-text, #111110); }
.helixr-stage { position: absolute; inset: 0; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; }
.helixr-stage.drag { cursor: grabbing; }
.helixr-stage:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: -4px; }
.helixr-grid { position: absolute; inset: 0; display: flex; justify-content: space-between; padding: 0 10%; z-index: 1; pointer-events: none; }
.helixr-line { width: 1px; height: 100%; background: var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.helixr-gl { position: absolute; inset: 0; z-index: 10; }
.helixr-gl canvas { display: block; width: 100% !important; height: 100% !important; }
.helixr-hint { position: absolute; bottom: 30px; left: 50%; transform: translateX(-50%); font-size: var(--ql-t-12, .75rem); letter-spacing: .2em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); z-index: 20; white-space: nowrap; pointer-events: none; }
.helixr-btn { position: absolute; top: 24px; right: 24px; min-height: 44px; padding: 0 22px; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font: 600 var(--ql-t-12, .75rem) var(--ql-font, Inter, sans-serif); letter-spacing: .06em; text-transform: uppercase; cursor: pointer; z-index: 100; box-shadow: 0 1px 2px rgba(0,0,0,.2), 0 10px 24px -8px rgba(0,0,0,.35); transition: transform var(--ql-m-press, 150ms), opacity var(--ql-m-fast, 160ms); }
.helixr-btn:hover { opacity: .88; }
.helixr-btn:active { transform: scale(.97); }
.helixr-btn:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
@media (max-width: 640px) { .helixr-btn { top: 16px; right: 16px; padding: 0 16px; } .helixr-hint { bottom: 18px; letter-spacing: .12em; } }
@media (prefers-reduced-motion: reduce) { .helixr-btn { transition: none; } }
`;

/* ---------- the 7 poster designs (drawn into a w x h region at 0,0, from the theme palette) ---------- */
function drawDesign(ctx: CanvasRenderingContext2D, index: number, w: number, h: number, P: PosterPalette) {
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const F = (wt: number, px: number) => `${wt} ${px}px ${P.font}`;
  switch (index) {
    case 0:
      ctx.fillStyle = P.accent; ctx.fillRect(0, 0, w, h);
      ctx.font = F(800, 110);
      [P.onAccent, P.down, P.onAccent].forEach((c, i) => { ctx.fillStyle = c; ctx.fillText("ORDER", w / 2, h * (0.25 + i * 0.25)); });
      break;
    case 1:
      ctx.fillStyle = P.s3; ctx.fillRect(0, 0, w, h);
      ctx.textAlign = "left";
      ctx.fillStyle = P.text; ctx.globalAlpha = 0.6; ctx.font = F(600, 36); ctx.fillText("Issue 28", 40, h * 0.2); ctx.globalAlpha = 1;
      ctx.fillStyle = P.text; ctx.font = F(800, 75);
      ctx.fillText("SUNDAY", 40, h * 0.45); ctx.fillText("NOTES", 40, h * 0.65); ctx.fillText("CLUB", 40, h * 0.85);
      break;
    case 2: {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, P.s1); g.addColorStop(0.55, P.s3); g.addColorStop(1, P.accent);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = P.text; ctx.globalAlpha = 0.25; ctx.lineWidth = 4;
      for (let i = 1; i <= 15; i++) { ctx.beginPath(); ctx.arc(w / 2, h / 2, i * 20, 0, Math.PI * 2); ctx.stroke(); }
      break;
    }
    case 3:
      ctx.fillStyle = P.s1; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = P.text; ctx.globalAlpha = 0.06; ctx.font = F(800, 280);
      ctx.fillText("UP", w / 2, h * 0.35); ctx.fillText("DWN", w / 2, h * 0.9);
      ctx.globalAlpha = 1; ctx.fillStyle = P.text; ctx.font = F(700, 45);
      ctx.fillText("SCROLL \u2193", w / 2, h * 0.4); ctx.fillText("EXPLORE \u2192", w / 2, h * 0.6);
      break;
    case 4: {
      ctx.fillStyle = P.s2; ctx.fillRect(0, 0, w, h);
      const r = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.4);
      r.addColorStop(0, P.text); r.addColorStop(1, P.accent);
      ctx.fillStyle = r; ctx.beginPath(); ctx.arc(w / 2, h / 2, w * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = P.onAccent; ctx.globalAlpha = 0.6; ctx.lineWidth = 15;
      ctx.beginPath(); ctx.arc(w / 2, h / 2, w * 0.3, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 5:
      ctx.fillStyle = P.up; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = P.onAccent; ctx.font = F(800, 110);
      ctx.fillText("CAUTION", w / 2, h * 0.4); ctx.fillText("ZONE", w / 2, h * 0.65);
      ctx.strokeStyle = P.onAccent; ctx.lineWidth = 20; ctx.strokeRect(40, 40, w - 80, h - 80);
      break;
    default:
      ctx.fillStyle = P.accent; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = P.onAccent; ctx.globalAlpha = 0.08; ctx.font = F(800, 350); ctx.fillText("07", w / 2, h * 0.6);
      ctx.globalAlpha = 1; ctx.font = F(800, 65);
      ctx.fillText("PUSHING", w / 2, h * 0.4); ctx.fillText("FORWARD", w / 2, h * 0.55);
  }
  ctx.restore();
}

export default function HelixRibbon({
  word = "PORTFOLIO",
  hint = "Scroll or drag to explore",
  toRollerLabel = "Switch to double roller",
  toRibbonLabel = "Switch to ribbon",
  renderPoster,
  initialMode = "ribbon",
  idleSpeed = 0.002,
  height = "100dvh",
  onModeChange,
  onFlow,
  className,
  style,
}: HelixRibbonProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const glRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<HelixMode>(initialMode);
  const [drag, setDrag] = useState(false);
  const [themeKey, setThemeKey] = useState(0);
  const modeRef = useRef(mode); modeRef.current = mode;
  const cb = useRef({ onModeChange, onFlow, renderPoster }); cb.current = { onModeChange, onFlow, renderPoster };
  const api = useRef<{ push: (v: number) => void; look: (x: number, y: number) => void } | null>(null);

  const toggle = () => {
    const next: HelixMode = modeRef.current === "ribbon" ? "roller" : "ribbon";
    setMode(next);
    cb.current.onModeChange?.(next);
  };

  /* repaint when the theme attribute changes */
  useEffect(() => {
    const root = rootRef.current; if (!root) return;
    const mo = new MutationObserver(() => setThemeKey((k) => k + 1));
    const watch = [document.documentElement, root.closest("[data-theme]")].filter((x, i, a): x is Element => !!x && a.indexOf(x) === i);
    watch.forEach((el) => mo.observe(el, { attributes: true, attributeFilter: ["data-theme", "class"] }));
    return () => mo.disconnect();
  }, []);

  /* three.js scene */
  useEffect(() => {
    const stage = stageRef.current, host = glRef.current;
    if (!stage || !host) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return; }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cs = getComputedStyle(host);
    const tok = (n: string, f: string) => cs.getPropertyValue(n).trim() || f;
    const pal: PosterPalette = {
      text: tok("--ql-text", "#111110"), bg: tok("--ql-bg", "#f3f2ee"), s1: tok("--ql-surface-1", "#faf9f6"), s2: tok("--ql-surface-2", "#eeede8"), s3: tok("--ql-surface-3", "#e5e3dc"),
      up: tok("--ql-up", "#0b6e4d"), down: tok("--ql-down", "#b3261e"), onAccent: tok("--ql-on-accent", "#faf9f6"), accent: tok("--ql-accent", "#111110"),
      font: tok("--ql-font-display", "") || tok("--ql-font", "Inter, sans-serif"),
    };
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const helix = new THREE.Group(); scene.add(helix);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 8000);
    camera.position.set(0, 0, 1500);

    /* background word */
    const wc = document.createElement("canvas"); wc.width = 4096; wc.height = 1024;
    const wx = wc.getContext("2d")!;
    wx.fillStyle = pal.text; wx.font = `800 560px ${pal.font}`; wx.textAlign = "center"; wx.textBaseline = "middle";
    wx.fillText(word, 2048, 512, 3900);
    const wordTex = new THREE.CanvasTexture(wc); wordTex.colorSpace = THREE.SRGBColorSpace;
    const wordMesh = new THREE.Mesh(new THREE.PlaneGeometry(4096, 1200), new THREE.MeshBasicMaterial({ map: wordTex, transparent: true, alphaTest: 0.1 }));
    scene.add(wordMesh);

    /* lights (x PI: three r155+ dropped the legacy light scale) */
    const P = Math.PI;
    scene.add(new THREE.AmbientLight(0xffffff, 0.2 * P));
    const key = new THREE.DirectionalLight(0xffffff, 2.0 * P); key.position.set(200, 400, 400); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.001; scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.3 * P); fill.position.set(-300, -200, -200); scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 1.2 * P); rim.position.set(0, 500, -600); scene.add(rim);

    /* atlases */
    const ribbonCv = document.createElement("canvas"); ribbonCv.width = 512; ribbonCv.height = 512 * 7;
    const rollerCv = document.createElement("canvas"); rollerCv.width = 1024; rollerCv.height = 2048;
    const tile = (ctx: CanvasRenderingContext2D, i: number, x: number, y: number, w: number, h: number) => {
      ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      const draw = cb.current.renderPoster;
      if (draw) draw(ctx, i % 7, w, h, pal); else drawDesign(ctx, i % 7, w, h, pal);
      ctx.restore();
    };
    const a = ribbonCv.getContext("2d")!;
    for (let i = 0; i < 7; i++) {
      tile(a, i, 0, i * 512, 512, 512);
      a.strokeStyle = pal.bg; a.globalAlpha = 0.5; a.lineWidth = 8; a.strokeRect(4, i * 512 + 4, 504, 504); a.globalAlpha = 1;
    }
    const b = rollerCv.getContext("2d")!;
    b.fillStyle = pal.bg; b.fillRect(0, 0, 1024, 2048);
    const pad = 12, cw = 512, ch = 512;
    [0, 1, 2, 3].forEach((d, r) => tile(b, d, pad, r * ch + pad, cw - pad * 2, ch - pad * 2));
    [4, 5, 6, 2, 4].forEach((d, r) => tile(b, d, cw + pad, -ch / 2 + r * ch + pad, cw - pad * 2, ch - pad * 2));
    const mkTex = (cv: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const texRibbon = mkTex(ribbonCv);
    const texR1 = mkTex(rollerCv), texR2 = mkTex(rollerCv);
    texR1.repeat.set(0.5, 1); texR1.offset.set(0, 0);
    texR2.repeat.set(0.5, 1); texR2.offset.set(0.5, 0);
    const matRibbon = new THREE.MeshStandardMaterial({ map: texRibbon, side: THREE.DoubleSide, transparent: true, roughness: 0.3, metalness: 0.1 });
    const matR1 = new THREE.MeshStandardMaterial({ map: texR1, side: THREE.DoubleSide, transparent: false, roughness: 0.3, metalness: 0.1 });
    const matR2 = new THREE.MeshStandardMaterial({ map: texR2, side: THREE.DoubleSide, transparent: false, roughness: 0.3, metalness: 0.1 });

    /* ribbon geometry */
    const SEG = 600, W = 280;
    const verts: number[] = [], uvs: number[] = [], idx: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= SEG; i++) {
      const t = (i / SEG) * Math.PI * 2;
      const p = new THREE.Vector3(Math.sin(t * 2) * 100, Math.cos(t) * 380, Math.sin(t) * 300);
      const tan = new THREE.Vector3(Math.cos(t * 2) * 200, -Math.sin(t) * 380, Math.cos(t) * 300).normalize();
      let bin = new THREE.Vector3().crossVectors(tan, up).normalize();
      if (bin.lengthSq() < 0.001) bin = new THREE.Vector3(1, 0, 0);
      bin.applyAxisAngle(tan, Math.sin(t) * (Math.PI / 2));
      const v1 = p.clone().add(bin.clone().multiplyScalar(W / 2)), v2 = p.clone().add(bin.clone().multiplyScalar(-W / 2));
      verts.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
      uvs.push(0, (i / SEG) * 2, 1, (i / SEG) * 2);
    }
    for (let i = 0; i < SEG; i++) { const a = 2 * i, b = a + 1, cc = 2 * (i + 1), d = cc + 1; idx.push(a, b, cc, b, d, cc); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const ribbon = new THREE.Mesh(geo, matRibbon); ribbon.castShadow = ribbon.receiveShadow = true;
    helix.add(ribbon);

    /* double roller */
    const RAD = 400, CIRC = 2 * Math.PI * RAD;
    const rg = new THREE.PlaneGeometry(650, CIRC, 8, 128);
    const pos = rg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) { const th = (pos.getY(i) / CIRC) * Math.PI * 2; pos.setY(i, Math.sin(th) * RAD); pos.setZ(i, Math.cos(th) * RAD); }
    rg.computeVertexNormals();
    const roller = new THREE.Object3D();
    const r1 = new THREE.Mesh(rg, matR1); r1.position.x = -350;
    const r2 = new THREE.Mesh(rg, matR2); r2.position.x = 350;
    roller.add(r1, r2); helix.add(roller);

    /* state */
    let tx = 0, ty = 0, cx = 0, cy = 0, vel = 0, baseZ = -0.15, baseY = 0;
    api.current = {
      push: (v) => { vel += v; },
      look: (x, y) => { ty = (x - 0.5) * Math.PI * 2; tx = (y - 0.5) * 0.6; },
    };

    const size = () => {
      const w = stage.clientWidth || 1, h = stage.clientHeight || 1, asp = w / h;
      camera.aspect = asp;
      camera.position.z = Math.max(1500, 1250 / (0.8284 * asp));
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    size();
    const ro = new ResizeObserver(size); ro.observe(stage);

    let raf = 0, visible = true;
    const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((en) => { visible = en[0].isIntersecting; }) : null;
    io?.observe(stage);
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      const m = modeRef.current;
      ribbon.visible = m === "ribbon"; roller.visible = m === "roller";
      baseZ = m === "ribbon" ? -0.15 : -0.05; baseY = m === "ribbon" ? 0 : 0.2;
      if (!reduce) {
        if (m === "ribbon") texRibbon.offset.y -= vel;
        else { texR1.offset.y -= vel; texR2.offset.y -= vel; }
        vel += (idleSpeed - vel) * 0.05;
      } else vel = 0;
      cx += (tx - cx) * 0.05; cy += (ty - cy) * 0.05;
      helix.rotation.x = cx; helix.rotation.y = cy + baseY; helix.rotation.z = baseZ;
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io?.disconnect(); api.current = null;
      [geo, rg, wordMesh.geometry].forEach((g) => g.dispose());
      [texRibbon, texR1, texR2, wordTex].forEach((t) => t.dispose());
      [matRibbon, matR1, matR2, wordMesh.material as THREE.Material].forEach((mm) => mm.dispose());
      renderer.dispose(); renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word, idleSpeed, themeKey]);

  /* pointer, drag, wheel, keys */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let down = false, lastY = 0;
    const move = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect();
      api.current?.look((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      if (down) {
        const d = (e.clientY - lastY) * 0.001; lastY = e.clientY;
        api.current?.push(d);
        if (d) cb.current.onFlow?.(d, "drag");
      }
    };
    const pd = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest(".helixr-btn")) return;
      down = true; lastY = e.clientY; setDrag(true);
    };
    const pu = () => { down = false; setDrag(false); };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const d = e.deltaY * 0.0001;
      api.current?.push(d);
      cb.current.onFlow?.(d, "wheel");
    };
    const keys = (e: KeyboardEvent) => {
      if (e.target !== stage) return;
      const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 0.03 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -0.03 : 0;
      if (!d) return;
      e.preventDefault(); api.current?.push(d); cb.current.onFlow?.(d, "key");
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerdown", pd);
    window.addEventListener("pointerup", pu);
    stage.addEventListener("pointerleave", pu);
    stage.addEventListener("wheel", wheel, { passive: false });
    stage.addEventListener("keydown", keys);
    return () => {
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerdown", pd);
      window.removeEventListener("pointerup", pu);
      stage.removeEventListener("pointerleave", pu);
      stage.removeEventListener("wheel", wheel);
      stage.removeEventListener("keydown", keys);
    };
  }, []);

  return (
    <div ref={rootRef} className={"helixr-root" + (className ? " " + className : "")} style={{ height, ...style }}>
      <style>{CSS}</style>
      <div ref={stageRef} className={"helixr-stage" + (drag ? " drag" : "")} tabIndex={0} role="group" aria-label="Poster ribbon. Use the arrow keys to make it flow.">
        <div className="helixr-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="helixr-line" />)}</div>
        <div ref={glRef} className="helixr-gl" />
        <div className="helixr-hint">{hint}</div>
        <button type="button" className="helixr-btn" onClick={toggle}>
          {mode === "ribbon" ? toRollerLabel : toRibbonLabel}
        </button>
      </div>
    </div>
  );
}

export function Demo() {
  return <HelixRibbon height="100vh" />;
}
