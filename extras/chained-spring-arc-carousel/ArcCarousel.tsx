"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * ArcCarousel: a fanned wheel of cards on an arch, with chained spring physics (React 18/19, no deps).
 * The cards fan out from the bottom on arrival. Move through them by clicking a card (it swings to the top),
 * dragging or swiping sideways, the arrow buttons, the arrow keys, or the wheel / trackpad over the carousel.
 * The cards follow one another on chained springs, so the wheel trails and settles. All the physics runs in one
 * requestAnimationFrame loop on refs, with no React render per frame. Card pictures are generated SVG art.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";

export type ArcCarouselProps = {
  count?: number;                 // number of cards when `labels` is not given
  labels?: string[];
  renderCard?: (index: number) => React.ReactNode;   // custom card face (default: generated art)
  initialIndex?: number;          // the card on top at the start (4)
  gapAngle?: number;              // degrees between cards (16)
  stiffness?: number;             // spring pull, 0-1 (0.2)
  damping?: number;               // velocity kept each frame, 0-1 (0.4)
  radius?: number;                // the wheel's radius in px (800; 560 under 900px wide)
  height?: number | string;       // the carousel's height ("100vh")
  showControls?: boolean;         // the prev / next buttons (true)
  wheel?: boolean;                // the wheel / trackpad moves it while over it (true)
  animateIn?: boolean;            // fan the cards out on arrival (true)
  onChange?: (index: number) => void;          // the card on top changed
  onSelect?: (index: number) => void;          // the card on top was clicked
  className?: string;
  style?: CSSProperties;
};

const DEFAULT_LABELS = ["Arc", "Dune", "Grid", "Wave", "Dusk", "Field", "Mono", "Loop", "Bloom", "Tide"];

/** Generated card picture: gradient ground plus a few simple shapes, varied by seed. */
export function Art({ seed }: { seed: number }) {
  const k = seed % 5, id = `arccar-g${seed}`;
  const a = "var(--ql-text, #111110)";
  const x = 20 + ((seed * 17) % 60);
  let shapes: React.ReactNode;
  if (k === 0) shapes = <>{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={x} cy={110} r={12 + i * 14} fill="none" stroke={a} strokeOpacity={0.5 - i * 0.06} strokeWidth="1.2" />)}<circle cx={x} cy={44} r={14} fill={a} fillOpacity={0.85} /></>;
  else if (k === 1) shapes = <>{Array.from({ length: 80 }, (_, i) => <circle key={i} cx={(i % 8) * 12 + 10} cy={Math.floor(i / 8) * 14 + 10} r={0.8 + 3.6 * Math.abs(Math.sin((i + seed) * 0.55))} fill={a} fillOpacity={0.7} />)}</>;
  else if (k === 2) shapes = <>{Array.from({ length: 14 }, (_, i) => <path key={i} d={`M-10 ${i * 11 + 6} Q ${30 + seed * 4} ${i * 11 - 22} 110 ${i * 11 + 14}`} fill="none" stroke={a} strokeOpacity={0.5} strokeWidth="1.1" />)}<circle cx={72} cy={30} r={10} fill={a} fillOpacity={0.85} /></>;
  else if (k === 3) shapes = <>{[0, 1, 2, 3].map((i) => <path key={i} d={`M0 ${70 + i * 18} Q 25 ${48 + i * 14} 50 ${70 + i * 12} T 100 ${64 + i * 16} V150 H0Z`} fill={a} fillOpacity={0.14 + i * 0.14} />)}<circle cx={x} cy={34} r={11} fill={a} fillOpacity={0.85} /></>;
  else shapes = <>{[0, 1, 2, 3].map((i) => <path key={i} d={`M${12 + i * 8} 150 V${80 - i * 4} a${38 - i * 8} ${38 - i * 8} 0 0 1 ${76 - i * 16} 0 V150Z`} fill={a} fillOpacity={0.12 + i * 0.1} />)}</>;
  return (
    <svg viewBox="0 0 100 150" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" style={{ display: "block" }}>
      <defs>
        <linearGradient id={id} x1={seed % 2 ? "0" : "1"} y1="0" x2={seed % 2 ? "1" : "0"} y2="1">
          <stop offset="0" stopColor="var(--ql-surface-3, #e5e3dc)" /><stop offset="1" stopColor="var(--ql-surface-2, #eeede8)" />
        </linearGradient>
      </defs>
      <rect width="100" height="150" fill={`url(#${id})`} />
      {shapes}
    </svg>
  );
}

