"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * ImageBounce (Mouse-Trail Bounce): move the pointer and tiles pop out under it, bounce on the floor, tilt and
 * drop away (React 18/19 + TypeScript, no dependencies; Web Animations API).
 * - A tile spawns each time the pointer has travelled `spacing` of the stage width (touch drags spawn less often).
 * - Each one pops in with an elastic scale and a small random tilt, flies in the direction you moved, falls to the
 *   floor, bounces once, tilts and drops out of the stage. Fast moves throw them further.
 * - Tiles are art drawn in code. Pass `art` to draw your own: it gets the index and returns an HTML string.
 * - Keyboard: focus the stage and press Enter or Space to throw a tile.
 * - Reduced motion: tiles only fade in place and out.
 */
import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";

export type ImageBounceProps = {
  count?: number;                        // how many different tiles are cycled (6)
  art?: (index: number) => string;       // custom tile: returns inner HTML for a square tile
  line1?: string;                        // first text line
  line2?: string;                        // second text line (muted)
  size?: number;                         // tile size as a share of the stage width (0.15; 0.35 on phones)
  spacing?: number;                      // pointer travel between tiles, share of stage width (1/8; touch 1/6)
  height?: string;                       // stage height ("100dvh")
  onSpawn?: (index: number) => void;     // a tile popped out (real pointer only)
  autoplay?: boolean;                    // demo pointer that draws a path by itself (false)
  autoplayDelay?: number;                // ms before the demo pointer starts (1500)
  autoplayIdle?: number;                 // ms after the last touch before it starts again (6000)
  autoplaySpeed?: number;                // speed of the demo pointer (1)
  className?: string;
  style?: CSSProperties;
};

const R = () => Math.random() - 0.5;
const mixInk = (p: number) => `color-mix(in srgb, var(--ql-text, #111110) ${p}%, var(--ql-surface-2, #eeede8))`;

/** the default tile: a gradient square with one or two simple shapes, varied by index */
function tileArt(i: number): string {
  const k = i % 6, a = 20 + i * 53;
  const bg = `linear-gradient(${a}deg, ${mixInk(6 + (i % 3) * 5)}, ${mixInk(55 + (i % 4) * 10)})`;
  const light = "var(--ql-surface-1, #faf9f6)";
  const shapes = [
    `<circle cx="50" cy="46" r="26" style="fill:${light};opacity:.92"/><circle cx="58" cy="54" r="11" style="fill:${mixInk(85)}"/>`,
    `<path d="M-5 60 Q25 25 50 55 T105 45" fill="none" stroke-width="7" style="stroke:${light};opacity:.9"/><path d="M-5 78 Q25 45 50 72 T105 66" fill="none" stroke-width="4" style="stroke:${light};opacity:.6"/>`,
    `<rect x="24" y="22" width="40" height="52" rx="12" transform="rotate(-12 44 48)" style="fill:${light};opacity:.92"/><rect x="42" y="38" width="32" height="40" rx="10" transform="rotate(10 58 58)" style="fill:${mixInk(82)}"/>`,
    `<path d="M50 14 L86 78 H14Z" style="fill:${light};opacity:.9" stroke-linejoin="round" stroke="${light}" stroke-width="6"/><circle cx="50" cy="62" r="7" style="fill:${mixInk(80)}"/>`,
    `<circle cx="32" cy="36" r="16" style="fill:${light};opacity:.9"/><circle cx="66" cy="62" r="22" style="fill:none;stroke-width:6;stroke:${light};opacity:.85"/>`,
    `<rect x="18" y="52" width="14" height="30" rx="5" style="fill:${light};opacity:.9"/><rect x="40" y="34" width="14" height="48" rx="5" style="fill:${light};opacity:.9"/><rect x="62" y="20" width="14" height="62" rx="5" style="fill:${mixInk(85)}"/>`,
  ];
  return `<div style="width:100%;height:100%;background:${bg}"><svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${shapes[k]}</svg></div>`;
}

const toMs = (v: string, fb: number) => { const m = v.trim().match(/^([\d.]+)(ms|s)$/); return m ? parseFloat(m[1]) * (m[2] === "s" ? 1000 : 1) : fb; };

