"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * TiltDrop (Tilt Stack Drop Cards): seven portrait cards stacked with alternating tilts (React 18/19 + TypeScript, no deps).
 * The front card is straight, the ones behind peek up above it at -6 / +6 / -6 degrees, 5% smaller each.
 * Click the stack (or press Enter or Space) and the front card drops off the bottom with a 15 degree tumble, the stack
 * moves forward, and the dropped card quietly rejoins at the back from above.
 *  - "+ Add" works on its own: it switches to "Added" and calls onAddMember (it does not deal the card).
 *  - Pictures are drawn in code from a number (`art`). Colors come from --ql-* tokens.
 *  - autoplay (off by default) deals a card every `interval` ms, pauses after a real touch, and returns after `autoplayIdle`.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";

export type TiltDropCard = { name: string; art: number; handle: string; status: string; time: string };

export type TiltDropProps = {
  cards?: TiltDropCard[];
  ctaLabel?: string; addedLabel?: string;
  /** Degrees of tilt for cards behind the front one. */
  tilt?: number;
  /** Pixels each card peeks above the one in front. */
  peek?: number;
  scaleStep?: number;
  dropRotate?: number;
  /** Milliseconds for one deal. */
  duration?: number;
  /** Milliseconds between auto deals. */
  interval?: number;
  autoplay?: boolean;
  autoplayIdle?: number;
  onDeal?: (card: TiltDropCard, nextFront: TiltDropCard) => void;
  onAddMember?: (card: TiltDropCard, added: boolean) => void;
  className?: string; style?: CSSProperties;
};

const CARDS: TiltDropCard[] = [
  { name: "Mira Dale", art: 0, handle: "@mira.d", status: "Connecting", time: "12m ago" },
  { name: "Tomas Reid", art: 1, handle: "@t.reid", status: "Available", time: "1h ago" },
  { name: "Noor Ellis", art: 2, handle: "@noor.e", status: "On call", time: "Just now" },
  { name: "Jonas Pike", art: 3, handle: "@jpike", status: "Offline", time: "2h ago" },
  { name: "Lena Moss", art: 4, handle: "@lena.m", status: "Connecting", time: "23m ago" },
  { name: "Owen Hale", art: 5, handle: "@owenh", status: "Available", time: "5m ago" },
  { name: "Ines Ward", art: 6, handle: "@ines.w", status: "In meeting", time: "4h ago" },
];

function rnd(seed: number) {
  let s = (Math.abs(seed) * 9301 + 49297) % 233280;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

/** A generated portrait picture: layered ink shapes on a soft ground. */
function Art({ seed }: { seed: number }) {
  const r = rnd(seed * 13 + 7), k = seed % 4;
  const els = [];
  els.push(<circle key="sun" cx={60 + r() * 180} cy={90 + r() * 60} r={44 + r() * 30} fill="var(--ql-surface-1, #faf9f6)" opacity={0.55} />);
  for (let l = 0; l < 4; l++) {
    const base = 150 + l * 52, a = 20 + r() * 22, f = 0.012 + r() * 0.012, p = r() * 6;
    let d = `M0 300`;
    for (let x = 0; x <= 300; x += 10) d += ` L${x} ${(base + (k === 1 ? Math.abs(Math.sin(x * f * 5 + p)) : Math.sin(x * f * 5 + p)) * a).toFixed(1)}`;
    els.push(<path key={l} d={`${d} L300 300 Z`} fill="var(--ql-text, #111110)" opacity={0.12 + l * 0.2} />);
  }
  return <svg className="tdcs-art" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{els}</svg>;
}

const Rays = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="12" y1="2" x2="12" y2="6" /><line x1="12" y1="18" x2="12" y2="22" />
    <line x1="4.93" y1="4.93" x2="7.76" y2="7.76" /><line x1="16.24" y1="16.24" x2="19.07" y2="19.07" />
    <line x1="2" y1="12" x2="6" y2="12" /><line x1="18" y1="12" x2="22" y2="12" />
    <line x1="4.93" y1="19.07" x2="7.76" y2="16.24" /><line x1="16.24" y1="7.76" x2="19.07" y2="4.93" />
  </svg>
);