const CSS = `
.arccar-root { position: relative; width: 100%; overflow: hidden; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); color: var(--ql-text, #111110); background: var(--ql-bg, #f3f2ee); touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.arccar-root, .arccar-root *, .arccar-root *::before, .arccar-root *::after { box-sizing: border-box; }
.arccar-root:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: -4px; }
.arccar-root.drag { cursor: grabbing; }
.arccar-label { position: absolute; top: 8%; left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 8px; z-index: 20; text-align: center; transition: opacity calc(var(--ql-m-move, 400ms) * 2) ease; pointer-events: none; }
.arccar-num { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-size: var(--ql-t-56, 3.5rem); font-weight: 500; color: var(--ql-text, #111110); letter-spacing: -.05em; line-height: 1; font-variant-numeric: tabular-nums; }
.arccar-name { font-size: var(--ql-t-12, .75rem); font-weight: 600; color: var(--ql-text-3, #6d6b64); text-transform: uppercase; letter-spacing: .3em; }
.arccar-ctrl { display: flex; align-items: center; gap: 6px; margin-top: 4px; pointer-events: auto; }
.arccar-ctrl button { width: 44px; height: 44px; border-radius: var(--ql-r-pill, 999px); border: 0; background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); color: var(--ql-text, #111110); display: grid; place-items: center; cursor: pointer; padding: 0; transition: transform var(--ql-m-press, 150ms), opacity var(--ql-m-fast, 160ms); }
.arccar-ctrl button:active { transform: scale(.92); }
.arccar-ctrl button:disabled { opacity: .35; cursor: default; }
.arccar-ctrl button:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.arccar-ctrl span { font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; min-width: 52px; text-align: center; }
.arccar-arch { position: absolute; left: 50%; border-radius: 50% 50% 0 0; z-index: 1; transform: translateX(-50%); background: var(--ql-surface-3, #e5e3dc); box-shadow: inset 0 0 0 1px var(--ql-hairline, rgba(17,17,16,.1)); }
.arccar-pivot { position: absolute; left: 50%; width: 0; height: 0; z-index: 5; }
.arccar-pivot.intro { transform: translateY(100vh); opacity: 0; animation: arccar-arrive 1.2s cubic-bezier(.16,1,.3,1) forwards; }
@keyframes arccar-arrive { to { transform: translateY(0); opacity: 1; } }
.arccar-card { position: absolute; will-change: transform; cursor: pointer; }
.arccar-inner { position: absolute; inset: 0; border-radius: var(--ql-r-2, 12px); overflow: hidden; box-shadow: 0 1px 2px rgba(17,17,16,.1), 0 14px 30px -10px rgba(17,17,16,.3); background: var(--ql-surface-1, #faf9f6); outline: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); outline-offset: -1px; transition: transform var(--ql-m-move, 400ms) ease, box-shadow var(--ql-m-move, 400ms) ease; }
.arccar-card:hover .arccar-inner { transform: translateY(-40px); box-shadow: 0 1px 2px rgba(17,17,16,.1), 0 28px 50px -12px rgba(17,17,16,.4); }
.arccar-root.drag .arccar-card:hover .arccar-inner { transform: none; }
@media (prefers-reduced-motion: reduce) { .arccar-pivot.intro { animation: none !important; opacity: 1 !important; transform: none !important; } .arccar-inner { transition: none !important; } }
`;

