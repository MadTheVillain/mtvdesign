"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * SketchSlider - a before/after slider: a line drawing on one side, the finished (filled) version of the same scene on
 * the other (React 18/19, no deps).
 *  Both sides are drawn in code by <Scene mode="sketch" | "fill"/>, the same shapes as outlines and as ink-toned fills.
 *  Pass your own `before` and `after` (any React nodes that fill the frame, such as an <img> or an <svg>) to compare
 *  something else. Drag anywhere on it, click to jump, or use the arrow keys.
 *  The divider is a clean line that bends while it moves: it stays fixed at the top and bottom and its middle lags
 *  behind (a soft arc, like a string being pulled), deeper the faster it goes, then springs back straight with a small
 *  wobble. The round handle rides the middle of the arc.
 * Autoplay: the divider glides right, to the middle, left and back, pausing between; any touch or key stops it.
 * Colors, radii, type and timing come from the --ql-* tokens, so it follows the page theme.
 */
import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from "react";

export type SketchSliderProps = {
  before?: ReactNode;                              // the left side (default: the sketch)
  after?: ReactNode;                               // the right side (default: the filled scene)
  beforeLabel?: string;                            // ("Sketch"); "" hides the labels
  afterLabel?: string;                             // ("Final")
  start?: number;                                  // where the divider starts, 0-1 (0.5)
  ratio?: number;                                  // width / height (1.5)
  width?: number;                                  // px (600)
  bend?: number;                                   // how much the line bends with speed (1; 0 = always straight)
  backdrop?: boolean;                              // paint the page color around it (false)
  autoplay?: boolean;                              // (false)
  onChange?: (position: number) => void;           // 0-1, when someone moves it
  className?: string;
  style?: CSSProperties;
};

const STOPS = [0.82, 0.5, 0.16, 0.5];
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/** One scene on a 300 x 200 grid: the same shapes drawn as outlines (sketch) or as ink-toned fills. */
export function Scene({ mode }: { mode: "sketch" | "fill" }) {
  const id = useId().replace(/:/g, "");
  const s = mode === "sketch";
  const t = (tone: 1 | 2 | 3 | 4 | 5) => (s ? { className: "sks-o" } : { className: "sks-t" + tone });
  const h = (tone: 1 | 2 | 3 | 4 | 5) => (s ? { className: "sks-o", style: { fill: tone <= 2 ? `url(#${id}h)` : "none" } } : { className: "sks-t" + tone });
  return (
    <svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><pattern id={id + "h"} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 0v5" className="sks-hatch" /></pattern></defs>
      {!s && <rect width="300" height="200" className="sks-t4" />}
      <circle cx="212" cy="66" r="34" {...t(5)} />
      <path d="M0 132Q60 92 120 122T240 112T300 126V200H0Z" {...h(3)} />
      <path d="M0 152Q80 116 160 146T300 140V200H0Z" {...h(2)} />
      <g {...t(5)}>
        <rect x="58" y="120" width="44" height="32" />
        <path d="M52 122L80 98L108 122Z" className={s ? "sks-o" : "sks-t1"} style={s ? { fill: `url(#${id}h)` } : undefined} />
        <rect x="74" y="134" width="12" height="18" className={s ? "sks-o" : "sks-t2"} />
      </g>
      <path d="M236 150V124" className="sks-o" style={{ strokeWidth: s ? .9 : 3 }} />
      <circle cx="236" cy="116" r="15" {...h(1)} />
      <path d="M0 178Q100 152 200 174T300 166V200H0Z" {...h(1)} />
      <path d="M40 40l5 -4 5 4M82 56l4 -3 4 3M150 30l5 -4 5 4" className="sks-o" style={{ fill: "none" }} />
    </svg>
  );
}

