import { useEffect, useRef, useState, type ReactNode } from "react";

export type PlanFieldProps = {
  /** Drift speed, 1 is about 9 px a second. */
  speed?: number;
  /** Space between dots in px. */
  gap?: number;
  /** Runs the line at double speed, easing back when false. */
  fast?: boolean;
  className?: string;
  /** Content that sits above the field. */
  children?: ReactNode;
};

const css = `
.plan-field-root { position: relative; overflow: hidden; isolation: isolate; background: var(--ql-bg, #f3f2ee); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); min-height: 100%; width: 100%; box-sizing: border-box; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); }
.plan-field-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; z-index: 0; pointer-events: none; color: inherit; }
.plan-field-body { position: relative; z-index: 1; }
@media (prefers-reduced-motion: reduce) { .plan-field-canvas { animation: none; } }
`;

const LEVELS = 12, STEP = 0.06;
// A made-up price line: three slow waves, as a share of the height.
const wave = (x: number) => 0.52 + 0.17 * Math.sin(x * 0.0042) + 0.09 * Math.sin(x * 0.0113 + 1.7) + 0.045 * Math.sin(x * 0.029 + 0.6);

export default function PlanField({ speed = 1, gap = 13, fast = false, className, children }: PlanFieldProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const quick = useRef(fast);
  const rate = useRef(speed);
  useEffect(() => { quick.current = fast; }, [fast]);
  useEffect(() => { rate.current = speed; }, [speed]);

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    const par = rootRef.current;
    if (!c || !ctx || !par) return;
    const GAP = Math.max(6, gap);
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    // Sized from the width in size(): one slot per dot that can sit near the line, so no column is ever dropped.
    let dots = new Float32Array(4), cap = 1;
    let raf = 0, last = 0, t = 40, k = 1, w = 0, h = 0, seen = true;

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const shift = t * 9;
      // The ink is the color the parent hands down. Without one, fall back to --ql-text.
      const cs = getComputedStyle(c);
      const ink = cs.color || cs.getPropertyValue("--ql-text").trim() || "#111110";
      // The faint grid of dots.
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.07;
      ctx.beginPath();
      for (let x = GAP / 2; x < w; x += GAP) for (let y = GAP / 2; y < h; y += GAP) { ctx.moveTo(x + 0.8, y); ctx.arc(x, y, 0.8, 0, 6.3); }
      ctx.fill();
      // The dots near the line, sorted into a few strengths so each strength is one path and one fill.
      let n = 0;
      for (let x = GAP / 2; x < w; x += GAP) {
        const ly = wave(x + shift) * h;
        const from = Math.max(0, Math.floor((ly - 36 - GAP / 2) / GAP)), to = Math.min(Math.floor((h - GAP / 2) / GAP), Math.ceil((ly + 60 - GAP / 2) / GAP));
        for (let j = from; j <= to; j++) {
          const y = GAP / 2 + j * GAP, d = y - ly, near = Math.exp(-(d * d) / 260);
          const a = near * 0.62 + (d > 0 ? Math.max(0, 1 - d / 60) * 0.1 : 0);
          if (a < 0.012 || n >= cap) continue;
          dots[n * 4] = x; dots[n * 4 + 1] = y; dots[n * 4 + 2] = (1.1 + near * 1.7) / 1.6; dots[n * 4 + 3] = Math.min(LEVELS - 1, Math.floor(a / STEP));
          n++;
        }
      }
      for (let lv = 0; lv < LEVELS; lv++) {
        ctx.globalAlpha = (lv + 0.5) * STEP;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          if (dots[i * 4 + 3] !== lv) continue;
          ctx.moveTo(dots[i * 4] + dots[i * 4 + 2], dots[i * 4 + 1]);
          ctx.arc(dots[i * 4], dots[i * 4 + 1], dots[i * 4 + 2], 0, 6.3);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    const size = () => {
      const r = par.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
      w = r.width; h = r.height;
      const need = (Math.ceil(w / GAP) + 1) * (Math.ceil(96 / GAP) + 3);
      if (need > cap) { cap = need; dots = new Float32Array(cap * 4); }
      c.width = Math.max(1, w * d); c.height = Math.max(1, h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      draw();
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!last) last = now;
      const dt = now - last;
      if (dt < 33) return;
      last = now;
      k += ((quick.current ? 2 : 1) - k) * Math.min(1, dt / 1000);
      t += Math.min(0.1, dt / 1000) * k * rate.current;
      draw();
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
    const go = () => { if (!raf && !still.matches && !document.hidden && seen) raf = requestAnimationFrame(loop); };
    const settle = () => { if (still.matches || document.hidden || !seen) stop(); else go(); };

    const sized = new ResizeObserver(size);
    const shown = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; settle(); });
    // Theme is data-theme on any parent: redraw so the ink follows.
    const themed = new MutationObserver(() => { draw(); });
    for (let el: HTMLElement | null = par; el; el = el.parentElement) themed.observe(el, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });
    sized.observe(par);
    shown.observe(c);
    document.addEventListener("visibilitychange", settle);
    still.addEventListener("change", settle);
    size();
    go();
    return () => {
      stop();
      sized.disconnect(); shown.disconnect(); themed.disconnect();
      document.removeEventListener("visibilitychange", settle);
      still.removeEventListener("change", settle);
    };
  }, [gap]);

  return (
    <div ref={rootRef} className={`plan-field-root${className ? " " + className : ""}`}>
      <style>{css}</style>
      <canvas ref={ref} className="plan-field-canvas" aria-hidden="true" />
      {children && <div className="plan-field-body">{children}</div>}
    </div>
  );
}