export default function ArcCarousel({
  count = 10, labels = DEFAULT_LABELS, renderCard, initialIndex = 4, gapAngle = 16, stiffness = 0.2, damping = 0.4,
  radius, height = "100vh", showControls = true, wheel = true, animateIn = true, onChange, onSelect, className, style,
}: ArcCarouselProps) {
  const n = labels.length || count;
  const clamp = (i: number) => Math.max(0, Math.min(n - 1, i));
  const start = clamp(initialIndex);
  const [focused, setFocused] = useState(start);
  const [labelOn, setLabelOn] = useState(false);
  const [small, setSmall] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const cardEls = useRef<Array<HTMLDivElement | null>>([]);
  const st = useRef({ active: start, cards: Array.from({ length: n }, () => ({ angle: 0, v: 0 })), intro: animateIn, fanning: false, wheelLock: 0 });
  const cb = useRef({ onChange, onSelect }); cb.current = { onChange, onSelect };

  const R = radius ?? (small ? 560 : 800);
  const W = small ? 160 : 220, H = small ? 240 : 340;

  const go = (i: number) => { const s = st.current; if (s.intro) { s.intro = false; setLabelOn(true); } s.active = clamp(i); };

  useEffect(() => {
    const el = rootRef.current; if (!el) return;
    const fit = () => setSmall(el.clientWidth < 900);
    fit(); const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const s = st.current;
    if (s.cards.length !== n) s.cards = Array.from({ length: n }, () => ({ angle: 0, v: 0 }));
    cardEls.current.forEach((el, i) => { if (el) el.style.zIndex = String(n - Math.abs(i - s.active)); });
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let fanT: ReturnType<typeof setTimeout> | undefined;
    if (reduced || !animateIn) { s.cards.forEach((c, i) => { c.angle = (i - s.active) * gapAngle; c.v = 0; }); s.intro = false; setLabelOn(true); }
    else if (s.intro) fanT = setTimeout(() => { s.fanning = true; }, 1000);
    let raf = 0, last = -1;
    const step = () => {
      if (s.intro) {
        if (s.fanning) {
          let settled = true;
          s.cards.forEach((c, i) => { const t = (i - s.active) * gapAngle; c.v = (c.v + (t - c.angle) * 0.01) * 0.88; c.angle += c.v; if (Math.abs(t - c.angle) > 0.5 || Math.abs(c.v) > 0.5) settled = false; });
          if (settled) { s.intro = false; setLabelOn(true); }
        }
      } else if (reduced) {
        s.cards.forEach((c, i) => { c.angle = (i - s.active) * gapAngle; c.v = 0; });
      } else {
        // chained springs: the last card leads, every other one follows the card after it
        const lead = s.cards[n - 1];
        lead.v = (lead.v + ((n - 1 - s.active) * gapAngle - lead.angle) * stiffness) * damping; lead.angle += lead.v;
        for (let i = n - 2; i >= 0; i--) { const c = s.cards[i], t = s.cards[i + 1].angle - gapAngle; c.v = (c.v + (t - c.angle) * stiffness) * damping; c.angle += c.v; }
      }
      let best = 0, min = Infinity;
      s.cards.forEach((c, i) => {
        const el = cardEls.current[i];
        if (el) { el.style.transform = `rotate(${c.angle}deg) translateY(-${R}px)`; el.style.zIndex = String(n - Math.abs(i - s.active)); }
        if (Math.abs(c.angle) < min) { min = Math.abs(c.angle); best = i; }
      });
      if (!s.intro && best !== last) { last = best; setFocused(best); cb.current.onChange?.(best); }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); clearTimeout(fanT); };
  }, [n, gapAngle, stiffness, damping, R, animateIn]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = rootRef.current; if (!el || !wheel) return;
    const on = (e: WheelEvent) => {
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(d) < 15) return;
      e.preventDefault();
      const s = st.current, now = performance.now();
      if (now < s.wheelLock) return;
      s.wheelLock = now + 380;
      go(s.active + (d > 0 ? 1 : -1));
    };
    el.addEventListener("wheel", on, { passive: false });
    return () => el.removeEventListener("wheel", on);
  }, [wheel, n]); // eslint-disable-line react-hooks/exhaustive-deps

  const drag = useRef<{ x: number; base: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const down = (e: React.PointerEvent) => { if ((e.target as Element).closest("button")) return; drag.current = { x: e.clientX, base: st.current.active, moved: false }; };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 8) { d.moved = true; setDragging(true); try { rootRef.current?.setPointerCapture(e.pointerId); } catch { /* fine */ } }
    if (d.moved) go(d.base - Math.round(dx / 70));
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current; drag.current = null; setDragging(false);
    if (!d || d.moved) return;
    const card = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest<HTMLElement>(".arccar-card");
    if (!card) return;
    const i = Number(card.dataset.i);
    if (i === st.current.active && !st.current.intro) cb.current.onSelect?.(i); else go(i);
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); go(st.current.active + 1); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); go(st.current.active - 1); }
    if (e.key === "Home") { e.preventDefault(); go(0); }
    if (e.key === "End") { e.preventDefault(); go(n - 1); }
    if (e.key === "Enter") cb.current.onSelect?.(st.current.active);
  };

  return (
    <div ref={rootRef} className={`arccar-root${dragging ? " drag" : ""}${className ? ` ${className}` : ""}`}
      style={{ height, ...style }}
      tabIndex={0} role="region" aria-roledescription="carousel" aria-label="Card carousel"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setDragging(false); }} onKeyDown={key}>
      <style>{CSS}</style>
      <div className="arccar-label" style={{ opacity: labelOn ? 1 : 0 }} aria-live="polite">
        <div className="arccar-num">{String(focused + 1).padStart(2, "0")}</div>
        <div className="arccar-name">{labels[focused] ?? ""}</div>
        {showControls && (
          <div className="arccar-ctrl">
            <button type="button" aria-label="Previous" disabled={focused <= 0} onClick={() => go(st.current.active - 1)}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 3L4.5 7l4 4" /></svg>
            </button>
            <span>{focused + 1} / {n}</span>
            <button type="button" aria-label="Next" disabled={focused >= n - 1} onClick={() => go(st.current.active + 1)}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5.5 3l4 4-4 4" /></svg>
            </button>
          </div>
        )}
      </div>
      <div className="arccar-arch" style={{ width: R * 2, height: R, bottom: -R * 0.75 }} />
      <div className={"arccar-pivot" + (animateIn ? " intro" : "")} style={{ bottom: -R * 0.75 }}>
        {Array.from({ length: n }, (_, i) => (
          <div key={i} data-i={i} className="arccar-card" ref={(el) => { cardEls.current[i] = el; }}
            style={{ width: W, height: H, left: -W / 2, bottom: -H / 2 }} aria-label={labels[i] ?? `Card ${i + 1}`}>
            <div className="arccar-inner">{renderCard ? renderCard(i) : <Art seed={i + 1} />}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Demo() {
  return <ArcCarousel height="100vh" animateIn={false} />;
}