export default function ImageBounce({
  count = 6,
  art,
  line1 = "Move your mouse to make",
  line2 = "tiles fall and bounce",
  size,
  spacing,
  height = "100dvh",
  onSpawn,
  autoplay = false,
  autoplayDelay = 1500,
  autoplayIdle = 6000,
  autoplaySpeed = 1,
  className,
  style,
}: ImageBounceProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const opts = useRef({ count, art, size, spacing, onSpawn }); opts.current = { count, art, size, spacing, onSpawn };
  const touring = useRef(false);
  const api = useRef<{ apply: (x: number, y: number) => void; reset: () => void; throwCenter: () => void } | null>(null);

  useEffect(() => {
    const stage = stageRef.current; if (!stage || typeof window === "undefined") return;
    let incr = 0, ox = 0, oy = 0, first = true, idx = 0;
    const coarse = !!window.matchMedia?.("(hover: none)").matches;
    const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const dur = Math.round(toMs(getComputedStyle(stage).getPropertyValue("--ql-m-move"), 400) * 1.75);

    const spawn = (x: number, y: number, dx: number, dy: number) => {
      const o = opts.current, W = stage.clientWidth, H = stage.clientHeight;
      const s = Math.round(W * (o.size ?? (W < 640 ? 0.35 : 0.15)));
      if (y > H - Math.min(200, H * 0.25) || o.count < 1) return;
      const i = idx % o.count;
      const box = document.createElement("div"); box.className = "mib-fly"; box.setAttribute("aria-hidden", "true");
      box.style.width = box.style.height = s + "px";
      const tile = document.createElement("div"); tile.className = "mib-tile";
      tile.innerHTML = (o.art ?? tileArt)(i);
      box.appendChild(tile); stage.appendChild(box);
      if (reduce) {
        box.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
        const f = box.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: dur, fill: "forwards" });
        f.onfinish = () => box.remove();
      } else {
        const jx = -50 + R() * 80, jy = -50 + R() * 10, r0 = R() * 20, r1 = R() * 40;
        const floor = H - y;
        const x1 = x + dx * 2, x2 = x1 + dx * 1.6;
        const T = (tx: number, ty: number, yp: number, xp = jx) => `translate(${tx}px, ${ty}px) translate(${xp}%, ${yp}%)`;
        const move = box.animate([
          { transform: T(x, y, jy), easing: "cubic-bezier(.6,-.28,.74,.05)" },
          { transform: T(x1, y + floor, -95), offset: 0.57, easing: "cubic-bezier(.6,-.5,.74,.05)" },
          { transform: T(x2, y + floor, 150), offset: 1 },
        ], { duration: dur, fill: "forwards" });
        tile.animate([
          { transform: `scale(1.3) rotate(${r0}deg)` },
          { transform: `scale(.94) rotate(${r0 * .6}deg)`, offset: 0.14 },
          { transform: `scale(1.04) rotate(${r0 * .3}deg)`, offset: 0.26 },
          { transform: `scale(.98) rotate(${r0 * .15}deg)`, offset: 0.38 },
          { transform: `scale(.9) rotate(0deg)`, offset: 0.57 },
          { transform: `scale(.9) rotate(${r1}deg)`, offset: 1 },
        ], { duration: dur, fill: "forwards", easing: "linear" });
        move.onfinish = () => box.remove();
      }
      if (!touring.current) o.onSpawn?.(i);
      idx++;
    };
    const apply = (cx: number, cy: number) => {
      const r = stage.getBoundingClientRect();
      const x = Math.min(r.width, Math.max(0, cx - r.left)), y = Math.min(r.height, Math.max(0, cy - r.top));
      if (first) { first = false; ox = x; oy = y; return; }
      incr += Math.abs(x - ox) + Math.abs(y - oy);
      const gap = r.width * (opts.current.spacing ?? (coarse ? 1 / 6 : 1 / 8));
      if (incr > gap) { incr = 0; spawn(x, y, x - ox, y - oy); }
      ox = x; oy = y;
    };
    const onMove = (e: PointerEvent) => { if (e.isTrusted || touring.current) apply(e.clientX, e.clientY); };
    const onLeave = () => { first = true; };
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    api.current = {
      apply, reset: () => { first = true; incr = 0; },
      throwCenter: () => { const W = stage.clientWidth, H = stage.clientHeight; spawn(W / 2, H * 0.3, (Math.random() - 0.5) * W * 0.12, 0); },
    };
    return () => { stage.removeEventListener("pointermove", onMove); stage.removeEventListener("pointerleave", onLeave); stage.querySelectorAll(".mib-fly").forEach((n) => n.remove()); api.current = null; };
  }, []);

  // demo pointer: a looping figure-eight path across the stage; the first real touch stops it
  useEffect(() => {
    const stage = stageRef.current;
    if (!autoplay || !stage || typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, idle = 0, t0 = 0, running = false;
    const step = (now: number) => {
      if (!running) return;
      const r = stage.getBoundingClientRect(), t = ((now - t0) / 1000) * autoplaySpeed;
      const x = r.left + r.width * (0.5 + 0.38 * Math.sin(t * 0.9)), y = r.top + r.height * (0.38 + 0.2 * Math.sin(t * 1.8));
      api.current?.apply(x, y);
      raf = requestAnimationFrame(step);
    };
    const start = () => { running = true; touring.current = true; api.current?.reset(); t0 = performance.now(); raf = requestAnimationFrame(step); };
    const stop = (e: Event) => { if (!e.isTrusted) return; running = false; touring.current = false; cancelAnimationFrame(raf); api.current?.reset(); clearTimeout(idle); idle = window.setTimeout(start, autoplayIdle); };
    const firstT = window.setTimeout(start, autoplayDelay);
    const evs = ["pointerdown", "pointermove", "touchstart", "wheel"] as const;
    evs.forEach((ev) => stage.addEventListener(ev, stop, { passive: true }));
    return () => { running = false; touring.current = false; cancelAnimationFrame(raf); clearTimeout(idle); clearTimeout(firstT); evs.forEach((ev) => stage.removeEventListener(ev, stop)); };
  }, [autoplay, autoplayIdle, autoplayDelay, autoplaySpeed]);

  const key = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); api.current?.throwCenter(); } };

  return (
    <div className={"mib" + (className ? " " + className : "")} style={style}>
      <style>{CSS}</style>
      <div ref={stageRef} className="mib-stage" style={{ height }} tabIndex={0} role="group" aria-label="Move the pointer, or press Enter, to throw tiles" onKeyDown={key}>
        <p className="mib-text"><span>{line1}</span><span>{line2}</span></p>
      </div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ padding: 24 }}>
      <ImageBounce height="calc(100vh - 48px)" autoplay autoplayDelay={0} autoplaySpeed={2.4} spacing={1 / 14} />
    </div>
  );
}

