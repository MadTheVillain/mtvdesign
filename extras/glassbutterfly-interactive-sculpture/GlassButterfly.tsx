"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * GlassButterfly - a 3D glass butterfly that floats, beats its wings and answers your hand (React 18/19 + three).
 * - On a dark page it is clear glass with real refraction, lit by a black studio with white strip lights.
 * - On a light page it turns into glossy black glass. "auto" follows the theme tokens (--ql-bg).
 * - Move the pointer and it leans toward it; drag to spin it; tap, Enter or Space makes it flutter.
 * - Reduced motion: a still butterfly, wings half open. The loop pauses when off screen.
 * Dependency: three (npm i three). three is only touched inside effects (SSR-safe).
 */
import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";
import * as THREE from "three";
import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

export type GlassButterflyBackground = "dark" | "light";
export type GlassButterflyProps = {
  background?: GlassButterflyBackground | "auto";  // "auto" (default) follows the page colour from the theme tokens
  interactive?: boolean;                   // lean toward the pointer, drag to spin, tap to flutter (default true)
  speed?: number;                          // wingbeat speed multiplier (default 1)
  turn?: number;                           // how fast it turns by itself, radians per second (default 0.45)
  size?: number;                           // the butterfly's size (default 1)
  hint?: string;                           // small caption at the bottom ("" hides it)
  onFlutter?: () => void;                  // a tap made it flutter
  backdrop?: boolean;                      // paints the page colour behind it (default false)
  className?: string;
  style?: CSSProperties;
};

const CSS = `
.gbf { position: relative; width: 100%; height: 100%; overflow: hidden; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; outline: none; }
.gbf.is-page { background: var(--ql-bg, #f3f2ee); }
.gbf:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: -4px; }
.gbf canvas { display: block; width: 100% !important; height: 100% !important; touch-action: none; cursor: grab; }
.gbf canvas.grab { cursor: grabbing; }
.gbf-hint { position: absolute; left: 0; right: 0; bottom: 28px; text-align: center; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); letter-spacing: .01em; pointer-events: none; }
@media (prefers-reduced-motion: reduce) { .gbf canvas { cursor: default; } }
`;

type Scene3 = { setBg: (bg: GlassButterflyBackground, rgb: number[]) => void; flutter: () => void; dispose: () => void };

