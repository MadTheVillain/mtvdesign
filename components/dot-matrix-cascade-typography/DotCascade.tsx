// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useRef, useState, type CSSProperties } from "react";

export type DotTone = "ink" | "up" | "down";

export type DotCascadeProps = {
  text?: string;
  tone?: DotTone; // ink, up (green) or down (red), read from the theme tokens
  scale?: number; // 0.2 to 2
  maxLength?: number;
  fps?: number; // the wave steps at this rate
  showDashboard?: boolean;
  labels?: { text: string; tone: string; scale: string; ink: string; up: string; down: string };
  startDelay?: number; // ms the word holds still before the first cascade
  height?: string; // any CSS height
  onTextChange?: (t: string) => void;
  onToneChange?: (tone: DotTone) => void;
  onScaleChange?: (s: number) => void;
  onHoverChange?: (hovering: boolean) => void;
  className?: string;
  style?: CSSProperties;
};

// geometry of the 600 x 337 reference canvas the word is scanned on
const REF_W = 600, REF_H = 337, AXIS = 281.5, ROW_START = 76.5, ROW_PITCH = 20.5, NUM_ROWS = 10, STROKE = 18;
const DOWN_AT = 4.85, DOWN_RATE = 0.58, UP_AT = 4.56, UP_RATE = 0.42, PINCH_DOWN = [4.98, 0.68], PINCH_UP = [4.73, 0.4];
// 25 frames of easing: 0 = dash at full length, 1 = pulled into a dot on the axis
const WAVE = [0.001, 0.003, 0.009, 0.028, 0.07, 0.148, 0.334, 0.674, 0.872, 0.95, 0.985, 0.998, 0.998, 0.985, 0.95, 0.873, 0.676, 0.33, 0.129, 0.052, 0.016, 0.003, 0.001, 0.0, 0.001];
const TONE_VAR: Record<DotTone, string> = { ink: "var(--ql-text, #111110)", up: "var(--ql-up, #0b6e4d)", down: "var(--ql-down, #b3261e)" };

type Seg = { row: number; rowY: number; x0: number; x1: number; delay: number };

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function delayFor(row: number, zone: number) {
  if (zone === 0) return DOWN_AT + row * DOWN_RATE; // first letter
  if (zone === 2) return UP_AT + row * UP_RATE; // last letter
  return row % 2 === 0 ? PINCH_DOWN[0] + row * PINCH_DOWN[1] : PINCH_UP[0] + row * PINCH_UP[1];
}

// draw the word on an offscreen canvas and scan 10 rows into runs of dash segments
function wordSegments(text: string, family: string): Seg[] {
  const c = document.createElement("canvas");
  c.width = REF_W; c.height = REF_H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, REF_W, REF_H);
  ctx.font = `800 170px ${family || "sans-serif"}`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff";
  ctx.fillText(text, REF_W / 2, REF_H / 2 + 15);
  const bounds: { a: number; b: number }[] = [];
  let cur = (REF_W - ctx.measureText(text).width) / 2;
  for (const ch of text) { const w = ctx.measureText(ch).width; bounds.push({ a: cur, b: cur + w }); cur += w; }
  const segs: Seg[] = [];
  for (let r = 0; r < NUM_ROWS; r++) {
    const data = ctx.getImageData(0, Math.round(ROW_START + r * ROW_PITCH), REF_W, 1).data;
    let x0 = -1;
    for (let x = 0; x <= REF_W; x++) {
      const on = x < REF_W && data[x * 4] > 128;
      if (on && x0 < 0) x0 = x;
      else if (!on && x0 >= 0) {
        const mid = (x0 + x - 1) / 2;
        const idx = Math.max(0, bounds.findIndex((b) => mid >= b.a && mid <= b.b));
        const zone = idx === 0 ? 0 : idx === text.length - 1 && text.length > 1 ? 2 : 1;
        segs.push({ row: r, rowY: ROW_START + r * ROW_PITCH, x0, x1: x - 1, delay: delayFor(r, zone) });
        x0 = -1;
      }
    }
  }
  return segs;
}