export default function SketchSlider({
  before, after, beforeLabel = "Sketch", afterLabel = "Final", start = 0.5, ratio = 1.5, width = 600, bend = 1,
  backdrop = false, autoplay = false, onChange, className, style,
}: SketchSliderProps = {}) {
  const demo = autoplay;
  const phRef = useRef<HTMLDivElement>(null), newRef = useRef<HTMLDivElement>(null), lineRef = useRef<SVGPathElement>(null), svgRef = useRef<SVGSVGElement>(null), knobRef = useRef<HTMLDivElement>(null);
  const st = useRef({ x: start, shown: start, bow: 0, bowV: 0, raf: 0, auto: false });
  const opt = useRef({ bend, onChange }); opt.current = { bend, onChange };

  // ---- drawing: the finished picture is clipped to the right of the curve, and the white line is an SVG path on it
  const draw = () => {
    const s = st.current, ph = phRef.current, nw = newRef.current, ln = lineRef.current, sv = svgRef.current, knob = knobRef.current; if (!ph) return;
    const W = ph.clientWidth, H = ph.clientHeight, cx = s.shown * W, q = cx + s.bow * 2;
    ph.setAttribute("aria-valuenow", String(Math.round(s.shown * 100)));
    if (knob) knob.style.left = (((cx + s.bow) / W) * 100).toFixed(3) + "%";
    // the curve: x = cx at the top and bottom, cx + bow at the middle (a quadratic through those three points)
    const curve = `M ${cx.toFixed(2)} 0 Q ${q.toFixed(2)} ${(H / 2).toFixed(2)} ${cx.toFixed(2)} ${H}`;
    if (nw) nw.style.clipPath = `path('${curve} L ${W + 2} ${H} L ${W + 2} 0 Z')`;
    if (sv) sv.setAttribute("viewBox", `0 0 ${W} ${H}`);
    if (ln) ln.setAttribute("d", curve);
  };
  // the divider follows smoothly; the bow is a spring pulled toward "behind the movement", so it settles with a wobble
  const tick = () => {
    const s = st.current, prev = s.shown, W = phRef.current?.clientWidth || 600;
    s.shown += (s.x - s.shown) * 0.2;
    const lim = 0.16 * W, want = Math.max(-lim, Math.min(lim, -(s.shown - prev) * W * 2.6 * opt.current.bend));
    s.bowV += (want - s.bow) * 0.22; s.bowV *= 0.72; s.bow += s.bowV;
    draw();
    if (Math.abs(s.x - s.shown) > 0.0005 || Math.abs(s.bow) > 0.3 || Math.abs(s.bowV) > 0.3) s.raf = requestAnimationFrame(tick);
    else { s.raf = 0; s.bow = s.bowV = 0; s.shown = s.x; draw(); }
  };
  const set = (v: number, user = false) => {
    const s = st.current; s.x = Math.min(1, Math.max(0, v));
    if (user) opt.current.onChange?.(s.x);
    if (!s.raf) s.raf = requestAnimationFrame(tick);
  };

  useEffect(() => {
    draw();
    const ro = new ResizeObserver(() => draw()); if (phRef.current) ro.observe(phRef.current);
    return () => { ro.disconnect(); cancelAnimationFrame(st.current.raf); };
  }, []);

  // ---- autoplay: glide to one side and the other, pausing between; any touch or key stops it
  useEffect(() => {
    if (!demo || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const s = st.current; s.auto = true; let timer: ReturnType<typeof setTimeout> | undefined, step = 0, frame = 0;
    const glide = (to: number, ms: number) => new Promise<void>((res) => {
      const from = s.x, t0 = performance.now();
      const f = (now: number) => { if (!s.auto) return res(); const k = Math.min(1, (now - t0) / ms); set(from + (to - from) * ease(k)); if (k < 1) frame = requestAnimationFrame(f); else res(); };
      frame = requestAnimationFrame(f);
    });
    (async () => { while (s.auto) { await new Promise((r) => (timer = setTimeout(r, step ? 1300 : 3200))); if (!s.auto) return; await glide(STOPS[step++ % STOPS.length], 1100); } })();
    const stop = (e: Event) => { if (e.isTrusted) { s.auto = false; clearTimeout(timer); cancelAnimationFrame(frame); } };
    window.addEventListener("pointerdown", stop, true); window.addEventListener("keydown", stop, true);
    return () => { s.auto = false; clearTimeout(timer); cancelAnimationFrame(frame); window.removeEventListener("pointerdown", stop, true); window.removeEventListener("keydown", stop, true); };
  }, [demo]);

  const at = (e: { clientX: number }) => { const r = phRef.current!.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
  const vars = { "--sks-w": `${width}px`, "--sks-ratio": String(ratio) } as CSSProperties;

  return (
    <div className={`sks${backdrop ? " sks-bd" : ""}${className ? " " + className : ""}`} style={{ ...vars, ...style }}>
      <style>{CSS}</style>
      <div className="sks-in">
        <div ref={phRef} className="sks-ph" role="slider" tabIndex={0} aria-label={`Compare ${beforeLabel || "before"} and ${afterLabel || "after"}`}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(start * 100)} aria-orientation="horizontal"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.classList.add("drag"); set(at(e), true); }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) set(at(e), true); }}
          onPointerUp={(e) => e.currentTarget.classList.remove("drag")} onPointerCancel={(e) => e.currentTarget.classList.remove("drag")}
          onKeyDown={(e) => { if (e.key === "Home") { e.preventDefault(); set(0, true); } if (e.key === "End") { e.preventDefault(); set(1, true); } if (e.key === "ArrowLeft") { e.preventDefault(); set(st.current.x - 0.05, true); } if (e.key === "ArrowRight") { e.preventDefault(); set(st.current.x + 0.05, true); } }}>
          <div className="sks-oldw">{before ?? <Scene mode="sketch" />}</div>
          <div ref={newRef} className="sks-new">{after ?? <Scene mode="fill" />}</div>
          <svg ref={svgRef} className="sks-line" preserveAspectRatio="none" aria-hidden="true"><path ref={lineRef} fill="none" strokeWidth="2" /></svg>
          <div ref={knobRef} className="sks-knob" style={{ left: `${start * 100}%` }}>
            <svg width="18" height="14" viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5.5 2.5 1.5 7l4 4.5M12.5 2.5l4 4.5-4 4.5" /></svg>
          </div>
        </div>
        {(beforeLabel || afterLabel) && (
          <div className="sks-legend"><span><i />{beforeLabel}</span><span className="n">{afterLabel}<i /></span></div>
        )}
      </div>
    </div>
  );
}