const CSS = `
.mib, .mib *, .mib *::before, .mib *::after { box-sizing: border-box; }
.mib { position: relative; width: 100%; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; }
.mib .mib-stage { position: relative; width: 100%; min-height: 240px; overflow: hidden; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09), 0 8px 24px -8px rgba(17,17,16,.12)); cursor: crosshair; touch-action: pan-y; user-select: none; -webkit-user-select: none; container-type: inline-size; outline: none; }
.mib .mib-stage:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 3px; }
.mib .mib-text { margin: 0; position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 1; display: flex; flex-direction: column; align-items: center; text-align: center; pointer-events: none;
  font-family: var(--ql-font-display, inherit); font-size: min(var(--ql-t-56, 3.5rem), 5.6cqw); font-weight: 500; letter-spacing: -.04em; line-height: 1.12; color: var(--ql-text, #111110); }
.mib .mib-text span { display: block; width: max-content; max-width: 100cqw; }
.mib .mib-text span:last-child { color: var(--ql-text-3, #6d6b64); }
@media (max-width: 640px) { .mib .mib-text { font-size: 7.4cqw; } }
.mib .mib-fly { position: absolute; left: 0; top: 0; z-index: 5; pointer-events: none; will-change: transform; }
.mib .mib-tile { width: 100%; height: 100%; border-radius: var(--ql-r-2, 12px); overflow: hidden; box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
`;
