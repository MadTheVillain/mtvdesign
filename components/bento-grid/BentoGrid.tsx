// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useRef, useState, type CSSProperties } from "react";

export type BentoLesson = { step: number; of: number; title: string; body: string; cta?: string };
export type BentoGridProps = {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  /** Result of each session in R. Net, green days and the chart are all computed from this. */
  sessions?: number[];
  /** One entry per day, oldest first. true = journaled. The streak is the run at the end. */
  days?: boolean[];
  rules?: { followed: number; total: number };
  lesson?: BentoLesson;
  onLessonOpen?: () => void;
  className?: string;
  style?: CSSProperties;
};

const DEMO_SESSIONS = [0.8, -0.5, 1.4, 0.6, -1.0, 0.9, 1.6, -0.5, 0.7, 1.1, -0.5, 1.0];
const DEMO_DAYS = [true, true, false, true, true, true, true, false, true, true, true, true, true, true];
const DEMO_LESSON: BentoLesson = {
  step: 4, of: 8, title: "Cut size after two losses",
  body: "A stop rule only works if you decide it before the session. Write the number on your plan, then keep it.",
  cta: "Continue lesson",
};

// Rounds to one decimal, never shows a negative zero, uses a plain hyphen for minus.
export function fmtR(n: number, signed = true): string {
  const v = Math.round(n * 10) / 10;
  if (v === 0) return "0R";
  return `${v > 0 && signed ? "+" : v < 0 ? "-" : ""}${Math.abs(v).toFixed(1)}R`;
}

function trailingRun(days: boolean[]) { let n = 0; for (let i = days.length - 1; i >= 0 && days[i]; i--) n++; return n; }

