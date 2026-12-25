// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as RPointerEvent } from "react";

export type MagneticTab = { id: string; label: string; tag?: string; href?: string };
export type MagneticTabsProps = {
  items?: MagneticTab[];
  /** Controlled active id. */
  value?: string;
  defaultValue?: string;
  onChange?: (id: string, item: MagneticTab) => void;
  /** Id of the hovered or focused item, null when the pointer leaves the bar. */
  onHover?: (id: string | null) => void;
  /** Soft "thock" on each new item. Starts on when true. */
  sound?: boolean;
  /** Show the speaker button at the end of the bar. */
  soundToggle?: boolean;
  onSoundChange?: (on: boolean) => void;
  /** 0 to 1. */
  volume?: number;
  /** Hz of the thock body. */
  pitch?: number;
  /** How far the pill leans toward the pointer, px. */
  magnet?: number;
  stiffness?: number;
  damping?: number;
  /** 0 to 0.85: how much later the trailing edge follows. */
  stretch?: number;
  underline?: boolean;
  /** Accessible name of the bar. */
  label?: string;
  /** Demo only: an invisible pointer moves across the items until the first real hover. */
  autoplay?: boolean;
  autoplayEvery?: number;
  className?: string;
  style?: CSSProperties;
};

const DEFAULT_ITEMS: MagneticTab[] = [
  { id: "today", label: "Today" },
  { id: "plan", label: "Plan" },
  { id: "trades", label: "Trades", tag: "4" },
  { id: "review", label: "Review" },
  { id: "lessons", label: "Lessons" },
];

// Short soft "thock" made with Web Audio, no file. Browsers allow it only after a click or key press.
let audioCtx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  return audioCtx;
}
function thock(volume: number, pitch: number) {
  const c = audioCtx;
  if (!c || c.state !== "running") return;
  const t = c.currentTime;
  const out = c.createGain();
  out.gain.value = Math.max(0, Math.min(1, volume));
  out.connect(c.destination);
  const o = c.createOscillator();
  o.type = "triangle";
  o.frequency.setValueAtTime(pitch * 1.6, t);
  o.frequency.exponentialRampToValueAtTime(pitch, t + 0.018);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.9, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.05);
  const n = c.createBuffer(1, Math.floor(c.sampleRate * 0.008), c.sampleRate);
  const d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = c.createBufferSource();
  s.buffer = n;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 2400;
  bp.Q.value = 0.8;
  const ng = c.createGain();
  ng.gain.value = 0.18;
  s.connect(bp).connect(ng).connect(out);
  s.start(t);
}