export default function DotCascade({
  text: textProp = "PLAN", tone: toneProp = "ink", scale: scaleProp = 1.3, maxLength = 8, fps = 10, showDashboard = true,
  labels = { text: "Word", tone: "Tone", scale: "Scale", ink: "Ink", up: "Up", down: "Down" },
  startDelay = 0, height = "28rem", onTextChange, onToneChange, onScaleChange, onHoverChange, className, style,
}: DotCascadeProps) {
  const [text, setText] = useState(textProp);
  const [tone, setTone] = useState<DotTone>(toneProp);
  const [scale, setScale] = useState(scaleProp);
  useEffect(() => setText(textProp), [textProp]);
  useEffect(() => setTone(toneProp), [toneProp]);
  useEffect(() => setScale(scaleProp), [scaleProp]);
  const cv = useRef<HTMLCanvasElement>(null);
  const st = useRef({ segs: [] as Seg[], scale, redraw: () => {} });
  const cbs = useRef({ onHoverChange });
  cbs.current = { onHoverChange };

  useEffect(() => {
    const canvas = cv.current;
    if (!canvas) return;
    st.current.segs = wordSegments((text || " ").toUpperCase(), getComputedStyle(canvas).fontFamily);
    st.current.redraw();
  }, [text]);
  useEffect(() => { st.current.scale = scale; st.current.redraw(); }, [scale]);

  // the engine: a dt clock, a hover ease and a frame lock at `fps`
  useEffect(() => {
    const canvas = cv.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let W = 0, H = 0, dpr = 1, raf = 0, last = performance.now(), acc = 0, frame = 0, shimmer = 0, hoverT = 0, hover = 0, active = true;
    const t0 = performance.now();
    const still = reducedMotion();

    const render = () => {
      const S = st.current;
      ctx.clearRect(0, 0, W, H);
      const sc = Math.min(S.scale * dpr, (W * 0.92) / REF_W);
      const ox = (W - REF_W * sc) / 2, oy = (H - REF_H * sc) / 2;
      ctx.lineCap = "round"; ctx.lineWidth = STROKE * sc;
      const color = getComputedStyle(canvas).color; // follows the tone and the theme
      ctx.strokeStyle = color; ctx.fillStyle = color;
      for (const seg of S.segs) {
        let t = Math.floor(frame - seg.delay * 3) % 80;
        if (t < 0) t += 80;
        const m = 1 - (still ? 0 : t < WAVE.length ? WAVE[t] : 0);
        const x0 = AXIS + (seg.x0 - AXIS) * m, x1 = AXIS + (seg.x1 - AXIS) * m;
        const y = oy + seg.rowY * sc;
        // two overlapping cosine bands make the shimmer
        const band = 0.5 + 0.25 * Math.cos(shimmer * 2 + x0 * 0.02) + 0.25 * Math.cos(shimmer * 3 + seg.row * 0.3);
        ctx.globalAlpha = Math.min(1, 0.55 + 0.15 * hover + 0.45 * band);
        ctx.beginPath();
        if ((x1 - x0) * sc < 0.5) { ctx.arc(ox + ((x0 + x1) / 2) * sc, y, (STROKE / 2) * sc, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.moveTo(ox + x0 * sc, y); ctx.lineTo(ox + x1 * sc, y); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    };
    st.current.redraw = render;

    const resize = () => {
      dpr = window.devicePixelRatio || 1;
      const r = canvas.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
      canvas.width = W; canvas.height = H;
      render();
    };
    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      if (!active || time - t0 < startDelay) { last = time; if (time - t0 < startDelay) render(); return; }
      const dt = Math.min(0.5, (time - last) / 1000);
      last = time;
      hover += (hoverT - hover) * Math.min(1, dt * 6); // eases toward hover
      shimmer += dt * (1 + 0.6 * hover);
      acc += dt;
      const ft = 1 / fps;
      if (acc >= ft) { const n = Math.floor(acc / ft); acc -= n * ft; frame += n; render(); }
    };
    const enter = () => { hoverT = 1; cbs.current.onHoverChange?.(true); };
    const leave = () => { hoverT = 0; cbs.current.onHoverChange?.(false); };
    canvas.addEventListener("pointerenter", enter); canvas.addEventListener("pointerleave", leave);
    const ro = new ResizeObserver(resize); ro.observe(canvas);
    const io = new IntersectionObserver((e) => { active = e[0].isIntersecting && !document.hidden; }, { threshold: 0.2 });
    io.observe(canvas);
    const vis = () => { active = !document.hidden; };
    document.addEventListener("visibilitychange", vis);
    resize();
    if (!still) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", vis);
      canvas.removeEventListener("pointerenter", enter); canvas.removeEventListener("pointerleave", leave);
      st.current.redraw = () => {};
    };
  }, [fps, startDelay]);

  const tones: DotTone[] = ["ink", "up", "down"];
  return (
    <div className={`qldc-root${className ? " " + className : ""}`} style={{ height, ...style }}>
      <style>{CSS}</style>
      <canvas ref={cv} className="qldc-cv" role="img" aria-label={`${text}, drawn as animated dashes`} style={{ color: TONE_VAR[tone] }} />
      {showDashboard ? (
        <div className="qldc-dash">
          <label className="qldc-row">
            <span>{labels.text}</span>
            <input type="text" value={text} maxLength={maxLength} spellCheck={false}
              onChange={(e) => { setText(e.target.value); onTextChange?.(e.target.value); }} />
          </label>
          <div className="qldc-row" role="radiogroup" aria-label={labels.tone}>
            <span>{labels.tone}</span>
            <div className="qldc-seg">
              {tones.map((t) => (
                <label key={t} className={tone === t ? "qldc-on" : ""}>
                  <input type="radio" name="qldc-tone" checked={tone === t} onChange={() => { setTone(t); onToneChange?.(t); }} />
                  {labels[t]}
                </label>
              ))}
            </div>
          </div>
          <label className="qldc-row">
            <span>{labels.scale}</span>
            <input type="range" min={0.2} max={2} step={0.05} value={scale} aria-valuetext={`${Math.round(scale * 100)} percent`}
              onChange={(e) => { const v = parseFloat(e.target.value); setScale(v); onScaleChange?.(v); }} />
          </label>
        </div>
      ) : null}
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box" }}>
      <div style={{ width: "min(1000px, 100%)", borderRadius: "var(--ql-r-4, 24px)", overflow: "hidden", background: "var(--ql-surface-1, #faf9f6)", boxShadow: "var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28))" }}>
        <DotCascade height="min(600px, calc(100vh - 48px))" startDelay={400} />
      </div>
    </div>
  );
}

const CSS = `
.qldc-root{position:relative;width:100%;overflow:hidden;font-family:var(--ql-font,Inter,system-ui,sans-serif);color:var(--ql-text,#111110)}
.qldc-root *{box-sizing:border-box}
.qldc-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.qldc-dash{position:absolute;top:20px;left:20px;z-index:2;display:flex;flex-direction:column;gap:12px;min-width:240px;padding:16px;border-radius:var(--ql-r-3,16px);background:var(--ql-surface-1,#faf9f6);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09)),0 12px 30px -14px color-mix(in srgb,var(--ql-text,#111110) 35%,transparent)}
.qldc-row{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:32px;font-size:var(--ql-t-13,.8125rem);font-weight:500;color:var(--ql-text-2,#4a4944)}
.qldc-row input[type=text]{width:128px;min-height:36px;padding:0 12px;border:0;border-radius:var(--ql-r-pill,999px);background:var(--ql-surface-2,#eeede8);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09));font:600 var(--ql-t-13,.8125rem) var(--ql-font,Inter,system-ui,sans-serif);color:var(--ql-text,#111110);text-transform:uppercase;letter-spacing:.04em}
.qldc-row input[type=range]{width:128px;accent-color:var(--ql-text,#111110);cursor:pointer}
.qldc-seg{display:flex;padding:3px;border-radius:var(--ql-r-pill,999px);background:var(--ql-surface-2,#eeede8);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09))}
.qldc-seg label{position:relative;display:grid;place-items:center;min-width:40px;min-height:30px;padding:0 10px;border-radius:var(--ql-r-pill,999px);font-size:var(--ql-t-12,.75rem);font-weight:500;color:var(--ql-text-2,#4a4944);cursor:pointer;transition:background var(--ql-m-fast,160ms) ease,color var(--ql-m-fast,160ms) ease}
.qldc-seg label.qldc-on{background:var(--ql-accent,#111110);color:var(--ql-on-accent,#faf9f6)}
.qldc-seg input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
.qldc-seg label:has(input:focus-visible),.qldc-row input:focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:2px}
@media (max-width:640px){
  .qldc-dash{top:12px;left:12px;right:12px;min-width:0;padding:12px;gap:8px}
  .qldc-row input[type=text],.qldc-row input[type=range]{width:min(50%,160px)}
  .qldc-seg label{min-height:44px;min-width:44px}
  .qldc-row input[type=range]{min-height:44px}
}
@media (prefers-reduced-motion:reduce){.qldc-seg label{transition:none}}
`;
