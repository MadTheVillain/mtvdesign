"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * ArcFan - a stack of art cards that fans out into an arc (React 18/19, no deps).
 * At rest only the centre card shows. Hover or focus the stack and the cards spread on an arc.
 * Click a card (or Enter / Space) to raise it; its number fades in above it.
 * Cards are drawn in code from a seed, so there are no pictures to load.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

export type ArcFanCard = {
  seed: number;       // picks the generated art
  alt?: string;       // for screen readers (default: "Card 01")
};
export type ArcFanProps = {
  cards?: ArcFanCard[];
  cardWidth?: number;          // px (200); height = width x 4/3
  angle?: number;              // tilt step per card from the centre, degrees (8.5)
  pivot?: number;              // how far below the card the arc centre sits, in card heights (4.5)
  restScale?: number;          // size of the hidden cards at rest (0.95)
  leadScale?: number;          // size of the centre card when open (1.04)
  sideScale?: number;          // size drop per step away from the centre (0.03)
  blur?: number;               // blur of the cards at rest, px (6)
  lift?: number;               // how far a clicked card rises, px (26)
  duration?: number;           // open / close time in ms; default uses the move token x 2
  stagger?: number;            // delay per step outwards, ms (50)
  showNumbers?: boolean;       // the "01" above a raised card (true)
  pad?: number;                // digits in the number (2)
  openOn?: "hover" | "click" | "always";
  open?: boolean;              // control it yourself (with onOpenChange)
  selected?: number | null;    // control the raised card yourself (with onSelect)
  defaultSelected?: number | null;
  backdrop?: boolean;          // paints the page colour behind it (false)
  height?: number;             // the fan box height, px (420)
  autoplay?: boolean;          // demo loop (false); stops on any touch
  className?: string;
  style?: CSSProperties;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (index: number | null, card: ArcFanCard | null) => void;
  onCardClick?: (index: number, card: ArcFanCard) => void;
};

export const ARC_FAN_CARDS: ArcFanCard[] = [{ seed: 11 }, { seed: 24 }, { seed: 37 }, { seed: 52 }, { seed: 68 }];

// ---------------------------------------------------------------- generated art
function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const INK = (p: number) => `color-mix(in srgb, var(--ql-text, #111110) ${p}%, var(--ql-surface-2, #eeede8))`;
function Art({ seed }: { seed: number }) {
  const r = rng(seed), id = `afan-g${seed}`;
  const kind = seed % 3;
  const cx = 20 + r() * 80, cy = 30 + r() * 60, rad = 22 + r() * 24;
  const dots: [number, number][] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) dots.push([14 + x * 18, 118 + y * 5.5]);
  return (
    <svg viewBox="0 0 120 160" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: INK(4 + r() * 10) }} />
          <stop offset="1" style={{ stopColor: INK(60 + r() * 30) }} />
        </linearGradient>
      </defs>
      <rect width="120" height="160" fill={`url(#${id})`} />
      {kind === 0 && <>
        <circle cx={cx} cy={cy} r={rad} style={{ fill: "var(--ql-surface-1, #faf9f6)", opacity: 0.9 }} />
        <circle cx={cx + 10} cy={cy + 8} r={rad * 0.45} style={{ fill: INK(85) }} />
      </>}
      {kind === 1 && [0, 1, 2, 3].map((i) => (
        <path key={i} d={`M-10 ${60 + i * 18 + r() * 10} Q ${30 + r() * 30} ${20 + i * 20} 70 ${70 + i * 14} T 130 ${50 + i * 22}`}
          fill="none" strokeWidth={5 - i} style={{ stroke: "var(--ql-surface-1, #faf9f6)", opacity: 0.85 - i * 0.15 }} />
      ))}
      {kind === 2 && <>
        <rect x={cx - 20} y={cy - 14} width={50} height={64} rx={14} style={{ fill: "var(--ql-surface-1, #faf9f6)", opacity: 0.88 }} transform={`rotate(${(r() - 0.5) * 30} ${cx} ${cy})`} />
        <rect x={cx - 4} y={cy + 10} width={38} height={46} rx={12} style={{ fill: INK(80) }} transform={`rotate(${(r() - 0.5) * 30} ${cx} ${cy})`} />
      </>}
      {dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={0.9} style={{ fill: "var(--ql-surface-1, #faf9f6)", opacity: 0.5 }} />)}
    </svg>
  );
}

