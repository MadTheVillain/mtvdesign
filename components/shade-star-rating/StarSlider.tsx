// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useRef, useState, type CSSProperties } from "react";

export type StarSliderProps = {
  value?: number; // controlled rating, 0 to 5
  defaultValue?: number;
  onChange?: (rating: number) => void; // 1 to 5, when someone picks
  shade?: [number, number]; // ink strength in percent for one star and for five stars
  height?: number; // px
  width?: number; // px, max width
  lowLabel?: string; // "" hides both labels
  highLabel?: string;
  ariaLabel?: string;
  descriptions?: string[]; // five spoken names, used for aria-valuetext
  className?: string;
  style?: CSSProperties;
};

const STAR = "m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z";
const NAMES = ["Off plan", "Mostly off plan", "Half and half", "Mostly on plan", "Fully on plan"];
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function StarSlider({
  value, defaultValue = 0, onChange, shade = [26, 100], height = 56, width = 400,
  lowLabel = "Off plan", highLabel = "Fully on plan", ariaLabel = "Plan rating", descriptions = NAMES,
  className, style,
}: StarSliderProps) {
  const [inner, setInner] = useState(defaultValue);
  const rating = value ?? inner;
  const bar = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLElement>(null);
  const stars = useRef<(HTMLSpanElement | null)[]>([]);
  const st = useRef({ v: rating, target: rating, drag: false, raf: 0 });
  const shadeRef = useRef(shade);
  shadeRef.current = shade;

  // ink strength for a value between 1 and 5
  const ink = (v: number) => {
    const [a, b] = shadeRef.current;
    return a + (b - a) * (clamp(v, 1, 5) - 1) / 4;
  };
  const mixed = (v: number) => `color-mix(in srgb, var(--ql-text, #111110) ${ink(v).toFixed(1)}%, var(--ql-surface-2, #eeede8))`;

  const paint = () => {
    const s = st.current, f = fill.current;
    if (!f) return;
    f.style.width = `${(s.v / 5) * 100}%`;
    f.style.background = `linear-gradient(90deg, ${mixed(Math.max(1, s.v - 1.6))} 0%, ${mixed(s.v)} 100%)`;
    const lit = s.drag ? Math.ceil(s.v - 0.15) : Math.round(s.v);
    stars.current.forEach((el, i) => el?.classList.toggle("qlss-on", i < lit));
  };
  // the fill eases toward its target by 22% each frame
  const tick = () => {
    const s = st.current;
    s.v += (s.target - s.v) * 0.22;
    if (Math.abs(s.target - s.v) < 0.002) s.v = s.target;
    paint();
    s.raf = s.v !== s.target ? requestAnimationFrame(tick) : 0;
  };
  const go = (t: number) => {
    const s = st.current;
    s.target = t;
    if (reducedMotion()) { s.v = t; paint(); return; }
    if (!s.raf) s.raf = requestAnimationFrame(tick);
  };
  const pick = (r: number) => {
    go(r);
    if (value === undefined) setInner(r);
    onChange?.(r);
  };
  const x2v = (x: number) => {
    const r = bar.current!.getBoundingClientRect();
    return clamp(((x - r.left) / r.width) * 5, 0.35, 5);
  };
  const release = () => {
    const s = st.current;
    if (!s.drag) return;
    s.drag = false;
    pick(clamp(Math.ceil(s.target - 0.15), 1, 5));
  };

  useEffect(() => { paint(); return () => cancelAnimationFrame(st.current.raf); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (value !== undefined && !st.current.drag) go(value); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { paint(); }, [shade[0], shade[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const onKey = (e: React.KeyboardEvent) => {
    const k = e.key, r = rating || 0;
    const next = k === "ArrowRight" || k === "ArrowUp" ? r + 1 : k === "ArrowLeft" || k === "ArrowDown" ? r - 1 : k === "Home" ? 1 : k === "End" ? 5 : null;
    if (next === null) return;
    e.preventDefault();
    pick(clamp(next, 1, 5));
  };

  return (
    <div className={`qlss-root${className ? " " + className : ""}`} style={{ ["--qlss-w" as string]: `${width}px`, ["--qlss-h" as string]: `${height}px`, ...style }}>
      <style>{CSS}</style>
      <div
        ref={bar}
        className="qlss-bar"
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={rating || 0}
        aria-valuetext={rating ? `${rating} of 5, ${descriptions[rating - 1] ?? ""}` : "Not rated"}
        onKeyDown={onKey}
        onPointerDown={(e) => { st.current.drag = true; bar.current!.setPointerCapture(e.pointerId); go(x2v(e.clientX)); }}
        onPointerMove={(e) => { if (st.current.drag) go(x2v(e.clientX)); }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <i ref={fill} className="qlss-fill" />
        <div className="qlss-stars">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} ref={(el) => { stars.current[i] = el; }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>
            </span>
          ))}
        </div>
      </div>
      {lowLabel !== "" && <div className="qlss-lab"><span>{lowLabel}</span><span>{highLabel}</span></div>}
    </div>
  );
}

export function Demo() {
  const [r, setR] = useState(4);
  const week = [3, 4, 2, 5, 4];
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const avg = (week.reduce((a, b) => a + b, 0) / week.length).toFixed(1);
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box", fontFamily: "var(--ql-font, Inter, system-ui, sans-serif)", color: "var(--ql-text, #111110)" }}>
      <style>{DEMO_CSS}</style>
      <section className="qlss-card">
        <div className="qlss-kicker">End of day review</div>
        <h2 className="qlss-q">How well did you follow your plan?</h2>
        <p className="qlss-sub">Judge the process, not the P&amp;L. A losing day can still be a 5.</p>
        <StarSlider value={r} onChange={setR} width={440} />
        <div className="qlss-read" aria-live="polite">
          <b>{r} of 5</b><span>{NAMES[r - 1]}</span>
        </div>
        <div className="qlss-week">
          <div className="qlss-week-head"><span>This week, demo data</span><span>avg {avg}</span></div>
          <div className="qlss-days">
            {week.map((n, i) => (
              <div key={days[i]} className="qlss-day">
                <i style={{ height: `${n * 12}px` }} />
                <small>{days[i]}</small>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

const DEMO_CSS = `
.qlss-card{width:min(520px,100%);padding:32px;border-radius:var(--ql-r-4,24px);background:var(--ql-surface-1,#faf9f6);box-shadow:var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28))}
.qlss-kicker{font-size:var(--ql-t-11,.6875rem);font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--ql-text-3,#6d6b64)}
.qlss-q{margin:10px 0 6px;font-family:var(--ql-font-display,var(--ql-font,Inter,sans-serif));font-size:var(--ql-t-28,1.75rem);font-weight:600;line-height:1.1;letter-spacing:-0.02em}
.qlss-sub{margin:0 0 26px;font-size:var(--ql-t-14,.875rem);line-height:1.5;color:var(--ql-text-2,#4a4944)}
.qlss-read{display:flex;align-items:baseline;gap:10px;margin:22px 0 0;font-size:var(--ql-t-14,.875rem)}
.qlss-read b{font-size:var(--ql-t-20,1.25rem);letter-spacing:-0.02em;font-variant-numeric:tabular-nums}
.qlss-read span{color:var(--ql-text-2,#4a4944)}
.qlss-week{margin-top:26px;padding-top:18px;border-top:1px solid var(--ql-hairline,rgba(17,17,16,.1))}
.qlss-week-head{display:flex;justify-content:space-between;font-size:var(--ql-t-12,.75rem);color:var(--ql-text-3,#6d6b64)}
.qlss-days{display:flex;gap:10px;align-items:flex-end;height:84px;margin-top:12px}
.qlss-day{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:6px;height:100%}
.qlss-day i{display:block;width:100%;border-radius:8px;background:color-mix(in srgb,var(--ql-text,#111110) 22%,transparent)}
.qlss-day small{font-size:var(--ql-t-11,.6875rem);color:var(--ql-text-3,#6d6b64)}
@media(max-width:480px){.qlss-card{padding:22px}.qlss-q{font-size:var(--ql-t-20,1.25rem)}}
`;

const CSS = `
.qlss-root{box-sizing:border-box;width:min(var(--qlss-w,400px),100%);font-family:var(--ql-font,Inter,system-ui,sans-serif);color:var(--ql-text,#111110);-webkit-font-smoothing:antialiased}
.qlss-root *{box-sizing:border-box}
.qlss-bar{position:relative;height:var(--qlss-h,56px);min-height:44px;overflow:hidden;border-radius:var(--ql-r-3,16px);background:var(--ql-surface-2,#eeede8);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09));cursor:pointer;touch-action:none;user-select:none;outline:none}
.qlss-bar:focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:2px}
.qlss-fill{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:var(--ql-r-3,16px)}
.qlss-stars{position:absolute;inset:0;display:flex;justify-content:space-around;align-items:center;pointer-events:none}
.qlss-stars span{display:grid;transition:transform var(--ql-m-move,320ms) cubic-bezier(.3,1.8,.5,1)}
.qlss-stars svg{display:block;width:22px;height:22px;fill:var(--ql-hairline-strong,rgba(17,17,16,.22));transition:fill var(--ql-m-fast,160ms)}
.qlss-stars span.qlss-on{transform:scale(1.15)}
.qlss-stars span.qlss-on svg{fill:var(--ql-surface-1,#faf9f6)}
.qlss-lab{display:flex;justify-content:space-between;margin:8px 2px 0;font-size:var(--ql-t-12,.75rem);color:var(--ql-text-3,#6d6b64)}
@media (prefers-reduced-motion:reduce){.qlss-stars span,.qlss-stars svg{transition:none}}
`;
