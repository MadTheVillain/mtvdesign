// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * NotificationStack: your notifications as one pile. Only the newest shows, with the next two peeking out
 * underneath. "Show all" spreads the pile into a full list, card by card; "Show less" folds it back.
 * No dependencies. Styles: the CSS string below, scoped by the `qlns-` prefix.
 */
import React, { useEffect, useRef, useState } from "react";

export type NotificationItem = {
  id: string;
  title: string;
  subtitle?: string;
  meta?: string;
  /** A small icon for the square on the left. Falls back to the first letter of the title. */
  icon?: React.ReactNode;
  /** Colors the square: up (green), down (red) or none. */
  tone?: "up" | "down";
};
export type NotificationStackProps = {
  items?: NotificationItem[];
  /** Controlled open state. Leave out to let the component hold it. */
  open?: boolean;
  defaultOpen?: boolean;
  /** Max width in px. */
  width?: number;
  cardHeight?: number;
  /** Space between cards when spread, px. */
  gap?: number;
  /** How many cards peek out under the top one when folded. */
  peek?: number;
  /** Soft blur on every card's edge: strength and band width in px (0 = off). */
  edgeBlur?: number;
  edgeWidth?: number;
  labels?: { showAll?: string; showLess?: string };
  /** Spread time in ms and the delay between cards. */
  duration?: number;
  stagger?: number;
  /** Demo: opens and folds by itself until someone touches it. */
  simulate?: boolean;
  interval?: number;
  className?: string;
  style?: React.CSSProperties;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (item: NotificationItem, index: number) => void;
};