function build(host: HTMLDivElement, opts: { bg: GlassButterflyBackground; rgb: number[]; interactive: () => boolean; speed: () => number; turn: () => number; size: () => number; onFlutter: () => void }): Scene3 {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  host.appendChild(renderer.domElement);
  const el = renderer.domElement;
  const scene = new THREE.Scene();
  // the studio: pure black with white strip lights and soft panels, what the glass reflects
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = new THREE.Scene(); studio.background = new THREE.Color("#000");
  const light = (w: number, h: number, x: number, y: number, z: number, rx: number, ry: number, col: string, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); studio.add(m);
  };
  light(8, 6, -2, 4, 6, -0.5, -0.3, "#ffffff", 1.6); light(1.2, 8, 7, 0, 2, 0, -1.3, "#ffffff", 1.6); light(1.2, 6, -7, -2, 2, 0, 1.3, "#ffffff", 1.4); light(10, 4, 0, -6, -2, 1.2, 0, "#ffffff", 0.8);
  light(14, 0.5, 0, 5, -3, 0.6, 0, "#ffffff", 6); light(0.5, 12, -6, 0, 1, 0, 1.2, "#ffffff", 5); light(0.4, 12, 6, 1, -2, 0, -1.1, "#ffffff", 4); light(12, 0.35, 0, -5, 3, -0.9, 0, "#ffffff", 3); light(3, 3, 3, 4, 5, -0.6, 0.4, "#ffffff", 2.5);
  const env = pmrem.fromScene(studio, 0).texture;
  scene.environment = env;
  studio.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50); camera.position.set(0, 0.2, 6); camera.lookAt(0, 0, 0);

  const glass = new THREE.MeshPhysicalMaterial({
    color: "#ffffff", metalness: 0.1, roughness: 0.04, transmission: 1, thickness: 0.22, ior: 1.6, dispersion: 4,
    iridescence: 0.15, iridescenceIOR: 1.3, iridescenceThicknessRange: [180, 620], clearcoat: 1, clearcoatRoughness: 0.03,
    envMapIntensity: 3, specularIntensity: 1, side: THREE.DoubleSide,
  });
  // wings: an outline from a few points, extruded thin with thick rounded rims, split fine, then bowed like a real wing
  const shape = (pts: [number, number][]) => {
    const sh = new THREE.Shape();
    const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)).concat([new THREE.Vector2(pts[0][0], pts[0][1])]));
    c.getPoints(120).forEach((p, i) => (i ? sh.lineTo(p.x, p.y) : sh.moveTo(p.x, p.y)));
    return sh;
  };
  const FORE = shape([[0, 0.05], [0.2, 0.5], [0.45, 1.0], [0.62, 1.42], [0.78, 1.2], [0.98, 0.72], [0.9, 0.32], [0.55, 0.08], [0.25, 0.0]]);
  const HIND = shape([[0, -0.02], [0.4, -0.06], [0.78, -0.3], [0.82, -0.7], [0.62, -1.05], [0.36, -1.0], [0.12, -0.55]]);
  const ext = { depth: 0.006, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 6, curveSegments: 120 };
  const fine = (g: THREE.BufferGeometry) => { const t = new TessellateModifier(0.04, 8).modify(g.toNonIndexed()); g.dispose(); t.deleteAttribute("normal"); t.deleteAttribute("uv"); return mergeVertices(t, 1e-4); };
  const bow = (g: THREE.BufferGeometry, k: number) => { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); a.setZ(i, a.getZ(i) + k * (x * x + 0.35 * y * y)); } g.computeVertexNormals(); return g; };
  const foreGeo = bow(fine(new THREE.ExtrudeGeometry(FORE, ext)), 0.32), hindGeo = bow(fine(new THREE.ExtrudeGeometry(HIND, ext)), 0.28);
  const geos: THREE.BufferGeometry[] = [foreGeo, hindGeo];
  const ribs = () => {   // fine glass lines on the hind wing
    const g = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const k = i / 8;
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.12, -0.12, 0.04), new THREE.Vector3(0.45 + k * 0.2, -0.3 - k * 0.2, 0.05), new THREE.Vector3(0.92 + (0.45 - 0.92) * k, -0.55 + (-0.95 + 0.55) * k, 0.04));
      const tg = new THREE.TubeGeometry(curve, 40, 0.006, 6, false); geos.push(tg); g.add(new THREE.Mesh(tg, glass));
    }
    return g;
  };
  const butterfly = new THREE.Group(); scene.add(butterfly);
  const wings: { hinge: THREE.Group; side: number; lag: number; geo: THREE.BufferGeometry; base: Float32Array; give: number }[] = [];
  const own = (g: THREE.BufferGeometry) => { const c = g.clone(); geos.push(c); return c; };
  for (const side of [-1, 1]) {
    const fore = new THREE.Group(); fore.scale.x = side; butterfly.add(fore);
    const fg = own(foreGeo); const f = new THREE.Mesh(fg, glass); f.position.z = -0.03; fore.add(f);
    const hind = new THREE.Group(); hind.scale.x = side; butterfly.add(hind);
    const hg = own(hindGeo); const h = new THREE.Mesh(hg, glass); h.position.z = -0.03; h.rotation.z = 0.08; hind.add(h);
    hind.add(ribs());
    wings.push({ hinge: fore, side, lag: 0, geo: fg, base: Float32Array.from(fg.attributes.position.array as Float32Array), give: 1 },
               { hinge: hind, side, lag: 0.38, geo: hg, base: Float32Array.from(hg.attributes.position.array as Float32Array), give: 0.8 });
  }
  const bodyGeo = new THREE.CapsuleGeometry(0.05, 0.85, 8, 24); geos.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, glass); body.position.y = -0.08; butterfly.add(body);
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.38, 0), new THREE.Vector3(s * 0.12, 0.75, 0.05), new THREE.Vector3(s * 0.32, 1.05, 0.08), new THREE.Vector3(s * 0.5, 1.12, 0.06)]);
    const ag = new THREE.TubeGeometry(c, 40, 0.008, 6, false); geos.push(ag); butterfly.add(new THREE.Mesh(ag, glass));
  }

  const setBg = (bg: GlassButterflyBackground, rgb: number[]) => {
    const lightBg = bg === "light";
    // the glass refracts the scene background, so it takes the page colour
    scene.background = new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
    glass.envMapIntensity = lightBg ? 0.8 : 1.8;
    // on white it stays black: glossy black glass with the same studio highlights
    glass.transmission = lightBg ? 0 : 1; glass.color.set(lightBg ? "#0b0b0b" : "#ffffff"); glass.needsUpdate = true;
  };
  setBg(opts.bg, opts.rgb);

  // the hand: lean toward the pointer, drag to spin (with inertia), tap to flutter
  const hand = { x: 0, y: 0, lx: 0, ly: 0, down: false, lastX: 0, downAt: 0, spin: 0, yaw: 0, flutter: 0, phase: 0 };
  const move = (e: PointerEvent) => {
    if (!opts.interactive()) return;
    const r = el.getBoundingClientRect();
    hand.x = ((e.clientX - r.left) / r.width) * 2 - 1; hand.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    if (hand.down) { const dx = e.clientX - hand.lastX; hand.lastX = e.clientX; hand.yaw += dx * 0.012; hand.spin = dx * 0.012 * 60; }
  };
  const down = (e: PointerEvent) => { if (!opts.interactive()) return; hand.down = true; hand.lastX = e.clientX; hand.downAt = performance.now(); hand.spin = 0; try { el.setPointerCapture(e.pointerId); } catch { /* not capturable */ } el.classList.add("grab"); };
  const flutter = () => { hand.flutter = 1; opts.onFlutter(); };
  const up = () => { if (!hand.down) return; hand.down = false; el.classList.remove("grab"); if (performance.now() - hand.downAt < 220 && Math.abs(hand.spin) < 2) flutter(); };
  const leave = () => { if (!hand.down) { hand.x = 0; hand.y = 0; } };
  el.addEventListener("pointermove", move); el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("pointerleave", leave);
  window.addEventListener("pointerup", up);

  const resize = () => { const w = host.clientWidth || 1, h = host.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 }); io.observe(host);

  const reduced = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let t = reduced ? 1.2 : 0, last = performance.now(), raf = 0;
  if (reduced) hand.phase = 2.1;
  const stroke = (ph: number) => { const p = ph + 0.42 * Math.sin(ph); return 0.5 - 0.5 * Math.cos(p); };   // quick downstroke, slower upstroke
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt0 = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    const dt = reduced ? 0 : dt0;   // reduced motion (and automated checks): a still butterfly, wings half open
    t += dt;
    hand.lx += (hand.x - hand.lx) * Math.min(1, dt * 3); hand.ly += (hand.y - hand.ly) * Math.min(1, dt * 3);
    if (!hand.down) { hand.yaw += hand.spin * dt; hand.spin *= Math.pow(0.04, dt); }
    hand.yaw += dt * opts.turn();
    hand.flutter = Math.max(0, hand.flutter - dt * 0.9);
    const glide = hand.flutter > 0 ? 0 : Math.max(0, Math.min(1, (Math.sin(t * 0.42 + 1.2) - 0.55) / 0.3));   // now and then it glides
    const pace = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.23 + 0.7) * Math.cos(t * 0.37));                     // its pace drifts
    hand.phase += dt * 6.2 * opts.speed() * pace * (1 - 0.85 * glide) * (1 + hand.flutter * 1.6);
    const amp = 1 - 0.75 * glide;
    for (const w of wings) {
      const ph = hand.phase - w.lag, k = stroke(ph);
      w.hinge.rotation.y = w.side * (0.55 + (-0.22 + 1.6 * k - 0.55) * amp);
      // the flow: thin wings flex - the tip trails the stroke (bends against the way it moves) and a soft wave runs out
      // along the wing, so the light ripples across the glass as it beats
      const vel = Math.sin(ph + 0.42 * Math.sin(ph)) * amp;                       // + going up, - coming down
      const pos = w.geo.attributes.position as THREE.BufferAttribute, a = pos.array as Float32Array, b = w.base;
      for (let i = 0; i < a.length; i += 3) {
        const x = Math.max(0, b[i]), y = b[i + 1];
        const reach = x * x * 0.9 + Math.abs(y) * 0.12;
        a[i + 2] = b[i + 2] + reach * w.give * (-0.2 * vel + 0.07 * amp * Math.sin(ph * 1.0 - x * 3.2 - y * 1.1) + 0.03 * Math.sin(t * 1.7 + y * 4.0));
      }
      pos.needsUpdate = true; w.geo.computeVertexNormals();
    }
    const lift = -Math.cos(hand.phase + 0.42 * Math.sin(hand.phase)) * 0.07 * amp;
    butterfly.rotation.set(-0.35 + Math.sin(t * 0.7) * 0.15 - hand.ly * 0.45, hand.yaw + hand.lx * 0.8, 0.25 + Math.sin(t * 0.9) * 0.1 - hand.lx * 0.25);
    butterfly.position.set(hand.lx * 0.35, Math.sin(t * 1.3) * 0.08 + lift + hand.ly * 0.25 + Math.sin(hand.flutter * Math.PI) * 0.25, 0);
    butterfly.scale.setScalar(0.95 * opts.size());
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);

  return {
    setBg, flutter,
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      el.removeEventListener("pointermove", move); el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); el.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointerup", up);
      geos.forEach((g) => g.dispose()); glass.dispose(); env.dispose(); pmrem.dispose(); renderer.dispose();
      el.remove();
    },
  };
}