export default function TiltDrop({
  cards = CARDS, ctaLabel = "+ Add", addedLabel = "Added",
  tilt = 6, peek = 20, scaleStep = 0.05, dropRotate = 15, duration = 600, interval = 2500,
  autoplay = false, autoplayIdle = 6000, onDeal, onAddMember, className, style,
}: TiltDropProps) {
  const n = cards.length;
  const [order, setOrder] = useState<number[]>(() => cards.map((_, i) => i));
  const [out, setOut] = useState<number | null>(null);
  const [re, setRe] = useState<number | null>(null);
  const [added, setAdded] = useState<Record<number, boolean>>({});
  const busy = useRef(false), touring = useRef(false), orderRef = useRef(order), rootRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  orderRef.current = order;

  useEffect(() => { setOrder(cards.map((_, i) => i)); setAdded({}); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  const deal = () => {
    if (busy.current || n < 2) return;
    busy.current = true;
    const cur = orderRef.current, front = cur[0], next = [...cur.slice(1), front];
    setOut(front); setOrder(next);
    if (!touring.current) onDeal?.(cards[front], cards[next[0]]);
    timers.current.push(window.setTimeout(() => {
      setRe(front); setOut(null);
      requestAnimationFrame(() => requestAnimationFrame(() => { setRe(null); busy.current = false; }));
    }, duration));
  };
  const dealRef = useRef(deal); dealRef.current = deal;

  useEffect(() => {
    if (!autoplay || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const root = rootRef.current; if (!root) return;
    let t = 0, iv = 0;
    const start = (delay: number) => { clearTimeout(t); clearInterval(iv); t = window.setTimeout(() => {
      const tick = () => { touring.current = true; dealRef.current(); touring.current = false; };
      tick(); iv = window.setInterval(tick, interval);
    }, delay); };
    const stop = (e: Event) => { if (!e.isTrusted) return; start(autoplayIdle); };
    start(interval);
    const evs = ["pointerdown", "wheel", "touchstart", "keydown"] as const;
    evs.forEach((ev) => root.addEventListener(ev, stop, { passive: true, capture: true }));
    return () => { clearTimeout(t); clearInterval(iv); evs.forEach((ev) => root.removeEventListener(ev, stop, { capture: true })); };
  }, [autoplay, interval, autoplayIdle]);

  return (
    <div ref={rootRef} className={"tdcs" + (className ? " " + className : "")} style={style}>
      <style>{CSS}</style>
      <div className="tdcs-stack" role="button" tabIndex={0} aria-label="Show next card" style={{ "--dur": duration + "ms" } as CSSProperties}
        onClick={deal} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); deal(); } }}>
        {cards.map((c, ci) => {
          const i = order.indexOf(ci);
          const rot = i === 0 ? 0 : i % 2 === 1 ? -tilt : tilt;
          let transform = `translateX(0px) translateY(${-i * peek}px) scale(${1 - i * scaleStep}) rotateZ(${rot}deg)`;
          if (out === ci) transform = `translateY(120cqh) rotateZ(${dropRotate}deg)`;
          if (re === ci) transform = "translateY(-50px) scale(0.8)";
          const on = !!added[ci];
          return (
            <div key={ci} className={"tdcs-card" + (out === ci ? " out" : "") + (re === ci ? " re" : "")} aria-hidden={i !== 0}
              style={{ zIndex: out === ci ? n + 1 : n - i, transform }}>
              <div className="tdcs-img">
                <Art seed={c.art} />
                <div className="tdcs-top"><div className="tdcs-name">{c.name}</div><div className="tdcs-status"><Rays />{c.status}</div></div>
              </div>
              <div className="tdcs-bottom">
                <div className="tdcs-user">
                  <span className="tdcs-avatar" aria-hidden="true">{c.name.charAt(0)}</span>
                  <div className="tdcs-info"><div className="tdcs-handle">{c.handle}</div><div className="tdcs-time">{c.time}</div></div>
                </div>
                <button type="button" className="tdcs-btn" tabIndex={i === 0 ? 0 : -1} aria-pressed={on}
                  onClick={(e) => { e.stopPropagation(); const v = !on; setAdded((a) => ({ ...a, [ci]: v })); onAddMember?.(c, v); }}
                  onKeyDown={(e) => e.stopPropagation()}>
                  {on ? addedLabel : ctaLabel}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Demo() {
  return <div style={{ height: "100vh", minHeight: 560 }}><TiltDrop /></div>;
}

const CSS = `
:where(.tdcs) *, :where(.tdcs) *::before, :where(.tdcs) *::after { box-sizing: border-box; }
:where(.tdcs) :where(button) { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.tdcs { position: relative; width: 100%; height: 100%; min-height: 560px; display: flex; justify-content: center; align-items: center; overflow: hidden; container-type: size;
  font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; color: var(--ql-text, #111110); }
.tdcs .tdcs-stack { position: relative; width: 320px; height: 420px; perspective: 1200px; margin-top: 70px; cursor: pointer; border-radius: var(--ql-r-1, 8px); }
.tdcs .tdcs-stack:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 12px; }
.tdcs .tdcs-card { position: absolute; inset: 0; border-radius: var(--ql-r-1, 8px); padding: 12px; display: flex; flex-direction: column;
  background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)), var(--ql-lift, -10px 10px 30px rgba(17,17,16,.15));
  user-select: none; -webkit-user-select: none; transform-origin: center 120%; will-change: transform;
  transition: transform var(--dur) cubic-bezier(.22,1,.36,1), opacity var(--dur) cubic-bezier(.22,1,.36,1); }
.tdcs .tdcs-card.out { opacity: 0; pointer-events: none; }
.tdcs .tdcs-card.re { transition: none !important; opacity: 0; }
.tdcs .tdcs-img { flex: 1; width: 100%; border-radius: var(--ql-r-1, 8px); position: relative; background: var(--ql-surface-3, #e5e3dc); overflow: hidden; }
.tdcs .tdcs-art { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.tdcs .tdcs-top { position: absolute; top: 22px; left: 0; width: 100%; text-align: center; color: var(--ql-text, #111110); padding: 0 12px; }
.tdcs .tdcs-name { font-size: var(--ql-t-24, 1.5rem); font-weight: 500; letter-spacing: -.03em; margin-bottom: 4px; }
.tdcs .tdcs-status { font-size: var(--ql-t-13, .8125rem); font-weight: 500; color: var(--ql-text-2, #3d3c38); display: flex; align-items: center; justify-content: center; gap: 6px; }
.tdcs .tdcs-bottom { display: flex; justify-content: space-between; align-items: center; padding: 12px 4px 4px 8px; gap: 8px; }
.tdcs .tdcs-user { display: flex; align-items: center; gap: 12px; min-width: 0; }
.tdcs .tdcs-avatar { width: 32px; height: 32px; border-radius: 50%; flex: none; display: grid; place-items: center; font-size: var(--ql-t-13, .8125rem); font-weight: 600;
  background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.tdcs .tdcs-info { display: flex; flex-direction: column; min-width: 0; }
.tdcs .tdcs-handle { font-size: var(--ql-t-14, .875rem); font-weight: 600; color: var(--ql-text, #111110); }
.tdcs .tdcs-time { font-size: var(--ql-t-12, .75rem); font-weight: 500; color: var(--ql-text-3, #6d6b64); }
.tdcs .tdcs-btn { min-height: 44px; padding: 0 16px; border-radius: var(--ql-r-2, 12px); font-size: var(--ql-t-13, .8125rem); font-weight: 500; white-space: nowrap;
  background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); transition: opacity var(--ql-m-fast, 160ms); }
.tdcs .tdcs-btn:hover { opacity: .85; }
.tdcs .tdcs-btn:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
@media (max-width: 500px) {
  .tdcs .tdcs-stack { width: 280px; height: 380px; }
  .tdcs .tdcs-name { font-size: var(--ql-t-20, 1.25rem); }
  .tdcs .tdcs-btn { padding: 0 12px; }
}
@media (max-width: 380px) { .tdcs .tdcs-stack { width: 240px; height: 330px; } }
@media (prefers-reduced-motion: reduce) { .tdcs .tdcs-card { transition-duration: 1ms !important; } .tdcs .tdcs-btn { transition: none; } }
`;