const ic = (d: React.ReactNode) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ITEMS: NotificationItem[] = [
  { id: "n1", title: "Daily loss rule is close", subtitle: "Demo Firm: 3.2R of 4R used today", meta: "2m", tone: "down", icon: ic(<><path d="M12 3 2.5 20h19z" /><path d="M12 10v4.5M12 17.5v.01" /></>) },
  { id: "n2", title: "Streak extended to 7 days", subtitle: "You finished the plan before the open", meta: "14m", tone: "up", icon: ic(<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z" />) },
  { id: "n3", title: "Your weekly review is ready", subtitle: "Week 51, 12 trades, best day Wednesday", meta: "1h", icon: ic(<><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 15v-3M12 15V8M16 15v-5" /></>) },
  { id: "n4", title: "New lesson unlocked", subtitle: "Position sizing, part 2", meta: "3h", icon: ic(<><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20" /></>) },
];

const CSS = `
.qlns-root { width: 100%; display: flex; justify-content: center; font-family: var(--ql-font, system-ui, sans-serif); -webkit-font-smoothing: antialiased; box-sizing: border-box; color: var(--ql-text, #111110); }
.qlns-root *, .qlns-root *::before, .qlns-root *::after { box-sizing: border-box; }
.qlns { width: min(var(--qlns-w), 100%); display: flex; flex-direction: column; align-items: center; }
.qlns-stack { position: relative; width: 100%; transition: height var(--qlns-d) cubic-bezier(.32,.72,0,1); }
.qlns-card { position: absolute; left: 0; right: 0; top: 0; height: var(--qlns-h); display: flex; align-items: center; gap: 16px; padding: 0 20px 0 14px; margin: 0; text-align: left; font: inherit; color: inherit; cursor: pointer;
  background: var(--ql-surface-1, #faf9f6); border: 0; border-radius: var(--ql-r-3, 22px); transform-origin: 50% 100%;
  box-shadow: 0 0 0 1px var(--ql-hairline, rgba(0,0,0,.1)), var(--ql-lift, 0 1px 2px rgba(0,0,0,.05), 0 10px 24px rgba(0,0,0,.07));
  transition: transform var(--qlns-d) var(--qlns-ease), opacity calc(var(--qlns-d) * .6) ease, filter var(--qlns-d) ease; will-change: transform, filter; }
.qlns-stack.is-open .qlns-card { --qlns-ease: cubic-bezier(.3,1.35,.5,1); animation: qlns-drop var(--qlns-d) ease-out both; animation-delay: inherit; }
.qlns-stack.is-shut .qlns-card { --qlns-ease: cubic-bezier(.32,.72,0,1); animation: qlns-lift calc(var(--qlns-d) * .8) ease-out both; animation-delay: inherit; }
.qlns-stack.is-still .qlns-card { animation: none; --qlns-ease: cubic-bezier(.32,.72,0,1); }
@keyframes qlns-drop { 0% { filter: blur(var(--qlns-b0)); } 35% { filter: blur(3px); } 100% { filter: blur(0); } }
@keyframes qlns-lift { 0% { filter: blur(0); } 45% { filter: blur(2.5px); } 100% { filter: blur(var(--qlns-b0)); } }
.qlns-card::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; backdrop-filter: blur(var(--qlns-eb)); -webkit-backdrop-filter: blur(var(--qlns-eb));
  -webkit-mask: linear-gradient(90deg, #000, transparent var(--qlns-ew), transparent calc(100% - var(--qlns-ew)), #000), linear-gradient(#000, transparent var(--qlns-ew), transparent calc(100% - var(--qlns-ew)), #000);
  mask: linear-gradient(90deg, #000, transparent var(--qlns-ew), transparent calc(100% - var(--qlns-ew)), #000), linear-gradient(#000, transparent var(--qlns-ew), transparent calc(100% - var(--qlns-ew)), #000); }
.qlns-stack .qlns-card:first-child { animation: none; }
.qlns-card:focus-visible, .qlns-btn:focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 2px; }
.qlns-card:active .qlns-body { transform: scale(.985); }
.qlns-body { display: flex; align-items: center; gap: 16px; flex: 1; min-width: 0; transition: opacity var(--ql-m-move, 320ms) ease, transform var(--ql-m-press, 150ms) ease; }
.qlns-thumb { width: 56px; height: 56px; border-radius: 18px; flex: none; display: grid; place-items: center; font-size: var(--ql-t-20, 1.25rem); font-weight: 600; color: var(--ql-text-2, #4a4944);
  background: linear-gradient(145deg, var(--ql-surface-1, #faf9f6), var(--ql-surface-3, #e5e3dc)); box-shadow: inset 0 0 0 1px var(--ql-hairline, rgba(0,0,0,.1)); }
.qlns-thumb[data-tone="up"] { color: var(--ql-up, #0b6e4d); background: linear-gradient(145deg, var(--ql-up-wash, #e3f1ea), color-mix(in srgb, var(--ql-up, #0b6e4d) 22%, var(--ql-surface-1, #faf9f6))); }
.qlns-thumb[data-tone="down"] { color: var(--ql-down, #b3261e); background: linear-gradient(145deg, var(--ql-down-wash, #f8e6e4), color-mix(in srgb, var(--ql-down, #b3261e) 22%, var(--ql-surface-1, #faf9f6))); }
.qlns-tx { flex: 1; min-width: 0; }
.qlns-tx b { display: block; font-weight: 600; font-size: var(--ql-t-16, 1rem); letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qlns-tx span { display: block; font-size: var(--ql-t-14, .875rem); color: var(--ql-text-3, #6d6b64); margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qlns-meta { flex: none; align-self: flex-end; margin-bottom: 22px; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; }
.qlns-btn { margin-top: 20px; min-height: 44px; padding: 0 18px 0 22px; border-radius: var(--ql-r-pill, 999px); border: 0; background: var(--ql-surface-1, #faf9f6); color: var(--ql-text, #111110);
  box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(0,0,0,.16)), 0 1px 2px rgba(0,0,0,.06); font: 500 var(--ql-t-14, .875rem)/1 var(--ql-font, system-ui, sans-serif); display: inline-flex; align-items: center; gap: 8px; cursor: pointer; transition: transform var(--ql-m-press, 150ms) ease; }
.qlns-btn:active { transform: scale(.96); }
.qlns-btn svg { transition: transform var(--qlns-d) cubic-bezier(.32,.72,0,1); }
.qlns-btn.is-open svg { transform: rotate(180deg); }
.qlns-lbl { display: grid; }
.qlns-lbl > span { grid-area: 1 / 1; transition: opacity var(--ql-m-fast, 160ms), transform var(--ql-m-move, 320ms); }
.qlns-lbl > span[aria-hidden="true"] { opacity: 0; transform: translateY(6px); }
@media (prefers-reduced-motion: reduce) { .qlns-card, .qlns-stack, .qlns-btn svg, .qlns-body, .qlns-lbl > span { transition: none; animation: none !important; } }
@media (max-width: 420px) { .qlns-meta { display: none; } .qlns-card { padding-left: 12px; gap: 12px; } .qlns-body { gap: 12px; } .qlns-thumb { width: 48px; height: 48px; border-radius: 15px; } }
`;

export default function NotificationStack({
  items = ITEMS, open, defaultOpen = false, width = 520, cardHeight = 92, gap = 6, peek = 2, edgeBlur = 3, edgeWidth = 10,
  labels = {}, duration = 560, stagger = 45, simulate = false, interval = 2600, className, style, onOpenChange, onSelect,
}: NotificationStackProps) {
  const L = { showAll: "Show all", showLess: "Show less", ...labels };
  const [inner, setInner] = useState(defaultOpen);
  const isOpen = open ?? inner;
  const [demo, setDemo] = useState(simulate);
  const openRef = useRef(isOpen);
  const moved = useRef(false);
  const firstOpen = useRef(isOpen);
  if (isOpen !== firstOpen.current) moved.current = true;
  openRef.current = isOpen;
  const cb = useRef({ open, onOpenChange }); cb.current = { open, onOpenChange };

  const set = (v: boolean) => {
    if (v === openRef.current) return;
    if (cb.current.open === undefined) setInner(v);
    cb.current.onOpenChange?.(v);
  };

  useEffect(() => {
    if (!demo || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => set(!openRef.current), interval);
    return () => window.clearInterval(t);
  }, [demo, interval]); // eslint-disable-line react-hooks/exhaustive-deps

  const stop = () => { if (demo) setDemo(false); };
  const n = items.length;
  const shownPeek = Math.max(0, Math.min(peek, n - 1));
  const stackH = isOpen ? n * cardHeight + (n - 1) * gap : cardHeight + shownPeek * 10;
  const vars = { "--qlns-w": `${width}px`, "--qlns-h": `${cardHeight}px`, "--qlns-d": `${duration}ms`, "--qlns-eb": `${edgeBlur}px`, "--qlns-ew": `${edgeWidth}px` } as React.CSSProperties;

  return (
    <div className={`qlns-root${className ? " " + className : ""}`} style={{ ...vars, ...style }}
      onPointerDownCapture={stop} onKeyDownCapture={(e) => { stop(); if (e.key === "Escape") set(false); }}>
      <style>{CSS}</style>
      <div className="qlns">
        <div className={`qlns-stack ${!moved.current ? "is-still" : isOpen ? "is-open" : "is-shut"}`} style={{ height: stackH }}>
          {items.map((it, i) => {
            const hidden = !isOpen && i > shownPeek;
            const y = isOpen ? i * (cardHeight + gap) : Math.min(i, shownPeek) * 10;
            const sc = isOpen ? 1 : 1 - Math.min(i, shownPeek + 1) * 0.05;
            const delay = isOpen ? i * stagger : (n - 1 - i) * (stagger * 0.6);
            const tucked = !isOpen && i > 0;
            return (
              <button
                key={it.id}
                type="button"
                className="qlns-card"
                tabIndex={isOpen || i === 0 ? 0 : -1}
                aria-hidden={tucked ? true : undefined}
                aria-label={!isOpen && i === 0 && n > 1 ? `${it.title}. Show all ${n} notifications` : undefined}
                onClick={() => (isOpen ? onSelect?.(it, i) : set(true))}
                style={{
                  zIndex: n - i, transform: `translateY(${y}px) scale(${sc})`, opacity: hidden ? 0 : 1,
                  transitionDelay: `${delay}ms`, animationDelay: `${delay}ms`, filter: tucked ? `blur(${i * 0.7}px)` : "none",
                  ["--qlns-b0" as string]: tucked ? `${i * 0.7}px` : "0px",
                }}
              >
                <span className="qlns-body" style={{ opacity: isOpen || i === 0 ? 1 : 0, transitionDelay: isOpen ? `${delay + 80}ms` : "0ms" }}>
                  <span className="qlns-thumb" data-tone={it.tone}>{it.icon ?? it.title.charAt(0)}</span>
                  <span className="qlns-tx"><b>{it.title}</b>{it.subtitle && <span>{it.subtitle}</span>}</span>
                  {it.meta && <span className="qlns-meta">{it.meta}</span>}
                </span>
              </button>
            );
          })}
        </div>
        {n > 1 && (
          <button type="button" className={`qlns-btn${isOpen ? " is-open" : ""}`} aria-expanded={isOpen} onClick={() => set(!isOpen)}>
            <span className="qlns-lbl">
              <span aria-hidden={isOpen}>{L.showAll}</span>
              <span aria-hidden={!isOpen}>{L.showLess}</span>
            </span>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M3 5.25 7 9.25l4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "48px 20px", fontFamily: "var(--ql-font, system-ui, sans-serif)", color: "var(--ql-text, #111110)" }}>
      <div style={{ width: "min(520px, 100%)", marginBottom: 32 }}>
        <div style={{ fontSize: "var(--ql-t-13, .8125rem)", color: "var(--ql-text-3, #6d6b64)", fontWeight: 500 }}>Tuesday, Dec 22</div>
        <h1 style={{ margin: "6px 0 8px", fontFamily: "var(--ql-font-display, var(--ql-font, system-ui, sans-serif))", fontSize: "var(--ql-t-40, 2.5rem)", fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.05 }}>Notifications</h1>
        <p style={{ margin: 0, fontSize: "var(--ql-t-16, 1rem)", color: "var(--ql-text-2, #4a4944)" }}>4 new since your last session.</p>
      </div>
      <NotificationStack simulate interval={3200} />
    </div>
  );
}