export default function GlassButterfly({
  background = "auto",
  interactive = true,
  speed = 1,
  turn = 0.45,
  size = 1,
  hint = "Move, drag to spin, tap to flutter",
  onFlutter,
  backdrop = false,
  className,
  style,
}: GlassButterflyProps) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const three = useRef<Scene3 | null>(null);
  // live props, read by the running loop
  const live = useRef({ interactive, speed, turn, size, onFlutter });
  live.current = { interactive, speed, turn, size, onFlutter };

  useEffect(() => {
    if (!host.current || !root.current) return;
    const rootEl = root.current;
    // decide light or dark from the page colour token
    const probe = document.createElement("span"); probe.style.display = "none"; rootEl.appendChild(probe);
    const pageRgb = (): number[] => {
      probe.style.color = ""; probe.style.color = "var(--ql-bg, #f3f2ee)";
      const v = getComputedStyle(probe).color, n = (v.match(/-?\d*\.?\d+/g) || []).map(Number);
      const k = v.startsWith("color(") ? 1 : 1 / 255;
      return [(n[0] ?? 0) * k, (n[1] ?? 0) * k, (n[2] ?? 0) * k];
    };
    const isLight = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.5;
    const pick = (c: number[]): GlassButterflyBackground => (background === "auto" ? (isLight(c) ? "light" : "dark") : background);
    let rgb = pageRgb(), cur = pick(rgb);
    const s = build(host.current, {
      bg: cur, rgb,
      interactive: () => live.current.interactive, speed: () => live.current.speed, turn: () => live.current.turn,
      size: () => live.current.size, onFlutter: () => live.current.onFlutter?.(),
    });
    three.current = s;
    // follow theme switches
    const iv = window.setInterval(() => { const c = pageRgb(), b = pick(c); if (b !== cur || c.some((x, i) => Math.abs(x - rgb[i]) > 0.004)) { cur = b; rgb = c; s.setBg(b, c); } }, 400);
    return () => { clearInterval(iv); s.dispose(); three.current = null; probe.remove(); };
  }, [background]);

  const key = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); three.current?.flutter(); } };

  return (
    <div ref={root} className={"gbf" + (backdrop ? " is-page" : "") + (className ? " " + className : "")} style={style}
      tabIndex={0} role="img" aria-label="A glass butterfly. Press Enter to make it flutter." onKeyDown={key}>
      <style>{CSS}</style>
      <div ref={host} style={{ position: "absolute", inset: 0 }} />
      {hint ? <div className="gbf-hint" aria-hidden="true">{hint}</div> : null}
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ width: "100%", height: "min(100vh, 800px)" }}>
      <GlassButterfly size={1.25} />
    </div>
  );
}