const demoCss = `
.plan-field-demo { width: min(100%, 900px); height: min(560px, 80vh); min-height: 360px; display: grid; place-items: center; padding: 20px; box-sizing: border-box; }
.plan-field-demo .plan-field-root { height: 100%; display: grid; place-items: center; padding: 20px; }
.plan-field-card { width: min(100%, 420px); box-sizing: border-box; padding: 28px 28px 30px; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)), var(--ql-lift, 0 24px 50px -16px rgba(17,17,16,.28)); position: relative; }
.plan-field-card::before { content: ""; position: absolute; inset: 0; border-radius: inherit; background: var(--ql-sheen, none); pointer-events: none; }
.plan-field-eyebrow { margin: 0 0 10px; font-size: var(--ql-t-13, .8125rem); font-weight: 600; color: var(--ql-text-2, #4a4944); }
.plan-field-h { margin: 0; font: 620 clamp(1.4rem, 6vw, 1.9rem) / 1.15 var(--ql-font-display, ui-sans-serif, system-ui, sans-serif); letter-spacing: -0.03em; color: var(--ql-text, #111110); }
.plan-field-p { margin: 10px 0 0; font-size: var(--ql-t-14, .875rem); line-height: 1.55; color: var(--ql-text-2, #4a4944); }
.plan-field-fast { margin-top: 18px; min-height: 44px; padding: 0 18px; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font: 550 var(--ql-t-14, .875rem) var(--ql-font, sans-serif); cursor: pointer; transition: scale var(--ql-m-press, 150ms) var(--ql-ease-out, ease-out); }
.plan-field-fast:active { scale: 0.97; }
.plan-field-fast:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .plan-field-fast { transition: none; } .plan-field-fast:active { scale: 1; } }
`;



export function Demo() {
  const [fast, setFast] = useState(false);
  return (
    <div className="plan-field-demo">
      <style>{demoCss}</style>
      <PlanField fast={fast}>
        <div className="plan-field-card">
          <p className="plan-field-eyebrow">Plan for the week</p>
          <h3 className="plan-field-h">Three rules, one calm routine</h3>
          <p className="plan-field-p">The line drifts slowly behind the card and never over the text.</p>
          <button type="button" className="plan-field-fast" aria-pressed={fast} onClick={() => setFast((f) => !f)}>{fast ? "Slow the line" : "Speed up the line"}</button>
        </div>
      </PlanField>
    </div>
  );
}
