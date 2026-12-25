import { useEffect, useId, useMemo, useRef, useState } from "react";

export type EquityPoint = { label: string; value: number };
export type EquityLineProps = {
  points: EquityPoint[];
  unit?: "R" | "$";
  height?: number;
  /** Fires when the focused or hovered point changes. null when it leaves. */
  onPointChange?: (point: EquityPoint | null, index: number) => void;
  /** Shows "Could not load" instead of the empty text. */
  error?: boolean;
  ariaLabel?: string;
};

const css = `
.equity-line-root { position: relative; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); width: 100%; min-width: 0; touch-action: pan-y; }
.equity-line-plot { position: relative; border-radius: var(--ql-r-2, 12px); outline: none; cursor: crosshair; -webkit-tap-highlight-color: transparent; }
.equity-line-plot:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
.equity-line-svg { display: block; width: 100%; overflow: visible; }
.equity-line-line { fill: none; stroke: var(--ql-text, #111110); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.equity-line-draw { stroke-dasharray: 1; stroke-dashoffset: 0; animation: equity-line-draw var(--ql-m-draw, 900ms) var(--ql-ease-out, cubic-bezier(.23,1,.32,1)) both; }
.equity-line-wash { animation: equity-line-fade var(--ql-m-draw, 900ms) var(--ql-ease-out, cubic-bezier(.23,1,.32,1)) both; }
.equity-line-base { stroke: var(--ql-hairline-strong, rgba(17,17,16,.22)); stroke-width: 1; stroke-dasharray: 3 4; }
.equity-line-cross { stroke: var(--ql-hairline-strong, rgba(17,17,16,.22)); stroke-width: 1; }
.equity-line-dot { fill: var(--ql-surface-1, #faf9f6); stroke: var(--ql-text, #111110); stroke-width: 2; }
.equity-line-end { stroke: none; }
.equity-line-end[data-sign="up"] { fill: var(--ql-up, #0b6e4d); }
.equity-line-end[data-sign="down"] { fill: var(--ql-down, #b3261e); }
.equity-line-end[data-sign="flat"] { fill: var(--ql-text, #111110); }
.equity-line-tick { font-size: var(--ql-t-11, .6875rem); fill: var(--ql-text-2, #6d6b64); font-variant-numeric: tabular-nums; }
.equity-line-endtext { font: 600 var(--ql-t-11, .6875rem) var(--ql-font, sans-serif); fill: var(--ql-text, #111110); font-variant-numeric: tabular-nums; paint-order: stroke; stroke: var(--ql-surface-1, #faf9f6); stroke-width: 3px; stroke-linejoin: round; }
.equity-line-tip { position: absolute; top: 0; left: 0; pointer-events: none; padding: 8px 12px; border-radius: var(--ql-r-2, 12px); background: var(--ql-surface-1, #faf9f6); background-image: var(--ql-sheen, none); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); white-space: nowrap; z-index: 2; }
.equity-line-tip small { display: block; font-size: var(--ql-t-11, .6875rem); color: var(--ql-text-3, #6d6b64); }
.equity-line-tip strong { font: 600 var(--ql-t-14, .875rem) var(--ql-font-display, sans-serif); letter-spacing: -0.015em; font-variant-numeric: tabular-nums; }
.equity-line-tip strong[data-sign="up"] { color: var(--ql-up, #0b6e4d); }
.equity-line-tip strong[data-sign="down"] { color: var(--ql-down, #b3261e); }
.equity-line-msg { display: grid; place-items: center; border-radius: var(--ql-r-2, 12px); background: var(--ql-surface-2, #eeede8); color: var(--ql-text-3, #6d6b64); font-size: var(--ql-t-14, .875rem); text-align: center; padding: 16px; box-sizing: border-box; }
.equity-line-msg[data-error="true"] { color: var(--ql-text-2, #4a4944); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); }
.equity-line-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@keyframes equity-line-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes equity-line-fade { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .equity-line-draw, .equity-line-wash { animation: none; } }
`;