// ---------------------------------------------------------------- component
export default function ArcFan({
  cards = ARC_FAN_CARDS, cardWidth = 200, angle = 8.5, pivot = 4.5, restScale = 0.95, leadScale = 1.04, sideScale = 0.03,
  blur = 6, lift = 26, duration, stagger = 50, showNumbers = true, pad = 2, openOn = "hover",
  open: openProp, selected: selectedProp, defaultSelected = null, backdrop = false, height = 420, autoplay = false,
  className, style, onOpenChange, onSelect, onCardClick,
}: ArcFanProps) {
  const n = cards.length, mid = Math.floor((n - 1) / 2), dur = duration ?? 800;
  const [openState, setOpenState] = useState(openOn === "always");
  const [selState, setSelState] = useState<number | null>(defaultSelected);
  const [demo, setDemo] = useState(false);
  const [k, setK] = useState(1);
  const boxRef = useRef<HTMLDivElement>(null);

  const isOpen = openOn === "always" || (openProp ?? openState);
  const sel = selectedProp !== undefined ? selectedProp : selState;

  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setDemo(autoplay && !reduce);
  }, [autoplay]);

  const setOpen = useCallback((v: boolean) => {
    if (openOn === "always") return;
    setOpenState(v); onOpenChange?.(v);
  }, [openOn, onOpenChange]);
  const setSel = useCallback((i: number | null) => {
    setSelState(i); onSelect?.(i, i == null ? null : cards[i] ?? null);
  }, [cards, onSelect]);

  useEffect(() => {
    const el = boxRef.current; if (!el || typeof ResizeObserver === "undefined") return;
    const span = () => { const h = cardWidth * 4 / 3, r = h * pivot + h / 2, a = (Math.max(mid, n - 1 - mid) * angle * Math.PI) / 180; return 2 * (r * Math.sin(a) + cardWidth * 0.6) + 24; };
    const ro = new ResizeObserver(([e]) => setK(Math.min(1, e.contentRect.width / span())));
    ro.observe(el); return () => ro.disconnect();
  }, [cardWidth, pivot, angle, n, mid]);

  const stop = useCallback(() => setDemo(false), []);
  useEffect(() => {
    if (!demo || n === 0) return;
    let alive = true; const t: number[] = [];
    const at = (ms: number, f: () => void) => t.push(window.setTimeout(() => alive && f(), ms));
    const run = () => {
      let ms = 300;
      at(ms, () => setOpenState(true)); ms += dur + 400;
      for (let i = 0; i < n; i++) { const j = i; at(ms, () => setSelState(j)); ms += 1100; }
      at(ms, () => setSelState(null)); ms += 700;
      at(ms, () => setOpenState(false)); ms += dur + 900;
      at(ms, run);
    };
    run();
    return () => { alive = false; t.forEach(clearTimeout); };
  }, [demo, n, dur]);
  const wasDemo = useRef(false);
  useEffect(() => {
    if (wasDemo.current && !demo) { setSelState(defaultSelected); if (openOn !== "always") setOpenState(false); }
    wasDemo.current = demo;
  }, [demo]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (i: number) => {
    stop(); onCardClick?.(i, cards[i]);
    if (!isOpen) setOpen(true);
    setSel(sel === i ? null : i);
  };
  const key = (e: KeyboardEvent, i: number) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(i); } };
  const close = () => { if (openOn === "hover") { setOpen(false); if (sel != null) setSel(null); } };

  const vars = {
    "--afan-w": `${cardWidth}px`, "--afan-h": `${height}px`, "--afan-k": k,
    "--afan-origin": `50% ${pivot * 100}%`, "--afan-lift": `${-lift}px`,
    ...(duration != null ? { "--afan-dur": `${duration}ms` } : null),
    ...style,
  } as CSSProperties;

  return (
    <div className={"afan" + (backdrop ? " afan-bd" : "") + (className ? " " + className : "")} style={vars}
      onPointerDown={stop} onKeyDown={stop} onTouchStart={stop}>
      <style>{CSS}</style>
      <div ref={boxRef} className="afan-box">
        <div className={"afan-fan" + (isOpen ? " open" : "")}
          onPointerEnter={(e) => { if (e.pointerType === "mouse") stop(); }}
          onPointerLeave={close}
          onFocus={() => { if (openOn === "hover") setOpen(true); }}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) close(); }}>
          {cards.map((card, i) => {
            const step = i - mid, d = Math.abs(step), lead = step === 0, up = sel === i;
            const cs = {
              "--r": isOpen ? `${step * angle}deg` : "0deg",
              "--s": isOpen ? (lead ? leadScale : 1 - d * sideScale) : lead ? 1 : restScale,
              "--b": isOpen || lead ? "0px" : `${blur}px`,
              "--o": isOpen || lead ? 1 : 0,
              "--d": `${isOpen ? Math.max(0, d - 1) * stagger : 0}ms`,
              zIndex: n + 1 - d,
            } as CSSProperties;
            const label = String(i + 1).padStart(pad, "0");
            return (
              <div key={i} className={"afan-card" + (up ? " up" : "")} style={cs} role="button" tabIndex={0}
                aria-pressed={up} aria-label={card.alt || `Card ${label}`}
                onClick={() => pick(i)} onKeyDown={(e) => key(e, i)}
                onPointerEnter={lead && openOn === "hover" ? () => setOpen(true) : undefined}>
                <div className="afan-lift">
                  {showNumbers && <span className="afan-num" aria-hidden="true">{label}</span>}
                  <div className="afan-face"><Art seed={card.seed} /></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="afan-sr" aria-live="polite">{sel != null ? `Card ${String(sel + 1).padStart(pad, "0")} raised` : ""}</div>
    </div>
  );
}

export function Demo() {
  return <ArcFan cardWidth={250} height={720} autoplay />;
}

// ---------------------------------------------------------------- styles
const CSS = `
.afan { --afan-dur: calc(var(--ql-m-move, 400ms) * 2); position: relative; box-sizing: border-box; width: 100%; display: flex; justify-content: center; align-items: center; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; overflow: hidden; -webkit-tap-highlight-color: transparent; }
.afan *, .afan *::before, .afan *::after { box-sizing: border-box; }
.afan.afan-bd { background: var(--ql-bg, #f3f2ee); padding: 32px 0; }
.afan-box { position: relative; width: 100%; height: var(--afan-h); display: grid; place-items: center; }
.afan-fan { position: relative; width: var(--afan-w); aspect-ratio: 3 / 4; scale: var(--afan-k); }
.afan-card { --r: 0deg; --s: 1; --b: 0px; --o: 1; --d: 0ms;
  position: absolute; inset: 0; cursor: pointer; outline: none; min-height: 44px; min-width: 44px;
  transform: rotate(var(--r)); transform-origin: var(--afan-origin);
  filter: blur(var(--b)); opacity: var(--o); will-change: transform, filter;
  transition: transform var(--afan-dur) cubic-bezier(.16, 1, .3, 1) var(--d), filter calc(var(--afan-dur) * .75) cubic-bezier(.16, 1, .3, 1) var(--d), opacity var(--ql-m-move, 400ms) ease var(--d); }
.afan-fan:not(.open) .afan-card { pointer-events: none; }
.afan-fan:not(.open) .afan-card:last-child, .afan-fan .afan-card:focus-visible { pointer-events: auto; }
.afan-lift { position: relative; width: 100%; height: 100%; transition: translate calc(var(--ql-m-move, 400ms) * 1.25) cubic-bezier(.16, 1, .3, 1); }
.afan-card.up .afan-lift { translate: 0 var(--afan-lift); }
.afan-face { width: 100%; height: 100%; border-radius: var(--ql-r-4, 24px); overflow: hidden; background: var(--ql-surface-2, #eeede8); scale: var(--s); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); transition: scale var(--afan-dur) cubic-bezier(.16, 1, .3, 1) var(--d); }
.afan-card:focus-visible .afan-face { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 3px; }
.afan-num { position: absolute; left: 50%; bottom: calc(100% + 14px); translate: -50% 6px; font-size: var(--ql-t-14, .875rem); font-weight: 500; letter-spacing: .04em; color: var(--ql-text-3, #6d6b64); opacity: 0; pointer-events: none; transition: opacity var(--ql-m-move, 400ms) ease, translate calc(var(--ql-m-move, 400ms) * 1.25) cubic-bezier(.16, 1, .3, 1); font-variant-numeric: tabular-nums; }
.afan-card.up .afan-num { opacity: 1; translate: -50% 0; }
.afan-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .afan-card, .afan-face, .afan-lift, .afan-num { transition-duration: .01ms !important; transition-delay: 0ms !important; } .afan-card { filter: none !important; } }
`;
