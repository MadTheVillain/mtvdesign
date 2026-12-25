"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * FieldJournal (diagonal field journal scroll): a scroll story that travels diagonally down-right across three
 * postage stamps (React 18/19 + TypeScript, no dependencies).
 *  - Scrolling pins the stage and drifts the camera down a hillside route. A dotted trail inks itself between the
 *    stamps in step with the scroll, and handwritten-style place names float in beside each stamp.
 *  - Film grain and a soft vignette sit over everything; a small top bar and a coordinates line frame the shot.
 *  - Stamps lift and straighten on hover; the nav words are buttons (onNavClick).
 *  - Stamp pictures are drawn in code (SVG hills and a sun) from a seed, so no photos are needed.
 *
 * `contained` puts the story inside a rounded screen that scrolls on its own (used for the demo, which also
 * autoplays and stops on touch). Without it the story is a normal full-width section that pins while the page
 * scrolls past it.
 */
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";

export type FieldJournalStamp = {
  /** Seed for the generated picture inside the stamp (any whole number). */
  art: number;
  /** Big footer word on the stamp (shown upper-case). */
  name: string;
  /** Label beside it (defaults to name). */
  note?: string;
  /** Small word top-left of the stamp. */
  header?: string;
  /** Letter in the little square top-right. */
  symbol?: string;
};

export type FieldJournalProps = {
  /** Exactly three are laid out on the route. */
  stamps?: FieldJournalStamp[];
  nav?: string[];
  /** Index of the dimmed nav word. */
  dimNav?: number;
  /** The bottom line. */
  coords?: string;
  /** How long the scroll is, in screen widths. */
  length?: number;
  grain?: boolean;
  vignette?: boolean;
  /** 0..1 as the route is travelled. */
  onProgress?: (p: number) => void;
  /** A stamp's note appeared. */
  onStampReach?: (index: number, stamp: FieldJournalStamp) => void;
  onStampClick?: (index: number, stamp: FieldJournalStamp) => void;
  onNavClick?: (label: string, index: number) => void;
  /** Put the story in a rounded screen that scrolls on its own. */
  contained?: boolean;
  /** Demo scroll tour (only when contained). */
  autoplay?: boolean;
  /** ms after the last touch before the tour starts again. */
  autoplayIdle?: number;
  className?: string;
  style?: CSSProperties;
};

const DEMO: FieldJournalStamp[] = [
  { art: 3, name: "Quiet Ridge", header: "NORTH", symbol: "A" },
  { art: 7, name: "Salt Meadow", header: "NORTH", symbol: "B" },
  { art: 12, name: "Far Terrace", header: "NORTH", symbol: "C" },
];
const PATH = "M 500 500 C 800 600, 1200 400, 1400 800 C 1600 1200, 1500 1400, 2000 1350 C 2500 1300, 2800 1100, 3000 1500 S 3200 2000, 3500 2000";
const AT = [0, 0.45, 0.95]; // scroll progress at which each note appears
const POS = [
  { x: 0.5, y: 0.5, r: -4, side: "r", ny: 15, nr: -6 },
  { x: 2, y: 1.35, r: 5, side: "l", ny: 35, nr: 8 },
  { x: 3.5, y: 2, r: -3, side: "r", ny: 25, nr: -5 },
];