/** Sign follows the displayed value: a value that rounds to zero is neutral. */
const sgn = (n: number, unit: "R" | "$" = "R") => (Number(Math.abs(n).toFixed(unit === "R" ? 1 : 0)) === 0 ? "flat" : n > 0 ? "up" : "down");

export function formatEquity(n: number, unit: "R" | "$" = "R", signed = true): string {
  const safe = Number.isFinite(n) ? n : 0;
  const dec = unit === "R" ? 1 : 0;
  const body = Math.abs(safe).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const zero = Number(body.replace(/,/g, "")) === 0;
  const sign = zero ? "" : safe < 0 ? "-" : signed ? "+" : "";
  return unit === "$" ? `${sign}$${body}` : `${sign}${body}R`;
}

export default function EquityLine({ points, unit = "R", height = 220, onPointChange, error = false, ariaLabel = "Equity curve" }: EquityLineProps) {
  const id = useId().replace(/:/g, "");
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const [kb, setKb] = useState(0);
  const last = useRef<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((e) => { const cw = e[0]?.contentRect.width; if (cw && cw > 0) setW(Math.round(cw)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [error, points.length]);

  const clean = useMemo(() => points.filter((p) => Number.isFinite(p.value)), [points]);
  const n = clean.length;
  const H = Math.max(120, height);
  const padT = 28, padB = 22, padX = 8;

  const geo = useMemo(() => {
    if (n === 0) return null;
    const first = clean[0].value;
    const vals = clean.map((p) => p.value);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const base = lo <= 0 && hi >= 0 ? 0 : first;
    lo = Math.min(lo, base); hi = Math.max(hi, base);
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    const span = hi - lo;
    const y = (v: number) => padT + (1 - (v - lo) / span) * (H - padT - padB);
    const x = (i: number) => (n === 1 ? w / 2 : padX + (i / (n - 1)) * (w - padX * 2));
    const xy = clean.map((p, i) => [x(i), y(p.value)] as const);
    const d = xy.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
    const bottom = H - padB;
    const area = n > 1 ? `${d}L${xy[n - 1][0].toFixed(1)} ${bottom}L${xy[0][0].toFixed(1)} ${bottom}Z` : "";
    return { xy, d, area, base, yBase: y(base), bottom };
  }, [clean, n, w, H]);

  if (n === 0 || !geo) {
    return (
      <div className="equity-line-root" ref={wrap}>
        <style>{css}</style>
        <div className="equity-line-msg" data-error={error} style={{ height: H }} role={error ? "alert" : "status"}>
          {error ? "Could not load" : "No data yet"}
        </div>
      </div>
    );
  }

  const active = hover ?? (focused ? Math.min(kb, n - 1) : null);
  const emit = (i: number | null) => {
    if (last.current === i) return;
    last.current = i;
    onPointChange?.(i === null ? null : clean[i], i === null ? -1 : i);
  };
  const idxAt = (clientX: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const px = ((clientX - r.left) / Math.max(1, r.width)) * w;
    if (n === 1) return 0;
    return Math.max(0, Math.min(n - 1, Math.round(((px - padX) / (w - padX * 2)) * (n - 1))));
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => { const i = idxAt(e.clientX, e.currentTarget); setHover(i); setKb(i); emit(i); };
  const onLeave = () => { setHover(null); emit(focused ? kb : null); };
  const onKey = (e: React.KeyboardEvent) => {
    let i = Math.min(kb, n - 1);
    if (e.key === "ArrowRight" || e.key === "ArrowUp") i += 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") i -= 1;
    else if (e.key === "Home") i = 0;
    else if (e.key === "End") i = n - 1;
    else return;
    e.preventDefault();
    i = Math.max(0, Math.min(n - 1, i));
    setHover(null); setKb(i); emit(i);
  };

  const endSign = sgn(clean[n - 1].value, unit);
  const [ex, ey] = geo.xy[n - 1];
  const cur = active !== null ? clean[active] : null;
  const [ax, ay] = active !== null ? geo.xy[active] : [0, 0];
  const tipW = 120;
  const tipLeft = Math.max(0, Math.min(w - tipW, ax - tipW / 2));
  const tipFlip = ay < 56;
  const gid = `equity-line-g-${id}`;
  const text = cur ? `${cur.label}: ${formatEquity(cur.value, unit)}` : `${clean[n - 1].label}: ${formatEquity(clean[n - 1].value, unit)}`;

  return (
    <div className="equity-line-root" ref={wrap}>
      <style>{css}</style>
      <div
        className="equity-line-plot"
        tabIndex={0}
        role="slider"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={n - 1}
        aria-valuenow={Math.min(kb, n - 1)}
        aria-valuetext={text}
        aria-orientation="horizontal"
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={onLeave}
        onFocus={() => { setFocused(true); emit(Math.min(kb, n - 1)); }}
        onBlur={() => { setFocused(false); setKb(0); emit(null); }}
        onKeyDown={onKey}
      >
        <svg className="equity-line-svg" width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--ql-text, #111110)" stopOpacity="0.1" />
              <stop offset="1" stopColor="var(--ql-text, #111110)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {geo.area && <path className="equity-line-wash" d={geo.area} fill={`url(#${gid})`} />}
          <line className="equity-line-base" x1={padX} x2={w - padX} y1={geo.yBase} y2={geo.yBase} />
          <text className="equity-line-tick" x={w - padX} y={geo.yBase - 5} textAnchor="end">{geo.base === 0 ? "0" : "Start"}</text>
          {n > 1 && <path className="equity-line-line equity-line-draw" d={geo.d} pathLength={1} />}
          <text className="equity-line-tick" x={padX} y={H - 4}>{clean[0].label}</text>
          {n > 1 && <text className="equity-line-tick" x={w - padX} y={H - 4} textAnchor="end">{clean[n - 1].label}</text>}
          <circle className="equity-line-end" data-sign={endSign} cx={ex} cy={ey} r={4} />
          {active === null && (
            <text className="equity-line-endtext" x={n === 1 ? ex : ex - 9} y={ey - 11} textAnchor={n === 1 ? "middle" : "end"}>{formatEquity(clean[n - 1].value, unit)}</text>
          )}
          {active !== null && (
            <g>
              <line className="equity-line-cross" x1={ax} x2={ax} y1={padT} y2={geo.bottom} />
              <circle className="equity-line-dot" cx={ax} cy={ay} r={5} />
            </g>
          )}
        </svg>
        {cur && (
          <div className="equity-line-tip" style={{ width: tipW, transform: `translate(${tipLeft}px, ${tipFlip ? ay + 12 : ay - 62}px)` }}>
            <small>{cur.label}</small>
            <strong data-sign={sgn(cur.value, unit)}>{formatEquity(cur.value, unit)}</strong>
          </div>
        )}
      </div>
    </div>
  );
}

const demo: EquityPoint[] = [0, 1.2, 0.6, 2.4, 1.9, 3.8, 3.1, 2.2, 4.6, 5.9, 5.1, 7.4, 6.8, 8.9, 8.1, 10.2, 9.4, 11.6, 12.4].map((v, i) => ({
  label: `Day ${i + 1}`,
  value: v,
}));

export function Demo() {
  return (
    <div style={{ width: "100%", maxWidth: 760, boxSizing: "border-box", padding: 20, borderRadius: "var(--ql-r-4, 24px)", background: "var(--ql-surface-1, #faf9f6)", boxShadow: "var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09))", backgroundImage: "var(--ql-sheen, none)", fontFamily: "var(--ql-font, sans-serif)", color: "var(--ql-text, #111110)" }}>
      <div style={{ fontSize: "var(--ql-t-13, .8125rem)", color: "var(--ql-text-2, #4a4944)", marginBottom: 12 }}>Equity, last 19 days</div>
      <EquityLine points={demo} unit="R" height={260} />
    </div>
  );
}
