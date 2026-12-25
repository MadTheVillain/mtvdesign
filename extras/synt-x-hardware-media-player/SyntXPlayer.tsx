"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * SyntXPlayer - a small hardware-style media player: a soft-edged body, a screen, a speaker grille and three keys
 * (React 18/19 + TypeScript, no dependencies).
 *
 * The "video" is a generated reel (<Reel t/>): rings, an orbiting dot and level bars that move with the clock, drawn
 * as SVG in the body's two tones. It has no sound and no file. Pass `renderScreen` to draw your own (get the time).
 * Play and pause by the center key, the screen or Space. Prev and next jump `skipSeconds`; Left and Right do the same.
 * While it plays, the screen overlays fade after `idleMs`. On a mouse, the body tilts a little toward the pointer.
 * `autoplay` starts it by itself (not under reduced motion). The body is the accent ink in light and the accent
 * (ivory) in dark; the screen is the opposite tone, all from the --ql-* tokens.
 */
import React, { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export interface SyntXPlayerProps {
  label?: string;                 // wordmark under the screen (default "quantlab")
  duration?: number;              // seconds in one loop (24)
  skipSeconds?: number;           // 5
  idleMs?: number;                // 2000
  scale?: number;                 // size of the whole device, 1 = 320px wide
  tilt?: boolean;                 // tilt toward the mouse (true)
  autoplay?: boolean;             // start playing by itself (false)
  backdrop?: boolean;             // paint the page color around it (false)
  renderScreen?: (t: number, playing: boolean) => ReactNode;
  onPlayingChange?: (playing: boolean) => void;
  className?: string;
  style?: CSSProperties;
}

const calm = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The generated picture, on a 160 x 100 grid. t is seconds. */
export function Reel({ t }: { t: number }) {
  const bars = Array.from({ length: 16 }, (_, i) => 6 + (Math.sin(t * 3.1 + i * 0.7) * 0.5 + 0.5) * 26 * (0.5 + 0.5 * Math.sin(t * 0.8 + i * 0.3 + 1) ** 2));
  const ring = (k: number) => 14 + k * 11 + Math.sin(t * 1.6 - k * 0.8) * 3.5;
  const a = t * 1.1;
  return (
    <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="160" height="100" className="sx-r0" />
      <g transform="translate(80 40)">
        {[0, 1, 2, 3].map(k => <circle key={k} r={ring(k)} className="sx-rl" style={{ opacity: 1 - k * 0.2 }} />)}
        <circle r="6" className="sx-r1" />
        <circle cx={Math.cos(a) * 30} cy={Math.sin(a) * 30 * 0.7} r="3.2" className="sx-r1" />
      </g>
      {bars.map((h, i) => <rect key={i} x={14 + i * 8.4} y={96 - h} width="4.6" height={h} rx="2.3" className="sx-r1" style={{ opacity: 0.35 + (h / 32) * 0.6 }} />)}
    </svg>
  );
}

export default function SyntXPlayer({
  label = "quantlab", duration = 24, skipSeconds = 5, idleMs = 2000, scale = 1, tilt: tiltOn = true, autoplay = false, backdrop = false,
  renderScreen, onPlayingChange, className, style,
}: SyntXPlayerProps = {}) {
  const deviceRef = useRef<HTMLDivElement>(null);
  const idleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const st = useRef({ t: 0, playing: false });
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, on: false });
  const cb = useRef({ onPlayingChange }); cb.current = { onPlayingChange };

  const wake = useCallback(() => {
    setHidden(false);
    if (idleRef.current) clearTimeout(idleRef.current);
    if (st.current.playing) idleRef.current = setTimeout(() => setHidden(true), idleMs);
  }, [idleMs]);

  const setPlay = useCallback((on: boolean, notify = true) => {
    st.current.playing = on; setPlaying(on); if (notify) cb.current.onPlayingChange?.(on); wake();
  }, [wake]);
  const toggle = useCallback(() => setPlay(!st.current.playing), [setPlay]);

  const skip = useCallback((dir: -1 | 1) => {
    const s = st.current;
    s.t = ((s.t + dir * skipSeconds) % duration + duration) % duration; setTime(s.t);
    setFlash(dir < 0 ? `-${skipSeconds}s` : `+${skipSeconds}s`);
    if (skipRef.current) clearTimeout(skipRef.current);
    skipRef.current = setTimeout(() => setFlash(null), 600);
    wake();
  }, [skipSeconds, duration, wake]);

  // the clock: rAF while playing (a once-a-second tick under reduced motion)
  useEffect(() => {
    if (!playing) return;
    const s = st.current;
    if (calm()) { const id = setInterval(() => { s.t = (s.t + 1) % duration; setTime(s.t); }, 1000); return () => clearInterval(id); }
    let raf = 0, last = 0;
    const step = (n: number) => { const d = last ? Math.min(0.1, (n - last) / 1000) : 0; last = n; s.t = (s.t + d) % duration; setTime(s.t); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, duration]);

  useEffect(() => {
    if (!autoplay || calm()) return;
    const id = setTimeout(() => setPlay(true, false), 700);
    return () => clearTimeout(id);
  }, [autoplay, setPlay]);

  // tilt toward the mouse (fine pointers only)
  useEffect(() => {
    if (!tiltOn || calm() || !window.matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: MouseEvent) => {
      const el = deviceRef.current; if (!el) return;
      const r = el.getBoundingClientRect();
      const near = e.clientX >= r.left - 50 && e.clientX <= r.right + 50 && e.clientY >= r.top - 50 && e.clientY <= r.bottom + 50;
      setTilt(near ? { rx: ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * -8, ry: ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 8, on: true } : { rx: 0, ry: 0, on: false });
    };
    document.addEventListener("mousemove", onMove);
    return () => document.removeEventListener("mousemove", onMove);
  }, [tiltOn]);

  useEffect(() => () => { if (idleRef.current) clearTimeout(idleRef.current); if (skipRef.current) clearTimeout(skipRef.current); }, []);

  const deviceStyle: CSSProperties = {
    transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale3d(${tilt.on ? 1.02 : 1}, ${tilt.on ? 1.02 : 1}, 1)`,
    ["--sx-sh" as string]: tilt.on ? `${-tilt.ry}px ${30 + tilt.rx}px 70px` : "0 40px 80px",
  };
  const pct = (time / duration) * 100;
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); skip(-1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); skip(1); }
    else if (e.key === " " && e.target === e.currentTarget) { e.preventDefault(); toggle(); }
  };

  return (
    <div className={`sx${backdrop ? " sx-bd" : ""}${className ? " " + className : ""}`} style={{ ["--sx-s" as string]: scale, ...style }}>
      <style>{CSS}</style>
      <div ref={deviceRef} className="sx-device" style={deviceStyle} role="group" aria-label="Media player" tabIndex={0} onKeyDown={onKey}
        onMouseMove={wake} onClick={wake} onMouseLeave={() => { if (playing) setHidden(true); }}>
        <div className={`sx-screen${hidden ? " sx-hide-ui" : ""}`} onClick={toggle}>
          {renderScreen ? renderScreen(time, playing) : <Reel t={time} />}
          <div className={`sx-pill${playing ? " sx-on" : ""}${hidden ? " sx-hide" : ""}`}><i /><span>{playing ? "Playing" : "Paused"}</span></div>
          <div className={`sx-clock${hidden ? " sx-hide" : ""}`}>{clock(time)} / {clock(duration)}</div>
          <div className={`sx-flash${flash ? " sx-show" : ""}`} role="status">{flash ?? ""}</div>
          <div className={`sx-prog${hidden ? " sx-hide" : ""}`} role="progressbar" aria-label="Position" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(time)}><b style={{ width: `${pct}%` }} /></div>
        </div>
        <div className="sx-brand">{label}</div>
        <div className="sx-grille" />
        <div className="sx-keys">
          <button type="button" className="sx-key sx-prev" aria-label={`Back ${skipSeconds} seconds`} onClick={() => skip(-1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="16,5 4,12 16,19" /><rect x="2" y="5" width="3" height="14" rx="1" /></svg>
          </button>
          <button type="button" className={`sx-key sx-play${playing ? " sx-is" : ""}`} aria-label={playing ? "Pause" : "Play"} aria-pressed={playing} onClick={toggle}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {playing ? <><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></> : <polygon points="8,5 20,12 8,19" />}
            </svg>
          </button>
          <button type="button" className="sx-key sx-next" aria-label={`Forward ${skipSeconds} seconds`} onClick={() => skip(1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="8,5 20,12 8,19" /><rect x="19" y="5" width="3" height="14" rx="1" /></svg>
          </button>
        </div>
      </div>
    </div>
  );
}

export function Demo() {
  return <SyntXPlayer backdrop autoplay scale={1.8} />;
}

const CSS = `
.sx, .sx *, .sx *::before, .sx *::after { box-sizing: border-box; }
.sx { --sx-body: var(--ql-accent, #111110); --sx-fg: var(--ql-on-accent, #faf9f6); --sx-key: color-mix(in srgb, var(--sx-body) 90%, var(--sx-fg)); --sx-screen: color-mix(in srgb, var(--sx-body) 4%, var(--sx-fg));
  position: relative; width: 100%; display: flex; justify-content: center; perspective: 1200px; color: var(--sx-fg); font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; }
.sx.sx-bd { min-height: 100vh; align-items: center; padding: 24px 16px; background: var(--ql-bg, #f3f2ee); }
.sx .sx-device { zoom: var(--sx-s, 1); width: min(320px, calc(100vw / var(--sx-s, 1) - 32px)); padding: 12px; border-radius: 40px; display: flex; flex-direction: column; gap: 14px; position: relative; transform-style: preserve-3d; background: linear-gradient(145deg, color-mix(in srgb, var(--sx-body) 86%, var(--sx-fg)), var(--sx-body)); color: var(--sx-fg);
  box-shadow: var(--sx-sh, 0 40px 80px) color-mix(in srgb, var(--ql-text, #111110) 30%, transparent), 0 0 0 4px var(--sx-body), 0 0 0 5px color-mix(in srgb, var(--sx-fg) 10%, transparent), inset 0 1.5px 2px color-mix(in srgb, var(--sx-fg) 18%, transparent), inset 0 -3px 8px color-mix(in srgb, var(--sx-body) 70%, #000);
  transition: transform var(--ql-m-fast, 160ms) cubic-bezier(.2,.8,.2,1), box-shadow var(--ql-m-fast, 160ms) cubic-bezier(.2,.8,.2,1); will-change: transform; outline: none; }
.sx .sx-device:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 8px; }
.sx .sx-screen { position: relative; width: 100%; aspect-ratio: 16 / 10; border-radius: 28px; overflow: hidden; background: var(--sx-screen); cursor: pointer; transform: translateZ(20px); box-shadow: inset 0 6px 14px color-mix(in srgb, var(--sx-body) 40%, transparent), 0 1px 1px color-mix(in srgb, var(--sx-fg) 14%, transparent); z-index: 2; }
.sx .sx-screen > svg { display: block; width: 100%; height: 100%; }
.sx .sx-screen::after { content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 5; background: linear-gradient(to bottom, color-mix(in srgb, var(--sx-screen) 80%, transparent) 0%, transparent 28%, transparent 72%, color-mix(in srgb, var(--sx-screen) 80%, transparent) 100%); transition: opacity var(--ql-m-move, 400ms) ease; }
.sx .sx-screen.sx-hide-ui::after { opacity: 0; }
.sx .sx-r0 { fill: var(--sx-screen); }
.sx .sx-r1 { fill: var(--sx-body); }
.sx .sx-rl { fill: none; stroke: var(--sx-body); stroke-width: .8; }
.sx .sx-pill, .sx .sx-clock { position: absolute; top: 12px; z-index: 10; background: var(--sx-body); color: var(--sx-fg); border-radius: var(--ql-r-pill, 999px); font-size: var(--ql-t-11, .6875rem); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; padding: 6px 12px; display: flex; align-items: center; gap: 7px; pointer-events: none; transition: opacity var(--ql-m-move, 400ms) ease; box-shadow: 0 4px 12px color-mix(in srgb, var(--sx-body) 35%, transparent); }
.sx .sx-pill { left: 14px; } .sx .sx-clock { right: 14px; font-variant-numeric: tabular-nums; letter-spacing: .04em; }
.sx .sx-hide { opacity: 0; }
.sx .sx-pill i { width: 6px; height: 6px; border-radius: 50%; background: var(--sx-fg); opacity: .45; transition: all var(--ql-m-fast, 160ms); }
.sx .sx-pill.sx-on i { opacity: 1; background: var(--ql-up, #0b6e4d); box-shadow: 0 0 0 2px var(--sx-fg); }
.sx .sx-flash { position: absolute; top: 50%; left: 50%; z-index: 10; transform: translate(-50%, -50%) scale(.85); padding: 10px 18px; border-radius: var(--ql-r-pill, 999px); background: var(--sx-body); color: var(--sx-fg); font-size: var(--ql-t-14, .875rem); font-weight: 700; opacity: 0; pointer-events: none; transition: opacity var(--ql-m-fast, 160ms), transform var(--ql-m-fast, 160ms); }
.sx .sx-flash.sx-show { opacity: 1; transform: translate(-50%, -50%) scale(1); }
.sx .sx-prog { position: absolute; left: 0; right: 0; bottom: 0; height: 4px; z-index: 10; background: color-mix(in srgb, var(--sx-body) 22%, transparent); transition: opacity var(--ql-m-move, 400ms) ease; }
.sx .sx-prog b { display: block; height: 100%; background: var(--sx-body); }
.sx .sx-brand { text-align: center; font-size: var(--ql-t-11, .6875rem); font-weight: 700; letter-spacing: .32em; color: color-mix(in srgb, var(--sx-fg) 45%, var(--sx-body)); margin: -2px 0 -4px; transform: translateZ(2px); z-index: 2; }
.sx .sx-grille { height: 20px; margin: 0 16px; background-image: radial-gradient(circle at 2.5px 2.5px, color-mix(in srgb, var(--sx-body) 40%, #000) 1.5px, transparent 1.5px), radial-gradient(circle at 2.5px 3.2px, color-mix(in srgb, var(--sx-fg) 14%, transparent) 1.5px, transparent 1.5px); background-size: 5px 5px; opacity: .85; transform: translateZ(5px); z-index: 2; }
.sx .sx-keys { display: flex; gap: 3px; height: 64px; transform: translateZ(10px); z-index: 2; }
.sx .sx-key { flex: 1; min-width: 44px; padding: 0; border: 0; border-radius: 8px; display: flex; justify-content: center; align-items: center; cursor: pointer; position: relative; background: var(--sx-key); color: var(--sx-fg);
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--sx-fg) 12%, transparent), inset 0 -2px 6px color-mix(in srgb, var(--sx-body) 60%, #000); transition: background var(--ql-m-press, 150ms), box-shadow var(--ql-m-press, 150ms); }
.sx .sx-prev { border-bottom-left-radius: 28px; } .sx .sx-next { border-bottom-right-radius: 28px; }
.sx .sx-key svg { width: 20px; height: 20px; fill: currentColor; opacity: .85; transition: transform var(--ql-m-press, 150ms); }
.sx .sx-key:hover { background: color-mix(in srgb, var(--sx-key) 92%, var(--sx-fg)); }
.sx .sx-key:active { box-shadow: inset 0 3px 8px color-mix(in srgb, var(--sx-body) 50%, #000); }
.sx .sx-key:active svg { transform: scale(.92); }
.sx .sx-key:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.sx .sx-play::after { content: ""; position: absolute; bottom: 8px; width: 4px; height: 4px; border-radius: 50%; background: color-mix(in srgb, var(--sx-fg) 25%, transparent); transition: all var(--ql-m-move, 400ms); }
.sx .sx-play.sx-is::after { background: var(--ql-up, #0b6e4d); box-shadow: 0 0 0 1.5px var(--sx-fg); }
@media (prefers-reduced-motion: reduce) { .sx .sx-device, .sx .sx-flash, .sx .sx-key, .sx .sx-key svg { transition: none; } .sx .sx-screen::after, .sx .sx-pill, .sx .sx-clock, .sx .sx-prog { transition: none; } }
`;