export default function BentoGrid({
  eyebrow = "Weekly snapshot", title = "Your week, at a glance",
  subtitle = "Demo numbers: results in R, a journaling streak and one lesson, side by side.",
  sessions = DEMO_SESSIONS, days = DEMO_DAYS, rules = { followed: 18, total: 20 }, lesson = DEMO_LESSON,
  onLessonOpen, className, style,
}: BentoGridProps) {
  const root = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);

  // Reveal once when the grid scrolls into view. Without JS or IntersectionObserver everything stays visible.
  useEffect(() => {
    const el = root.current;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!el || calm || typeof IntersectionObserver === "undefined") { setShown(true); return; }
    setReady(true);
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setShown(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Chart: cumulative R, scaled into a 0..100 box. y grows downward.
  let run = 0;
  const cum = sessions.map((s) => (run += s));
  const net = run;
  const lo = Math.min(0, ...cum), hi = Math.max(0, ...cum), span = hi - lo || 1;
  const X = (i: number) => (cum.length > 1 ? (i / (cum.length - 1)) * 100 : 50);
  const Y = (v: number) => 92 - ((v - lo) / span) * 84;
  const pts = cum.map((v, i) => `${X(i).toFixed(2)},${Y(v).toFixed(2)}`);
  const line = pts.length ? `M${pts.join(" L")}` : "";
  const area = pts.length ? `${line} L100,100 L0,100 Z` : "";
  const green = sessions.filter((s) => s > 0).length;
  const streak = trailingRun(days);
  const journaled = days.filter(Boolean).length;
  const pct = rules.total ? Math.round((rules.followed / rules.total) * 100) : 0;
  const lessonPct = lesson.of ? Math.round((lesson.step / lesson.of) * 100) : 0;
  const tone = net > 0 ? "up" : net < 0 ? "down" : "flat";

  return (
    <div ref={root} className={`qlbg-root${ready ? " is-ready" : ""}${shown ? " is-in" : ""}${className ? " " + className : ""}`} style={style}>
      <style>{CSS}</style>
      <header className="qlbg-head">
        <span className="qlbg-pill">{eyebrow}</span>
        <h2 className="qlbg-title">{title}</h2>
        <p className="qlbg-sub">{subtitle}</p>
      </header>

      <div className="qlbg-grid">
        <section className="qlbg-tile qlbg-chart" style={{ "--i": 0 } as CSSProperties} aria-label="Cumulative result in R">
          <div className="qlbg-label">Net result</div>
          <div className={`qlbg-big qlbg-${tone}`}>{fmtR(net)}</div>
          <div className="qlbg-note">{sessions.length} sessions, {green} green</div>
          <div className="qlbg-plot">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`Cumulative R over ${sessions.length} sessions, ending at ${fmtR(net)}`}>
              <line x1="0" x2="100" y1={Y(0)} y2={Y(0)} className="qlbg-zero" />
              <path d={area} className="qlbg-area" />
              <path d={line} className="qlbg-line" />
            </svg>
            {cum.length ? <span className={`qlbg-dot qlbg-${tone}`} style={{ left: `${X(cum.length - 1)}%`, top: `${Y(cum[cum.length - 1])}%` }} /> : null}
          </div>
        </section>

        <section className="qlbg-tile" style={{ "--i": 1 } as CSSProperties} aria-label="Journaling streak">
          <div className="qlbg-label">Journal streak</div>
          <div className="qlbg-big">{streak}<span className="qlbg-unit"> days</span></div>
          <div className="qlbg-note">{journaled} of the last {days.length} days</div>
          <div className="qlbg-days" aria-hidden="true">
            {days.map((d, i) => <span key={i} className={d ? "on" : ""} style={{ "--k": i } as CSSProperties} />)}
          </div>
        </section>

        <section className="qlbg-tile" style={{ "--i": 2 } as CSSProperties} aria-label="Rules followed">
          <div className="qlbg-label">Rules followed</div>
          <div className="qlbg-ringrow">
            <svg className="qlbg-ring" viewBox="0 0 48 48" aria-hidden="true" style={{ "--v": pct } as CSSProperties}>
              <circle cx="24" cy="24" r="19" pathLength="100" className="trk" />
              <circle cx="24" cy="24" r="19" pathLength="100" className="val" strokeDasharray={`${pct} 100`} />
            </svg>
            <div>
              <div className="qlbg-big">{pct}<span className="qlbg-unit">%</span></div>
              <div className="qlbg-note">{rules.followed} of {rules.total} trades</div>
            </div>
          </div>
        </section>

        <section className="qlbg-tile qlbg-lesson" style={{ "--i": 3 } as CSSProperties} aria-label="Lesson">
          <div className="qlbg-art" aria-hidden="true" />
          <div className="qlbg-lbody">
            <div className="qlbg-label">Lesson {lesson.step} of {lesson.of}</div>
            <h3 className="qlbg-ltitle">{lesson.title}</h3>
            <p className="qlbg-lp">{lesson.body}</p>
            <div className="qlbg-lfoot">
              <div className="qlbg-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={lessonPct} aria-label="Course progress"><i style={{ width: `${lessonPct}%` }} /></div>
              <button type="button" className="qlbg-btn" onClick={onLessonOpen}>{lesson.cta ?? "Open"}</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

const CSS = `
.qlbg-root { width: 100%; max-width: 1040px; margin: 0 auto; font-family: var(--ql-font, system-ui, sans-serif); color: var(--ql-text, #111110); -webkit-font-smoothing: antialiased; }
.qlbg-root *, .qlbg-root *::before, .qlbg-root *::after { box-sizing: border-box; }
.qlbg-head { text-align: center; margin-bottom: 36px; display: flex; flex-direction: column; align-items: center; gap: 14px; }
.qlbg-pill { display: inline-flex; align-items: center; height: 28px; padding: 0 14px; border-radius: var(--ql-r-pill, 999px); background: color-mix(in srgb, var(--ql-text, #111110) 7%, transparent); color: var(--ql-text-2, #4a4944); font: 500 var(--ql-t-12, 0.75rem)/1 var(--ql-font, system-ui, sans-serif); }
.qlbg-title { margin: 0; font: 500 var(--ql-t-40, 2.5rem)/1.05 var(--ql-font-display, var(--ql-font, system-ui)); letter-spacing: -0.02em; }
.qlbg-sub { margin: 0; max-width: 520px; color: var(--ql-text-2, #4a4944); font-size: var(--ql-t-16, 1rem); line-height: 1.5; }
.qlbg-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: minmax(210px, auto); gap: 16px; }
.qlbg-tile { position: relative; overflow: hidden; display: flex; flex-direction: column; padding: 24px; border-radius: var(--ql-r-4, 28px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,0.06)), var(--ql-lift, 0 8px 24px rgba(17,17,16,0.07)); }
.qlbg-chart { grid-column: span 2; grid-row: span 2; }
.qlbg-lesson { grid-column: span 2; flex-direction: row; gap: 20px; }
.qlbg-label { font: 600 var(--ql-t-11, 0.6875rem)/1 var(--ql-font, system-ui, sans-serif); letter-spacing: 0.08em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); }
.qlbg-big { margin-top: 12px; font: 500 var(--ql-t-40, 2.5rem)/1 var(--ql-font-display, var(--ql-font, system-ui)); letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.qlbg-chart .qlbg-big { font-size: var(--ql-t-56, 3.5rem); }
.qlbg-unit { font-size: var(--ql-t-16, 1rem); letter-spacing: 0; color: var(--ql-text-3, #6d6b64); font-weight: 400; }
.qlbg-note { margin-top: 8px; font-size: var(--ql-t-13, 0.8125rem); color: var(--ql-text-3, #6d6b64); }
.qlbg-up { color: var(--ql-up, #0b6e4d); } .qlbg-down { color: var(--ql-down, #b3261e); }
.qlbg-plot { position: relative; flex: 1; min-height: 150px; margin: 20px -8px -8px; }
.qlbg-plot svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.qlbg-zero { stroke: var(--ql-hairline-strong, rgba(17,17,16,0.2)); stroke-width: 1; stroke-dasharray: 3 4; vector-effect: non-scaling-stroke; }
.qlbg-line { fill: none; stroke: var(--ql-text, #111110); stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
.qlbg-area { fill: color-mix(in srgb, var(--ql-text, #111110) 6%, transparent); stroke: none; }
.qlbg-dot { position: absolute; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 5px color-mix(in srgb, currentColor 18%, transparent); }
.qlbg-days { margin-top: auto; padding-top: 16px; display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; }
.qlbg-days span { aspect-ratio: 1; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--ql-hairline-strong, rgba(17,17,16,0.2)); }
.qlbg-days span.on { background: var(--ql-text, #111110); box-shadow: none; }
.qlbg-ringrow { display: flex; align-items: center; gap: 16px; margin: auto 0; }
.qlbg-ringrow .qlbg-big { margin-top: 0; font-size: var(--ql-t-28, 1.75rem); }
.qlbg-ring { flex: none; width: 76px; height: 76px; transform: rotate(-90deg); }
.qlbg-ring circle { fill: none; stroke-width: 5; stroke-linecap: round; }
.qlbg-ring .trk { stroke: color-mix(in srgb, var(--ql-text, #111110) 10%, transparent); }
.qlbg-ring .val { stroke: var(--ql-text, #111110); }
.qlbg-art { flex: none; width: 34%; border-radius: var(--ql-r-3, 22px); background: radial-gradient(circle, color-mix(in srgb, var(--ql-bg, #f3f2ee) 40%, transparent) 1.5px, transparent 2px) 0 0 / 12px 12px, linear-gradient(150deg, color-mix(in srgb, var(--ql-text, #111110) 88%, transparent), color-mix(in srgb, var(--ql-text, #111110) 52%, transparent)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ql-bg, #f3f2ee) 14%, transparent); }
.qlbg-lbody { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.qlbg-ltitle { margin: 12px 0 0; font: 500 var(--ql-t-20, 1.25rem)/1.15 var(--ql-font-display, var(--ql-font, system-ui)); letter-spacing: -0.02em; }
.qlbg-lp { margin: 10px 0 0; font-size: var(--ql-t-13, 0.8125rem); line-height: 1.55; color: var(--ql-text-2, #4a4944); }
.qlbg-lfoot { margin-top: auto; padding-top: 16px; display: flex; align-items: center; gap: 14px; }
.qlbg-bar { flex: 1; height: 6px; border-radius: 6px; background: color-mix(in srgb, var(--ql-text, #111110) 10%, transparent); overflow: hidden; }
.qlbg-bar i { display: block; height: 100%; border-radius: 6px; background: var(--ql-text, #111110); }
.qlbg-btn { flex: none; min-height: 44px; padding: 0 20px; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font: 500 var(--ql-t-13, 0.8125rem)/1 var(--ql-font, system-ui, sans-serif); cursor: pointer; transition: transform var(--ql-m-press, 150ms) ease, opacity var(--ql-m-fast, 160ms) ease; }
@media (hover: hover) { .qlbg-btn:hover { opacity: 0.88; } }
.qlbg-btn:active { transform: scale(0.97); }
.qlbg-btn:focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 2px; }

/* Reveal: tiles rise in, the chart is wiped in from the left, the ring and bar fill. Only after mount. */
.qlbg-root.is-ready .qlbg-tile { opacity: 0; transform: translateY(28px); transition: opacity 700ms cubic-bezier(0.22, 1, 0.36, 1), transform 700ms cubic-bezier(0.22, 1, 0.36, 1); transition-delay: calc(var(--i, 0) * 110ms); }
.qlbg-root.is-ready.is-in .qlbg-tile { opacity: 1; transform: none; }
.qlbg-root.is-ready .qlbg-plot svg { clip-path: inset(-10px 100% -10px -10px); transition: clip-path 1300ms cubic-bezier(0.45, 0, 0.2, 1) 300ms; }
.qlbg-root.is-ready.is-in .qlbg-plot svg { clip-path: inset(-10px -10px -10px -10px); }
.qlbg-root.is-ready .qlbg-dot { opacity: 0; transform: scale(0.4); transition: opacity 300ms ease 1500ms, transform 400ms cubic-bezier(0.34, 1.56, 0.64, 1) 1500ms; }
.qlbg-root.is-ready.is-in .qlbg-dot { opacity: 1; transform: none; }
.qlbg-root.is-ready .qlbg-ring .val { stroke-dasharray: 0 100; transition: stroke-dasharray 1100ms cubic-bezier(0.45, 0, 0.2, 1) 500ms; }
.qlbg-root.is-ready.is-in .qlbg-ring .val { stroke-dasharray: var(--v, 0) 100; }
.qlbg-root.is-ready .qlbg-bar i { transform: scaleX(0); transform-origin: left; transition: transform 1000ms cubic-bezier(0.45, 0, 0.2, 1) 600ms; }
.qlbg-root.is-ready.is-in .qlbg-bar i { transform: none; }
.qlbg-root.is-ready .qlbg-days span { transform: scale(0); transition: transform 360ms cubic-bezier(0.34, 1.56, 0.64, 1); transition-delay: calc(300ms + var(--k, 0) * 40ms); }
.qlbg-root.is-ready.is-in .qlbg-days span { transform: none; }

@media (max-width: 860px) {
  .qlbg-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .qlbg-chart { grid-row: span 1; }
  .qlbg-chart, .qlbg-lesson { grid-column: span 2; }
  .qlbg-plot { min-height: 170px; }
  .qlbg-title { font-size: var(--ql-t-28, 1.75rem); }
}
@media (max-width: 520px) {
  .qlbg-grid { grid-template-columns: minmax(0, 1fr); }
  .qlbg-chart, .qlbg-lesson { grid-column: span 1; }
  .qlbg-lesson { flex-direction: column; }
  .qlbg-art { width: 100%; height: 72px; }
  .qlbg-tile { padding: 20px; }
}
@media (prefers-reduced-motion: reduce) {
  .qlbg-root *, .qlbg-root *::before, .qlbg-root *::after { transition: none !important; animation: none !important; }
}
`;

export function Demo() {
  const [opened, setOpened] = useState(false);
  return (
    <div style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", alignItems: "center", padding: "32px 24px" }}>
      <BentoGrid onLessonOpen={() => setOpened(true)} lesson={{ ...DEMO_LESSON, cta: opened ? "Opened" : DEMO_LESSON.cta }} />
    </div>
  );
}