export function Demo() {
  return <SketchSlider backdrop width={980} autoplay />;
}

const CSS = `
.sks, .sks *, .sks *::before, .sks *::after { box-sizing: border-box; }
.sks { position: relative; width: 100%; display: flex; justify-content: center; color: var(--ql-text, #111110); font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; }
.sks.sks-bd { padding: 40px 16px; min-height: 100vh; align-items: center; background: var(--ql-bg, #f3f2ee); }
.sks svg { display: block; }
.sks .sks-in { width: min(var(--sks-w), 100%); }
.sks .sks-ph { position: relative; width: 100%; aspect-ratio: var(--sks-ratio); border-radius: var(--ql-r-4, 24px); overflow: hidden; background: var(--ql-surface-2, #eeede8); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); touch-action: none; cursor: ew-resize; user-select: none; outline: none; }
.sks .sks-ph:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 3px; }
.sks .sks-oldw, .sks .sks-new { position: absolute; inset: 0; overflow: hidden; }
.sks .sks-oldw { background: var(--ql-surface-1, #faf9f6); }
.sks .sks-oldw > *, .sks .sks-new > * { position: absolute; inset: 0; width: 100%; height: 100%; max-width: none; object-fit: cover; pointer-events: none; -webkit-user-drag: none; }
.sks .sks-new { will-change: clip-path; background: var(--ql-surface-2, #eeede8); }
.sks .sks-t1 { fill: var(--ql-text, #111110); }
.sks .sks-t2 { fill: color-mix(in srgb, var(--ql-text, #111110) 66%, transparent); }
.sks .sks-t3 { fill: color-mix(in srgb, var(--ql-text, #111110) 32%, transparent); }
.sks .sks-t4 { fill: color-mix(in srgb, var(--ql-text, #111110) 9%, transparent); }
.sks .sks-t5 { fill: var(--ql-surface-1, #faf9f6); }
.sks .sks-o { fill: none; stroke: var(--ql-text, #111110); stroke-width: .9; stroke-linecap: round; stroke-linejoin: round; }
.sks .sks-hatch { stroke: var(--ql-text, #111110); stroke-width: .8; }
.sks .sks-line { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
.sks .sks-line path { stroke: var(--ql-surface-1, #faf9f6); filter: drop-shadow(0 0 1.5px color-mix(in srgb, var(--ql-text, #111110) 45%, transparent)); }
.sks .sks-knob { position: absolute; top: 50%; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%; background: var(--ql-surface-1, #faf9f6); color: var(--ql-text, #111110); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09), 0 1px 2px rgba(17,17,16,.05), 0 8px 24px -8px rgba(17,17,16,.12)); display: grid; place-items: center; pointer-events: none; transition: transform var(--ql-m-press, 150ms); }
.sks .sks-ph.drag .sks-knob { transform: scale(.92); }
.sks .sks-legend { display: flex; justify-content: space-between; padding: 14px 8px 2px; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); }
.sks .sks-legend span { display: flex; align-items: center; gap: 7px; }
.sks .sks-legend i { width: 6px; height: 6px; border-radius: 50%; background: var(--ql-text-3, #6d6b64); opacity: .5; }
.sks .sks-legend .n { color: var(--ql-text, #111110); } .sks .sks-legend .n i { background: var(--ql-text, #111110); opacity: 1; }
@media (prefers-reduced-motion: reduce) { .sks .sks-knob { transition: none; } }
`;