function seeded(seed: number) {
  let s = (Math.abs(seed) * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** A small landscape: a sun and three layers of hills. Uses currentColor. */
function StampArt({ seed }: { seed: number }) {
  const r = seeded(seed);
  const W = 200, H = 260;
  const hills = [0, 1, 2].map((layer) => {
    const base = 110 + layer * 38;
    const amp = 26 - layer * 5;
    const f1 = 0.012 + r() * 0.012, f2 = 0.03 + r() * 0.02, p1 = r() * 6, p2 = r() * 6;
    let d = `M0 ${H} L0 ${base}`;
    for (let x = 0; x <= W; x += 8) d += ` L${x} ${(base + Math.sin(x * f1 * 6 + p1) * amp + Math.sin(x * f2 * 6 + p2) * amp * 0.35).toFixed(1)}`;
    return <path key={layer} d={`${d} L${W} ${H} Z`} fill="currentColor" opacity={0.18 + layer * 0.22} />;
  });
  const sx = 50 + r() * 100, sy = 40 + r() * 36;
  return (
    <svg className="dfj-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <circle cx={sx} cy={sy} r={24 + r() * 8} fill="currentColor" opacity={0.85} />
      <circle cx={sx} cy={sy} r={40 + r() * 10} fill="none" stroke="currentColor" strokeWidth={1} opacity={0.35} />
      {hills}
    </svg>
  );
}

export default function FieldJournal({
  stamps = DEMO,
  nav = ["quantlab", "All", "About"],
  dimNav = 1,
  coords = "BASE CAMP - N 00° 00' 00.00\" E 00° 00' 00.00\"",
  length = 4,
  grain = true,
  vignette = true,
  onProgress,
  onStampReach,
  onStampClick,
  onNavClick,
  contained = false,
  autoplay = false,
  autoplayIdle = 6000,
  className,
  style,
}: FieldJournalProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const scrollRef = useRef<HTMLDivElement>(null), trackRef = useRef<HTMLDivElement>(null), stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null), maskRef = useRef<SVGPathElement>(null);
  const [shown, setShown] = useState([false, false, false]);
  const touring = useRef(false);
  const cb = useRef({ onProgress, onStampReach }); cb.current = { onProgress, onStampReach };
  const stampsRef = useRef(stamps); stampsRef.current = stamps;

  // the scrub: read scroll progress, ease toward it (sleeps when settled)
  useEffect(() => {
    const track = trackRef.current, stage = stageRef.current, scene = sceneRef.current, mask = maskRef.current;
    if (!track || !stage || !scene || !mask) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const len = mask.getTotalLength();
    mask.style.strokeDasharray = `${len}`;
    let cur = 0, raf = 0, lastSent = -1;
    const seen = [false, false, false];
    const target = () => {
      const tr = track.getBoundingClientRect();
      const top = contained ? scrollRef.current!.getBoundingClientRect().top : 0;
      const vh = contained ? scrollRef.current!.clientHeight : window.innerHeight;
      const span = tr.height - vh;
      return span > 0 ? Math.min(1, Math.max(0, (top - tr.top) / span)) : 0;
    };
    const frame = () => {
      raf = 0;
      const t = target();
      cur = reduce ? t : cur + (t - cur) * 0.12;
      if (Math.abs(t - cur) < 0.0004) cur = t;
      const W = stage.clientWidth, H = stage.clientHeight;
      scene.style.transform = `translate3d(${-3 * W * cur}px, ${-1.5 * H * cur}px, 0)`;
      mask.style.strokeDashoffset = `${len * (1 - cur)}`;
      AT.forEach((a, i) => {
        if (i > 0 && !seen[i] && cur >= a - 0.001) {
          seen[i] = true;
          setShown((s) => { const n = s.slice(); n[i] = true; return n; });
          if (!touring.current) cb.current.onStampReach?.(i, stampsRef.current[i]);
        }
      });
      const r = Math.round(cur * 1000) / 1000;
      if (r !== lastSent) { lastSent = r; if (!touring.current) cb.current.onProgress?.(r); }
      if (cur !== t) kick();
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const src: HTMLElement | Window = contained ? scrollRef.current! : window;
    src.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    kick();
    const first = window.setTimeout(() => {
      seen[0] = true;
      setShown((s) => [true, s[1], s[2]]);
      if (!touring.current) cb.current.onStampReach?.(0, stampsRef.current[0]);
    }, reduce ? 0 : 500);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(first);
      src.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
    };
  }, [contained]);

  // stage scale: designed at 1100 x 700, never smaller than .5
  useEffect(() => {
    const stage = stageRef.current; if (!stage) return;
    const set = () => stage.style.setProperty("--k", String(Math.max(0.5, Math.min(1, stage.clientWidth / 1100, stage.clientHeight / 700) * (stage.clientWidth < 640 ? 1.5 : 1))));
    set(); const ro = new ResizeObserver(set); ro.observe(stage); return () => ro.disconnect();
  }, []);

  // demo tour: scroll the screen down the route, hold, back to the top; the first real touch stops it
  const play = autoplay && contained;
  useEffect(() => {
    if (!play || typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const sc = scrollRef.current; if (!sc) return;
    let run = 0, idle = 0, raf = 0;
    let timer = 0;
    const glide = (to: number, ms: number, me: number) => new Promise<void>((ok, no) => {
      const from = sc.scrollTop, t0 = performance.now();
      const step = (now: number) => {
        if (me !== run) return no();
        const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        sc.scrollTop = from + (to - from) * e; if (k < 1) raf = requestAnimationFrame(step); else ok();
      };
      raf = requestAnimationFrame(step);
    });
    const wait = (ms: number, me: number) => new Promise<void>((ok, no) => { timer = window.setTimeout(() => (me === run ? ok() : no()), ms); });
    const tour = async () => {
      const me = ++run; touring.current = true;
      try {
        await wait(4000, me);
        const end = sc.scrollHeight - sc.clientHeight;
        await glide(end, 11000, me); await wait(2200, me); await glide(0, 2600, me); await wait(1200, me);
        touring.current = false; tour();
      } catch { /* stopped */ }
    };
    const stop = (e: Event) => { if (!e.isTrusted) return; run++; cancelAnimationFrame(raf); clearTimeout(timer); touring.current = false; clearTimeout(idle); idle = window.setTimeout(tour, autoplayIdle); };
    tour();
    const evs = ["pointerdown", "wheel", "touchstart", "keydown"] as const;
    evs.forEach((ev) => sc.addEventListener(ev, stop, { passive: true }));
    return () => { run++; cancelAnimationFrame(raf); clearTimeout(timer); touring.current = false; clearTimeout(idle); evs.forEach((ev) => sc.removeEventListener(ev, stop)); };
  }, [play, autoplayIdle]);

  const vars = { "--len": length } as CSSProperties;
  const story = (
    <div ref={trackRef} className="dfj-track">
      <div ref={stageRef} className="dfj-stage">
        <div ref={sceneRef} className="dfj-scene">
          <svg className="dfj-trail" viewBox="0 0 4000 3000" preserveAspectRatio="none" aria-hidden="true">
            <defs><mask id={`dfj-mask-${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="4000" height="3000"><path ref={maskRef} d={PATH} stroke="white" strokeWidth="40" fill="none" /></mask></defs>
            <path className="dfj-dots" d={PATH} mask={`url(#dfj-mask-${uid})`} />
          </svg>
          {stamps.slice(0, 3).map((s, i) => {
            const p = POS[i];
            return (
              <div key={i} className="dfj-wrap" style={{ left: `${(p.x / 4) * 100}%`, top: `${(p.y / 3) * 100}%`, "--r": `${p.r}deg` } as CSSProperties}>
                <button type="button" className="dfj-stamp" aria-label={s.name} onClick={() => onStampClick?.(i, s)}>
                  <span className="dfj-bg" />
                  <span className="dfj-inner">
                    <StampArt seed={s.art} />
                    <span className="dfj-hd"><span>{s.header ?? "NORTH"}</span><span className="dfj-sym">{s.symbol ?? "A"}</span></span>
                    <span className="dfj-ft">{s.name}</span>
                  </span>
                </button>
                <span className={"dfj-note dfj-" + p.side + (shown[i] ? " on" : "")} style={{ top: `${p.ny}%`, "--nr": `${p.nr}deg` } as CSSProperties}>{s.note ?? s.name}</span>
              </div>
            );
          })}
        </div>
        {grain && <div className="dfj-grain" aria-hidden="true" />}
        {vignette && <div className="dfj-vig" aria-hidden="true" />}
        <div className="dfj-ui">
          <div className="dfj-top">
            {nav.map((n, i) => <button key={i} type="button" className={"dfj-nav" + (i === dimNav ? " dim" : "")} onClick={() => onNavClick?.(n, i)}>{n}</button>)}
          </div>
          <div className="dfj-coords">{coords}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className={"dfj" + (contained ? " dfj-demo" : "") + (className ? " " + className : "")} style={{ ...vars, ...style }}>
      <style>{CSS}</style>
      {contained
        ? <div className="dfj-screen"><div ref={scrollRef} className="dfj-scroll">{story}</div></div>
        : story}
    </div>
  );
}

export function Demo() {
  return <FieldJournal contained autoplay />;
}

const CSS = `
.dfj { box-sizing: border-box; position: relative; width: 100%; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); color: var(--ql-text, #111110); }
.dfj *, .dfj *::before, .dfj *::after { box-sizing: border-box; }
.dfj button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.dfj.dfj-demo { min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; padding: 32px; }
.dfj .dfj-screen { position: relative; width: 92%; max-width: 1120px; aspect-ratio: 16 / 10; max-height: calc(100dvh - 64px); overflow: hidden; background: var(--ql-bg, #f3f2ee); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); isolation: isolate; }
@media (max-width: 640px) { .dfj.dfj-demo { padding: 16px; } .dfj .dfj-screen { width: 100%; aspect-ratio: 9 / 16; max-height: calc(100dvh - 32px); } }
.dfj .dfj-scroll { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; scrollbar-width: none; overscroll-behavior: contain; }
.dfj .dfj-scroll::-webkit-scrollbar { display: none; }

.dfj .dfj-track { position: relative; background: var(--ql-bg, #f3f2ee); height: calc(100vh + var(--len) * 100vw); }
.dfj.dfj-demo .dfj-scroll { container-type: size; }
.dfj.dfj-demo .dfj-track { height: calc(100cqh + var(--len) * 100cqw); }
.dfj .dfj-stage { position: sticky; top: 0; width: 100%; height: 100vh; overflow: hidden; --k: 1; }
.dfj.dfj-demo .dfj-stage { height: 100cqh; }
.dfj .dfj-scene { position: absolute; left: 0; top: 0; width: 400%; height: 300%; will-change: transform; }
.dfj .dfj-trail { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 2; pointer-events: none; }
.dfj .dfj-dots { stroke: var(--ql-text-2, #4a4944); stroke-width: 8; stroke-dasharray: 16 20; stroke-linecap: round; fill: none; }

.dfj .dfj-wrap { position: absolute; z-index: 3; transform: translate(-50%, -50%) rotate(var(--r)); }
.dfj .dfj-stamp { position: relative; display: block; width: calc(280px * var(--k)); height: calc(380px * var(--k)); filter: drop-shadow(0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22))) drop-shadow(0 22px 28px color-mix(in srgb, black 24%, transparent)); transition: transform var(--ql-m-move, 400ms) cubic-bezier(.16,1,.3,1); outline: none; }
@media (hover: hover) { .dfj .dfj-stamp:hover { transform: scale(1.05) rotate(calc(var(--r) * -1)); } }
.dfj .dfj-stamp:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 6px; }
.dfj .dfj-bg { position: absolute; inset: 0; background: var(--ql-surface-1, #faf9f6);
  -webkit-mask: linear-gradient(black 0 0) center / calc(100% - 20px) calc(100% - 20px) no-repeat, radial-gradient(circle at 10px 10px, transparent 5px, black 5.5px) -10px -10px / 20px 20px;
  mask: linear-gradient(black 0 0) center / calc(100% - 20px) calc(100% - 20px) no-repeat, radial-gradient(circle at 10px 10px, transparent 5px, black 5.5px) -10px -10px / 20px 20px; }
.dfj .dfj-inner { position: absolute; inset: calc(20px * var(--k)); border: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); display: block; background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); overflow: hidden; }
.dfj .dfj-art { position: absolute; inset: 0; width: 100%; height: 100%; color: var(--ql-on-accent, #faf9f6); }
.dfj .dfj-hd { position: absolute; top: calc(20px * var(--k)); left: calc(20px * var(--k)); right: calc(20px * var(--k)); display: flex; justify-content: space-between; align-items: center; color: var(--ql-on-accent, #faf9f6); font-size: calc(var(--ql-t-16, 1rem) * var(--k)); font-weight: 700; line-height: 1; letter-spacing: .14em; }
.dfj .dfj-sym { width: calc(28px * var(--k)); height: calc(28px * var(--k)); border: 2px solid var(--ql-on-accent, #faf9f6); display: flex; align-items: center; justify-content: center; font-size: calc(var(--ql-t-14, .875rem) * var(--k)); font-weight: 700; letter-spacing: 0; border-radius: var(--ql-r-1, 8px); }
.dfj .dfj-ft { position: absolute; bottom: 0; left: 0; right: 0; padding: calc(14px * var(--k)) calc(20px * var(--k)); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font-family: var(--ql-font-display, Inter, -apple-system, "Segoe UI", sans-serif); font-size: calc(var(--ql-t-20, 1.25rem) * 1.2 * var(--k)); font-weight: 700; line-height: 1.05; letter-spacing: .02em; text-transform: uppercase; text-align: left; }

.dfj .dfj-note { position: absolute; font-family: var(--ql-font-display, Inter, -apple-system, "Segoe UI", sans-serif); font-size: calc(var(--ql-t-56, 3.5rem) * 1.1 * var(--k)); font-weight: 600; font-style: italic; letter-spacing: -.03em; line-height: 1.1; color: var(--ql-text, #111110); white-space: nowrap; pointer-events: none;
  opacity: 0; transform: translateY(30px) rotate(var(--nr)); transition: opacity calc(var(--ql-m-move, 400ms) * 3) cubic-bezier(.25,1,.5,1), transform calc(var(--ql-m-move, 400ms) * 3) cubic-bezier(.25,1,.5,1); }
.dfj .dfj-note.dfj-r { left: 125%; }
.dfj .dfj-note.dfj-l { right: 125%; }
.dfj .dfj-note.on { opacity: 1; transform: translateY(0) rotate(var(--nr)); }

.dfj .dfj-grain { position: absolute; inset: 0; z-index: 8; opacity: .06; pointer-events: none; background-image: url('data:image/svg+xml;utf8,<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(%23n)"/></svg>'); }
.dfj .dfj-vig { position: absolute; inset: 0; z-index: 9; pointer-events: none; background: radial-gradient(circle, transparent 45%, color-mix(in srgb, var(--ql-text, #111110) 10%, transparent) 130%); }
.dfj .dfj-ui { position: absolute; inset: 0; z-index: 10; display: flex; flex-direction: column; justify-content: space-between; padding: calc(32px * var(--k)) calc(48px * var(--k)); pointer-events: none; }
.dfj .dfj-top { display: flex; justify-content: space-between; align-items: flex-start; }
.dfj .dfj-nav { pointer-events: auto; min-height: 44px; min-width: 44px; padding: 0 12px; margin: -14px -12px 0; font-size: var(--ql-t-13, .8125rem); font-weight: 600; letter-spacing: .04em; color: var(--ql-text, #111110); transition: opacity var(--ql-m-fast, 160ms) ease; }
.dfj .dfj-nav:first-child { font-size: var(--ql-t-16, 1rem); letter-spacing: -.03em; font-weight: 700; }
.dfj .dfj-nav.dim { opacity: .55; }
@media (hover: hover) { .dfj .dfj-nav:hover { opacity: .75; } }
.dfj .dfj-nav:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: -4px; border-radius: var(--ql-r-pill, 999px); }
.dfj .dfj-coords { text-align: center; font-size: var(--ql-t-11, .6875rem); font-weight: 600; line-height: 1.4; letter-spacing: .17em; color: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; }
@media (max-width: 640px) { .dfj .dfj-coords { letter-spacing: .1em; } }
@media (prefers-reduced-motion: reduce) { .dfj .dfj-note, .dfj .dfj-stamp { transition: none; } }
`;
