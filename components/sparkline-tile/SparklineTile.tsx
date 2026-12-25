export type SparklineTileProps = {
  label: string;
  value: number | string;
  /** Change since the last period. Sign decides the chip. */
  delta?: number;
  points?: number[];
  /** "R", "%" or "$". Shown after the value, or before it for "$". */
  unit?: string;
  decimals?: number;
};

const css = `
.sparkline-tile-root { container-type: inline-size; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); background: var(--ql-surface-1, #faf9f6); background-image: var(--ql-sheen, none); border-radius: var(--ql-r-3, 16px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); padding: 16px; min-width: 0; box-sizing: border-box; display: grid; gap: 12px; }
.sparkline-tile-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; }
.sparkline-tile-label { font-size: var(--ql-t-13, .8125rem); font-weight: 500; color: var(--ql-text-2, #4a4944); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sparkline-tile-chip { display: inline-flex; align-items: center; gap: 4px; flex: none; padding: 3px 8px; border-radius: var(--ql-r-pill, 999px); font: 600 var(--ql-t-12, .75rem) / 1.2 var(--ql-font, sans-serif); font-variant-numeric: tabular-nums; white-space: nowrap; background: var(--ql-surface-3, #e5e3dc); color: var(--ql-text-2, #4a4944); }
.sparkline-tile-chip[data-tone="up"] { background: var(--ql-up-wash, rgba(11,110,77,.09)); color: var(--ql-up, #0b6e4d); }
.sparkline-tile-chip[data-tone="down"] { background: var(--ql-down-wash, rgba(179,38,30,.08)); color: var(--ql-down, #b3261e); }
.sparkline-tile-val { font: 600 clamp(1.75rem, 14cqw, 2.5rem) / 1 var(--ql-font-display, "Inter Tight", ui-sans-serif, system-ui, sans-serif); letter-spacing: -0.04em; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sparkline-tile-val small { font: 500 0.45em / 1 var(--ql-font-display, sans-serif); letter-spacing: -0.02em; color: var(--ql-text-2, #4a4944); margin-left: 0.1em; }
.sparkline-tile-chart { position: relative; height: 40px; }
.sparkline-tile-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.sparkline-tile-line { fill: none; stroke: var(--ql-text, #111110); stroke-width: 1.75; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.sparkline-tile-none { stroke: var(--ql-hairline-strong, rgba(17,17,16,.22)); stroke-width: 1; stroke-dasharray: 3 4; vector-effect: non-scaling-stroke; }
.sparkline-tile-dot { position: absolute; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: var(--ql-text, #111110); box-shadow: 0 0 0 2px var(--ql-surface-1, #faf9f6); }
.sparkline-tile-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .sparkline-tile-root, .sparkline-tile-root * { transition: none; animation: none; } }
`;

const arrow = (t: "up" | "down" | "flat") => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
    {t === "up" && <path d="M5 8.5V1.8M2 4.6 5 1.6l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}
    {t === "down" && <path d="M5 1.5v6.7M2 5.4 5 8.4l3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}
    {t === "flat" && <path d="M1.8 5h6.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />}
  </svg>
);

function num(n: number, d: number, signed: boolean, unit: string): string {
  const body = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const zero = Number(body.replace(/,/g, "")) === 0;
  const sign = zero ? "" : n < 0 ? "-" : signed ? "+" : "";
  return unit === "$" ? `${sign}$${body}` : `${sign}${body}${unit === "%" || unit === "R" ? unit : ""}`;
}

export default function SparklineTile({ label, value, delta, points = [], unit = "", decimals = 1 }: SparklineTileProps) {
  const pts = points.filter((n) => Number.isFinite(n));
  const n = pts.length;
  const W = 100, H = 40, pad = 4;
  let d = "";
  let lx = 100, ly = 50;
  if (n > 1) {
    const lo = Math.min(...pts), hi = Math.max(...pts);
    const span = hi - lo;
    const xs = (i: number) => (i / (n - 1)) * W;
    const ys = (v: number) => (span === 0 ? H / 2 : pad + (1 - (v - lo) / span) * (H - pad * 2));
    d = pts.map((v, i) => `${i ? "L" : "M"}${xs(i).toFixed(2)} ${ys(v).toFixed(2)}`).join("");
    lx = 100;
    ly = (ys(pts[n - 1]) / H) * 100;
  } else if (n === 1) {
    lx = 50; ly = 50;
  }
  const hasDelta = typeof delta === "number" && Number.isFinite(delta);
  const dt: "up" | "down" | "flat" = !hasDelta || Number(Math.abs(delta as number).toFixed(decimals)) === 0 ? "flat" : (delta as number) > 0 ? "up" : "down";
  const bad = typeof value === "number" && !Number.isFinite(value);
  const shownVal = bad ? "n/a" : typeof value === "number" ? num(value, decimals, false, unit === "$" ? "$" : "") : value;
  const suffix = typeof value === "number" && !bad && unit && unit !== "$" ? unit : "";
  const deltaText = hasDelta ? num(delta as number, decimals, true, unit) : "";

  return (
    <div className="sparkline-tile-root" role="group" aria-label={`${label}: ${shownVal}${suffix}`}>
      <style>{css}</style>
      <div className="sparkline-tile-top">
        <span className="sparkline-tile-label">{label}</span>
        {hasDelta && (
          <span className="sparkline-tile-chip" data-tone={dt}>
            {arrow(dt)}
            {deltaText}
            <span className="sparkline-tile-sr">{dt === "up" ? " up" : dt === "down" ? " down" : " no change"}</span>
          </span>
        )}
      </div>
      <div className="sparkline-tile-val">{shownVal}{suffix && <small>{suffix}</small>}</div>
      <div className="sparkline-tile-chart" role="img" aria-label={n ? `Trend of ${n} points` : "No trend data yet"}>
        <svg className="sparkline-tile-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          {n === 0 && <line className="sparkline-tile-none" x1="0" x2={W} y1={H / 2} y2={H / 2} />}
          {n > 1 && <path className="sparkline-tile-line" d={d} />}
        </svg>
        {n > 0 && <span className="sparkline-tile-dot" style={{ left: `${lx}%`, top: `${ly}%` }} />}
      </div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, width: "100%", maxWidth: 760, padding: 4, boxSizing: "border-box" }}>
      <SparklineTile label="Net result" value={12.4} unit="R" delta={2.6} points={[1, 2.2, 1.8, 3.4, 3, 5.2, 4.8, 7.1, 8.4, 9.9, 12.4]} />
      <SparklineTile label="Win rate" value={58} unit="%" decimals={0} delta={-4} points={[66, 64, 67, 63, 61, 62, 59, 60, 57, 58]} />
      <SparklineTile label="Average day" value={0.5} unit="R" delta={0} points={[0.5, 0.5, 0.5, 0.5, 0.5, 0.5]} />
      <SparklineTile label="Best day" value={1240} unit="$" decimals={0} delta={310} points={[420, 380, 610, 540, 790, 860, 1240]} />
    </div>
  );
}