export default function MagneticTabs({
  items = DEFAULT_ITEMS, value, defaultValue, onChange, onHover,
  sound = true, soundToggle = true, onSoundChange, volume = 0.35, pitch = 160,
  magnet = 3, stiffness = 620, damping = 44, stretch = 0.5, underline = true,
  label = "Sections", autoplay = false, autoplayEvery = 1100, className, style,
}: MagneticTabsProps) {
  const [inner, setInner] = useState(defaultValue ?? items[0]?.id);
  const active = value ?? inner;
  const [hover, setHover] = useState<string | null>(null);
  const hoverRef = useRef<string | null>(null);
  const [demo, setDemo] = useState(autoplay);
  const [soundOn, setSoundOn] = useState(sound);
  const [unlocked, setUnlocked] = useState(false);
  const audible = soundOn && unlocked;
  const pressAudible = useRef<boolean | null>(null);
  const alive = useRef(true);
  useEffect(() => setSoundOn(sound), [sound]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const barRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const pillRef = useRef<HTMLSpanElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const reduced = useRef(false);

  // The pill is drawn from two edges on their own springs. The leading edge is quick, the trailing edge
  // follows a beat later, so the pill stretches on the way and settles to the item width.
  const S = useRef({ l: 0, r: 0, vl: 0, vr: 0, tl: 0, tr: 0, o: 0, to: 0, sc: 1, lean: 0, raf: 0, last: 0 });

  const measure = (id: string | null) => {
    const bar = barRef.current, el = id ? itemRefs.current[id] : null;
    if (!bar || !el) return null;
    const b = bar.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - b.left + bar.scrollLeft, w: r.width };
  };

  const tick = useCallback((now: number) => {
    const s = S.current;
    const dt = Math.min(1 / 30, (now - (s.last || now)) / 1000 || 1 / 60);
    s.last = now;
    const tl = s.tl + s.lean, tr = s.tr + s.lean;
    if (reduced.current) { s.l = tl; s.r = tr; s.vl = s.vr = 0; }
    else {
      const right = tr - s.r > 0.5 || tl - s.l > 0.5;
      const lead = stiffness, trail = stiffness * Math.max(0.15, 1 - stretch);
      const kL = right ? trail : lead, kR = right ? lead : trail;
      const cL = damping * Math.sqrt(kL / stiffness), cR = damping * Math.sqrt(kR / stiffness);
      for (let k = 0; k < 2; k++) {
        const h = dt / 2;
        s.vl += (kL * (tl - s.l) - cL * s.vl) * h; s.l += s.vl * h;
        s.vr += (kR * (tr - s.r) - cR * s.vr) * h; s.r += s.vr * h;
      }
    }
    s.o += (s.to - s.o) * Math.min(1, dt * 16);
    s.sc += (1 - s.sc) * Math.min(1, dt * 14);
    const p = pillRef.current;
    if (p) {
      p.style.transform = `translate3d(${s.l.toFixed(2)}px,0,0) scale(${s.sc.toFixed(4)})`;
      p.style.width = `${Math.max(0, s.r - s.l).toFixed(2)}px`;
      p.style.opacity = s.o.toFixed(3);
    }
    const moving = Math.abs(s.vl) + Math.abs(s.vr) > 0.4 || Math.abs(tl - s.l) + Math.abs(tr - s.r) > 0.3 || Math.abs(s.to - s.o) > 0.004 || 1 - s.sc > 0.001;
    s.raf = moving ? requestAnimationFrame(tick) : 0;
  }, [stiffness, damping, stretch]);
  const kick = () => { if (!S.current.raf) { S.current.last = 0; S.current.raf = requestAnimationFrame(tick); } };

  const goTo = useCallback((id: string | null, from?: "pointer" | "key" | "demo") => {
    const s = S.current;
    if (!id) {
      s.to = 0; s.lean = 0; kick();
      if (hoverRef.current !== null) { hoverRef.current = null; setHover(null); onHover?.(null); }
      return;
    }
    const m = measure(id);
    if (!m) return;
    const first = s.o < 0.05;
    s.tl = m.x; s.tr = m.x + m.w; s.to = 1; s.lean = 0;
    if (first) { s.l = s.tl; s.r = s.tr; s.vl = s.vr = 0; s.sc = 0.94; }
    if (hoverRef.current !== id) {
      hoverRef.current = id; setHover(id); onHover?.(id);
      if (soundOn) thock(from === "demo" ? volume * 0.6 : volume, pitch);
    }
    kick();
  }, [soundOn, volume, pitch, onHover, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const placeLine = useCallback(() => {
    const m = measure(active ?? null), l = lineRef.current;
    if (m && l) { l.style.transform = `translate3d(${m.x}px,0,0)`; l.style.width = `${m.w}px`; l.style.opacity = "1"; }
  }, [active]);
  useLayoutEffect(() => { placeLine(); }, [placeLine, items]);

  useEffect(() => {
    reduced.current = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const onResize = () => {
      placeLine();
      const h = S.current, id = hoverRef.current;
      const m = id ? measure(id) : null;
      if (m) { h.tl = h.l = m.x; h.tr = h.r = m.x + m.w; kick(); }
    };
    const unlock = () => {
      const c = getCtx();
      Promise.resolve(c?.resume?.()).then(() => { if (alive.current) setUnlocked(c?.state === "running"); });
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    document.fonts?.ready.then(() => { if (alive.current) placeLine(); });
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      cancelAnimationFrame(S.current.raf);
      S.current.raf = 0;
    };
  }, [placeLine]); // eslint-disable-line react-hooks/exhaustive-deps

  // Demo: an invisible pointer visits each item, pauses, and leaves now and then.
  useEffect(() => {
    if (!demo || !items.length) return;
    let i = 0, on = true, t: ReturnType<typeof setTimeout>;
    const order = [...items.map((x) => x.id), null as string | null];
    const step = () => {
      if (!on) return;
      const id = order[i % order.length];
      i++;
      goTo(id, "demo");
      t = setTimeout(step, id ? autoplayEvery : autoplayEvery * 0.8);
    };
    t = setTimeout(step, 500);
    return () => { on = false; clearTimeout(t); };
  }, [demo, items, autoplayEvery, goTo]);
  const stopDemo = () => { if (demo) setDemo(false); };

  const select = (it: MagneticTab) => { if (value === undefined) setInner(it.id); onChange?.(it.id, it); };
  const onKey = (e: KeyboardEvent<HTMLElement>, idx: number) => {
    const n = items.length;
    let j = -1;
    if (e.key === "ArrowRight") j = (idx + 1) % n;
    else if (e.key === "ArrowLeft") j = (idx - 1 + n) % n;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = n - 1;
    if (j >= 0) { e.preventDefault(); itemRefs.current[items[j].id]?.focus(); }
  };

  return (
    <div className={"qlmt-root" + (className ? " " + className : "")} style={style}>
      <style>{CSS}</style>
      <div className={"qlmt-bar" + (underline ? " qlmt-has-line" : "")} ref={barRef} role="navigation" aria-label={label}
        onPointerLeave={() => { if (!demo) goTo(null, "pointer"); }} onPointerEnter={stopDemo}>
        <span className="qlmt-pill" ref={pillRef} aria-hidden="true" />
        {items.map((it, idx) => {
          const common = {
            ref: (el: HTMLElement | null) => { itemRefs.current[it.id] = el; },
            className: "qlmt-item" + (it.id === active ? " is-active" : "") + (it.id === hover ? " is-hot" : ""),
            "aria-current": it.id === active ? ("page" as const) : undefined,
            onPointerEnter: () => { stopDemo(); goTo(it.id, "pointer"); },
            onPointerMove: (e: RPointerEvent<HTMLElement>) => {
              if (!magnet || reduced.current) return;
              const r = e.currentTarget.getBoundingClientRect();
              const k = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
              S.current.lean = Math.max(-1, Math.min(1, k)) * magnet;
              kick();
            },
            onFocus: () => { stopDemo(); goTo(it.id, "key"); },
            onBlur: () => { requestAnimationFrame(() => { if (!barRef.current?.contains(document.activeElement)) goTo(null, "key"); }); },
            onKeyDown: (e: KeyboardEvent<HTMLElement>) => onKey(e, idx),
            onClick: () => select(it),
          };
          const inside = <>{it.label}{it.tag ? <span className="qlmt-tag">{it.tag}</span> : null}</>;
          return it.href
            ? <a key={it.id} {...common} href={it.href}>{inside}</a>
            : <button key={it.id} {...common} type="button">{inside}</button>;
        })}
        {soundToggle ? (
          <button type="button" className={"qlmt-sound" + (audible ? " is-on" : "")} aria-pressed={audible}
            aria-label={audible ? "Turn hover sound off" : "Turn hover sound on"}
            onPointerEnter={() => { if (!demo) goTo(null, "pointer"); }}
            onPointerDown={() => { pressAudible.current = audible; }}
            onClick={() => {
              // Read what the button showed at press time: the page-wide unlock runs between press and click.
              const was = pressAudible.current ?? audible;
              pressAudible.current = null;
              const next = !was;
              setSoundOn(next);
              onSoundChange?.(next);
              const c = getCtx();
              if (next && c) Promise.resolve(c.resume?.()).then(() => { if (!alive.current) return; setUnlocked(c.state === "running"); thock(volume, pitch); });
            }}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 6h2.2L8 3.2v9.6L4.7 10H2.5z" fill="currentColor" />
              {audible
                ? <path d="M10.4 5.6a3.4 3.4 0 0 1 0 4.8M12.3 3.8a6 6 0 0 1 0 8.4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                : <path d="M10.6 6.2l3.6 3.6M14.2 6.2l-3.6 3.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />}
            </svg>
          </button>
        ) : null}
        {underline ? <span className="qlmt-line" ref={lineRef} aria-hidden="true" /> : null}
      </div>
    </div>
  );
}

const CSS = `
.qlmt-root { font-family: var(--ql-font, system-ui, sans-serif); max-width: 100%; -webkit-font-smoothing: antialiased; }
.qlmt-root *, .qlmt-root *::before, .qlmt-root *::after { box-sizing: border-box; }
.qlmt-bar { position: relative; display: flex; width: max-content; max-width: 100%; align-items: center; gap: 2px; padding: 4px 4px 8px; overflow-x: auto; scrollbar-width: none; }
.qlmt-bar::-webkit-scrollbar { display: none; }
.qlmt-bar.qlmt-has-line { box-shadow: inset 0 -1px 0 var(--ql-hairline, rgba(17,17,16,0.1)); }
.qlmt-pill { position: absolute; left: 0; top: 4px; height: 44px; border-radius: var(--ql-r-pill, 999px); background: color-mix(in srgb, var(--ql-text, #111110) 8%, transparent); opacity: 0; pointer-events: none; will-change: transform, width, opacity; }
.qlmt-item { position: relative; z-index: 1; display: inline-flex; align-items: center; gap: 8px; height: 44px; min-width: 44px; padding: 0 18px; margin: 0; border: 0; border-radius: var(--ql-r-pill, 999px); background: none; cursor: pointer; white-space: nowrap; flex: none; justify-content: center;
  font: 500 var(--ql-t-14, 0.875rem)/1 var(--ql-font, system-ui, sans-serif); letter-spacing: -0.01em; color: var(--ql-text-3, #6d6b64); text-decoration: none; transition: color var(--ql-m-fast, 160ms) ease, transform var(--ql-m-press, 150ms) ease; -webkit-tap-highlight-color: transparent; }
.qlmt-item.is-hot, .qlmt-item.is-active { color: var(--ql-text, #111110); }
.qlmt-item:active { transform: scale(0.97); }
.qlmt-item:focus-visible, .qlmt-sound:focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 2px; }
.qlmt-tag { display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 22px; padding: 0 7px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font: 600 var(--ql-t-11, 0.6875rem)/1 var(--ql-font, system-ui, sans-serif); letter-spacing: 0; font-variant-numeric: tabular-nums; }
.qlmt-sound { position: relative; flex: none; margin: 0 0 0 14px; width: 44px; height: 44px; display: inline-grid; place-items: center; border: 0; border-radius: var(--ql-r-pill, 999px); background: none; color: var(--ql-text-3, #6d6b64); cursor: pointer; transition: color var(--ql-m-fast, 160ms) ease, background-color var(--ql-m-fast, 160ms) ease; }
.qlmt-sound.is-on { color: var(--ql-text, #111110); }
.qlmt-sound::before { content: ""; position: absolute; left: -8px; top: 12px; bottom: 12px; width: 1px; background: var(--ql-hairline, rgba(17,17,16,0.1)); }
@media (hover: hover) { .qlmt-sound:hover { background: color-mix(in srgb, var(--ql-text, #111110) 8%, transparent); color: var(--ql-text, #111110); } }
.qlmt-sound:active { transform: scale(0.94); }
.qlmt-line { position: absolute; left: 0; bottom: 0; height: 2px; border-radius: 2px; background: var(--ql-text, #111110); opacity: 0; pointer-events: none; transition: transform var(--ql-m-move, 320ms) cubic-bezier(0.2, 0.8, 0.2, 1), width var(--ql-m-move, 320ms) cubic-bezier(0.2, 0.8, 0.2, 1); }
@media (prefers-reduced-motion: reduce) { .qlmt-line, .qlmt-item, .qlmt-sound { transition: none; } .qlmt-item:active, .qlmt-sound:active { transform: none; } }
`;

type Panel = { title: string; lead: string; rows: [string, string][] };
const PANELS: Record<string, Panel> = {
  today: { title: "Tuesday, demo session", lead: "Two setups on the list. Stop trading after two losses.", rows: [["Max loss rule", "2 trades"], ["Instruments", "ES, NQ"], ["Streak", "6 days"]] },
  plan: { title: "Day plan", lead: "Wait for the opening range. Only A setups, risk 0.5R per trade.", rows: [["Setup A", "Range break, retest"], ["Setup B", "Failed breakout"], ["Risk per trade", "0.5R"]] },
  trades: { title: "Trades", lead: "Four demo trades logged. Net result for the day: +1.0R.", rows: [["ES long", "+1.2R"], ["NQ short", "-0.5R"], ["ES long", "+0.8R"], ["NQ long", "-0.5R"]] },
  review: { title: "Weekly review", lead: "Rules followed on 18 of 20 trades. Both breaks came after a loss.", rows: [["Rules followed", "90%"], ["Best setup", "Range break"], ["Focus next week", "No trade after two losses"]] },
  lessons: { title: "Lessons", lead: "Short notes you wrote after each week. Private to you.", rows: [["Patience pays", "Week 12"], ["Size down on news", "Week 10"], ["Journal before sleep", "Week 8"]] },
};

export function Demo() {
  const [tab, setTab] = useState("trades");
  const p = PANELS[tab];
  return (
    <div style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", placeItems: "center", padding: 24, fontFamily: "var(--ql-font, system-ui, sans-serif)" }}>
      <div style={{ width: "min(560px, 100%)", minWidth: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 28, justifyItems: "start" }}>
        <MagneticTabs value={tab} onChange={setTab} autoplay sound={false} soundToggle />
        <div key={tab} style={{ width: "100%", background: "var(--ql-surface-1, #faf9f6)", borderRadius: "var(--ql-r-4, 28px)", padding: 28, boxShadow: "var(--ql-ring, 0 0 0 1px rgba(17,17,16,0.06)), var(--ql-lift, 0 8px 24px rgba(17,17,16,0.08))", color: "var(--ql-text, #111110)" }}>
          <div style={{ fontFamily: "var(--ql-font-display, var(--ql-font, system-ui))", fontSize: "var(--ql-t-28, 1.75rem)", letterSpacing: "-0.02em", lineHeight: 1.1 }}>{p.title}</div>
          <p style={{ margin: "10px 0 20px", color: "var(--ql-text-2, #4a4944)", fontSize: "var(--ql-t-14, 0.875rem)", lineHeight: 1.5 }}>{p.lead}</p>
          {p.rows.map(([a, b], i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", borderTop: "1px solid var(--ql-hairline, rgba(17,17,16,0.1))", fontSize: "var(--ql-t-14, 0.875rem)" }}>
              <span style={{ color: "var(--ql-text-2, #4a4944)" }}>{a}</span>
              <span style={{ fontVariantNumeric: "tabular-nums", color: b.startsWith("+") ? "var(--ql-up, #0b6e4d)" : b.startsWith("-") ? "var(--ql-down, #b3261e)" : "var(--ql-text, #111110)" }}>{b}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
