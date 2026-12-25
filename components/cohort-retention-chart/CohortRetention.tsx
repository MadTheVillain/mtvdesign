// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

export type Cohort = {
  /** Short row label, e.g. "Oct 6" (the Monday the cohort started). */
  label: string;
  /** Name used in sentences, as in "the Oct 6 cohort". Default: label. */
  name?: string;
  /** Members who started journaling in this cohort. */
  size: number;
  /** Members still journaling 1, 2, 3 ... weeks later (as many as this cohort is old). */
  kept: number[];
};
export type CohortMode = "pct" | "num";

export type CohortRetentionProps = {
  data?: Cohort[];
  title?: string;
  /** Heading at rest. Default: worked out from the data. */
  headline?: string;
  summary?: string;
  mode?: CohortMode;
  defaultMode?: CohortMode;
  /** Run a gentle self-guided tour until the first touch. Off by default. */
  tour?: boolean;
  labels?: Partial<typeof LABELS>;
  className?: string;
  style?: CSSProperties;
  onFocusChange?: (at: { cohort: number | null; week: number | null } | null) => void;
  onSelect?: (cohorts: number[]) => void;
  onModeChange?: (mode: CohortMode) => void;
};

const LABELS = {
  joined: "Started", members: "Members", week: "Week", wk: "Wk", percent: "Percent", count: "Members",
  hint: "Select two cohorts to compare them", still: "still journaling", average: "Average",
  group: "Retention by weekly cohort. Use the arrow keys to move and Enter to compare.",
};

// Invented demo numbers: sizes are round, kept = size x percent, so every cell is a whole number of members.
const SIZES = [300, 400, 300, 500, 400, 500, 600, 500];
const PCT = [
  [62, 51, 44, 40, 37, 35, 34, 33], [64, 53, 46, 42, 39, 37, 36], [63, 54, 47, 43, 40, 38], [67, 57, 50, 46, 43],
  [70, 60, 53, 49], [72, 62, 55], [74, 64], [76],
];
const DAYS = ["Oct 6", "Oct 13", "Oct 20", "Oct 27", "Nov 3", "Nov 10", "Nov 17", "Nov 24"];
export const DEMO_COHORTS: Cohort[] = SIZES.map((size, i) => ({
  label: DAYS[i], size, kept: PCT[i].map((p) => (size * p) / 100),
}));

const GAP = 3;
const reduced = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmt = (n: number) => n.toLocaleString("en-US");
const P = (v: number) => Math.round(v * 100);
const pts = (n: number) => `${n} point${n === 1 ? "" : "s"}`;
const wk = (k: number) => `${k + 1} week${k ? "s" : ""}`;

/** Smooth path through points, tangents from neighbours so a falling curve never overshoots. */
function smooth(p: [number, number][]) {
  const n = p.length;
  if (!n) return "";
  if (n === 1) return `M${p[0][0]},${p[0][1]}`;
  const m = p.map((_, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0] || 1);
  });
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 1; i < n; i++) {
    const h = (p[i][0] - p[i - 1][0]) / 3;
    d += `C${p[i - 1][0] + h},${p[i - 1][1] + m[i - 1] * h} ${p[i][0] - h},${p[i][1] - m[i] * h} ${p[i][0]},${p[i][1]}`;
  }
  return d;
}

type Cur = { i: number | null; k: number | null } | null;

export default function CohortRetention({
  data = DEMO_COHORTS, title = "Weekly retention", headline, summary,
  mode: modeProp, defaultMode = "pct", tour = false, labels, className, style,
  onFocusChange, onSelect, onModeChange,
}: CohortRetentionProps) {
  const L = { ...LABELS, ...labels };
  const N = Math.max(1, ...data.map((d) => d.kept.length));
  const [ownMode, setOwnMode] = useState<CohortMode>(defaultMode);
  const mode = modeProp ?? ownMode;
  const [cur, setCur] = useState<Cur>(null);
  const [pins, setPins] = useState<number[]>([]);
  const [w, setW] = useState(0);
  const plotRef = useRef<HTMLDivElement>(null);
  const lastTouch = useRef(0);
  const touring = useRef(false);

  useEffect(() => {
    const el = plotRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // numbers
  const pc = (i: number, k: number) => data[i].kept[k] / data[i].size;
  const avg = Array.from({ length: N }, (_, k) => {
    let a = 0, b = 0;
    data.forEach((d) => { if (k < d.kept.length) { a += d.kept[k]; b += d.size; } });
    return b ? a / b : 0;
  });
  const all = data.flatMap((d, i) => d.kept.map((_, k) => pc(i, k)));
  const lo = Math.min(...all), hi = Math.max(...all);
  const nm = (i: number) => data[i].name ?? data[i].label;

  // who is lit
  const act = pins.length ? [...pins] : cur && cur.i != null ? [cur.i] : [];
  if (pins.length === 1 && cur && cur.i != null && cur.i !== pins[0]) act.push(cur.i);
  let k: number | null = cur ? cur.k : null;
  if (act.length === 2) k = Math.min(k ?? 99, ...act.map((i) => data[i].kept.length - 1));

  // the sentence above the chart
  let big: string, sub: ReactNode = "";
  if (act.length === 2) {
    const [x, y] = act, j = k ?? 0;
    const a = P(pc(x, j)), c = P(pc(y, j)), g = Math.abs(a - c);
    big = g ? `The ${nm(a >= c ? x : y)} cohort kept ${pts(g)} more` : "No difference";
    sub = <>After {wk(j)}: <i className="qlcr-ln" />{data[x].label} {a}%, <i className="qlcr-ln qlcr-dash" />{data[y].label} {c}%</>;
  } else if (act.length) {
    const i = act[0], j = Math.min(k ?? 99, data[i].kept.length - 1), d = P(pc(i, j)) - P(avg[j]);
    big = `${P(pc(i, j))}% of the ${nm(i)} cohort ${L.still}`;
    sub = `${fmt(data[i].kept[j])} of ${fmt(data[i].size)} members after ${wk(j)}, ${d ? pts(Math.abs(d)) + (d > 0 ? " above" : " below") : "level with"} average`;
  } else if (k != null) {
    const v = data.map((d, i) => (k! < d.kept.length ? [pc(i, k!), i] : null)).filter(Boolean).sort((a, b) => b![0] - a![0]) as number[][];
    big = `${P(avg[k])}% ${L.still} after ${wk(k)}`;
    sub = v.length > 1 ? `Best ${data[v[0][1]].label} at ${P(v[0][0])}%, lowest ${data[v[v.length - 1][1]].label} at ${P(v[v.length - 1][0])}%` : `Only the ${nm(v[0][1])} cohort is this old`;
  } else {
    const j = Math.min(2, N - 1), old = data.findIndex((d) => d.kept.length > j);
    const nw = data.map((d, i) => (d.kept.length > j ? i : -1)).filter((i) => i >= 0).pop() ?? -1;
    const better = old >= 0 && nw > old && pc(nw, j) > pc(old, j);
    big = headline ?? (better ? "Newer cohorts keep journaling longer" : `${P(avg[j])}% ${L.still} after ${wk(j)}`);
    sub = summary ?? (better ? `After ${wk(j)}, ${P(pc(nw, j))}% of the ${nm(nw)} cohort were still journaling. For the ${nm(old)} cohort it was ${P(pc(old, j))}%.` : "");
  }

  // curve geometry: x lines up with the grid columns below
  const cw = (w - (N - 1) * GAP) / N, X = (j: number) => j * (cw + GAP) + cw / 2;
  const H = 132, y0 = Math.max(0, Math.floor(lo * 5) / 5), y1 = Math.min(1, Math.ceil(hi * 5) / 5);
  const Y = (v: number) => H - 8 - ((v - y0) / (y1 - y0 || 1)) * (H - 20);
  const line = (i: number) => data[i].kept.map((_, j) => [X(j), Y(pc(i, j))] as [number, number]);
  const ticks: number[] = [];
  for (let v = y0; v <= y1 + 1e-9; v += 0.2) ticks.push(Math.round(v * 10) / 10);

  // interaction
  const touch = () => {
    if (touring.current) { touring.current = false; setPins([]); setCur(null); }
    lastTouch.current = Date.now();
  };
  const point = (c: Cur) => { setCur(c); onFocusChange?.(c ? { cohort: c.i, week: c.k } : null); };
  const pin = (i: number) => {
    const n = pins.includes(i) ? pins.filter((x) => x !== i) : pins.length > 1 ? [i] : [...pins, i];
    setPins(n); onSelect?.(n);
  };
  const onKey = (e: KeyboardEvent) => {
    const d = ({ ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] } as Record<string, number[]>)[e.key];
    if (d) {
      e.preventDefault(); touch();
      let i = cur?.i ?? 0, j = cur?.k ?? 0;
      if (cur && cur.i != null) {
        i = Math.max(0, Math.min(data.length - 1, i + d[0]));
        j = Math.max(0, Math.min(data[i].kept.length - 1, (cur.k ?? 0) + d[1]));
      }
      point({ i, k: j });
    } else if (e.key === "Enter" && cur?.i != null) { e.preventDefault(); touch(); pin(cur.i); }
    else if (e.key === "Escape") { touch(); setPins([]); onSelect?.([]); point(null); }
  };
  const setMode = (m: CohortMode) => { touch(); if (modeProp === undefined) setOwnMode(m); onModeChange?.(m); };

  // optional tour: hover a cohort, a column, then compare two; stops on touch, resumes after a pause
  useEffect(() => {
    if (!tour || reduced()) return;
    let alive = true, t = 0;
    const last = data.length - 1, mid = Math.min(5, last), j = Math.min(2, N - 1);
    const steps: [() => void, number][] = [
      [() => { setPins([]); setCur({ i: 0, k: j }); }, 2000],
      [() => setCur({ i: mid, k: j }), 2000],
      [() => setCur({ i: null, k: j }), 2200],
      [() => { setPins(last > 0 ? [0, mid] : [0]); setCur({ i: null, k: Math.min(4, N - 1) }); }, 3200],
      [() => { setPins([]); setCur(null); }, 2600],
    ];
    const run = (n: number) => {
      if (!alive) return;
      if (lastTouch.current && Date.now() - lastTouch.current < 8000) { t = window.setTimeout(() => run(n), 700); return; }
      touring.current = true;
      const [f, ms] = steps[n % steps.length];
      f(); t = window.setTimeout(() => run(n + 1), ms);
    };
    t = window.setTimeout(() => run(0), 1800);
    return () => { alive = false; clearTimeout(t); };
  }, [tour, data, N]);

  const ink = "var(--ql-text, #111110)";
  const cell = (v: number) => {
    const t = hi > lo ? (v - lo) / (hi - lo) : 0.5;
    return { background: `color-mix(in srgb, ${ink} ${Math.round((0.06 + t * 0.76) * 100)}%, transparent)`, color: t > 0.6 ? "var(--ql-bg, #f3f2ee)" : ink };
  };
  const dimAny = act.length > 0 || k != null;
  const cid = (i: number, j: number) => `qlcr-c-${i}-${j}`;

  return (
    <div className={"qlcr-root" + (className ? " " + className : "")} style={style}>
      <style>{CSS}</style>
      <section className="qlcr-card" aria-label={title} style={{ "--n": N } as CSSProperties}>
        <div className="qlcr-top">
          <h2>{title}</h2>
          <div className="qlcr-sw" role="group" aria-label="Show">
            <button type="button" aria-pressed={mode === "pct"} onClick={() => setMode("pct")}>{L.percent}</button>
            <button type="button" aria-pressed={mode === "num"} onClick={() => setMode("num")}>{L.count}</button>
          </div>
        </div>
        <div className="qlcr-say" aria-live={tour ? "off" : "polite"}><b>{big}</b>{sub ? <p>{sub}</p> : null}</div>
        <div className="qlcr-plot" ref={plotRef} style={{ height: H }}>
          {w > 0 && (
            <svg aria-hidden="true">
              {ticks.map((v) => (
                <g key={v}>
                  <line x1={-6} x2={w} y1={Y(v)} y2={Y(v)} stroke="var(--ql-hairline, rgba(17,17,16,.1))" />
                  <text x={-12} y={Y(v) + 4} textAnchor="end">{P(v)}%</text>
                </g>
              ))}
              {k != null && <line x1={X(k)} x2={X(k)} y1={4} y2={H} stroke="var(--ql-hairline-strong, rgba(17,17,16,.22))" />}
              {data.map((_, i) => (act.includes(i) ? null : (
                <path key={i} d={smooth(line(i))} stroke="var(--ql-hairline-strong, rgba(17,17,16,.22))" strokeWidth={1.25} opacity={act.length ? 0.5 : 1} />
              )))}
              <path d={smooth(avg.map((v, j) => [X(j), Y(v)]))} stroke={act.length ? "var(--ql-text-3, #6d6b64)" : ink} strokeWidth={act.length ? 1.5 : 2} />
              {act.map((i, n) => {
                const p = line(i), j = k != null && k < p.length ? k : p.length - 1;
                return (
                  <g key={i}>
                    <path d={smooth(p)} stroke={ink} strokeWidth={2.5} strokeDasharray={n ? "6 5" : undefined} />
                    <circle cx={p[j][0]} cy={p[j][1]} r={4.5} fill={n ? "var(--ql-surface-1, #faf9f6)" : ink} stroke={ink} strokeWidth={2} />
                  </g>
                );
              })}
              {!act.length && <circle cx={X(k ?? N - 1)} cy={Y(avg[k ?? N - 1])} r={4.5} fill={ink} stroke="var(--ql-surface-1, #faf9f6)" strokeWidth={2} />}
              <text x={w} y={Y(avg[N - 1]) - 12} textAnchor="end" style={{ fill: act.length ? undefined : ink }}>{L.average}</text>
            </svg>
          )}
        </div>
        <div
          className="qlcr-grid" role="grid" aria-label={L.group} tabIndex={0} onKeyDown={onKey}
          aria-activedescendant={cur && cur.i != null && cur.k != null ? cid(cur.i, cur.k) : undefined}
          onPointerLeave={() => { if (lastTouch.current) point(null); }}
        >
          <div className="qlcr-row qlcr-hd" role="row">
            <span role="columnheader">{L.joined}</span><span role="columnheader" className="qlcr-n">{L.members}</span>
            {avg.map((_, j) => (
              <span key={j} role="columnheader" className={j === k ? "qlcr-on" : undefined}
                onPointerEnter={(e) => { if (e.pointerType === "touch") return; touch(); point({ i: null, k: j }); }}>
                {j ? j + 1 : <><span className="qlcr-w">{L.week}</span><span className="qlcr-s">{L.wk}</span> 1</>}
              </span>
            ))}
          </div>
          {data.map((d, i) => {
            const on = act.indexOf(i) >= 0;
            return (
              <div key={i} role="row" className={"qlcr-row" + (on ? " qlcr-on" : "")}>
                <button type="button" tabIndex={-1} role="rowheader" aria-pressed={pins.includes(i)} className="qlcr-nm"
                  onClick={() => { touch(); pin(i); }}
                  onPointerEnter={(e) => { if (e.pointerType === "touch") return; touch(); point({ i, k: null }); }}>
                  {on && <i className={"qlcr-ln" + (act.indexOf(i) ? " qlcr-dash" : "")} />}{d.label}
                </button>
                <span role="gridcell" className="qlcr-n">{fmt(d.size)}</span>
                {d.kept.map((v, j) => {
                  const dim = dimAny && !(act.includes(i) || j === k);
                  const hit = cur && cur.i === i && k === j;
                  return (
                    <div key={j} id={cid(i, j)} role="gridcell" aria-selected={hit || undefined}
                      aria-label={`${d.label}, week ${j + 1}: ${P(pc(i, j))}%, ${fmt(v)} of ${fmt(d.size)} members`}
                      className={"qlcr-c" + (dim ? " qlcr-dim" : "") + (hit ? " qlcr-hit" : "")}
                      style={{ ...cell(pc(i, j)), animationDelay: `${j * 24}ms` }}
                      onPointerEnter={(e) => { if (e.pointerType === "touch") return; touch(); point({ i, k: j }); }}
                      onClick={() => { touch(); point({ i, k: j }); pin(i); }}>
                      {mode === "pct" ? P(pc(i, j)) : fmt(v)}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <div className="qlcr-ft">
          <span className="qlcr-tip">{L.hint}</span>
          <div className="qlcr-key">{P(lo)}%<span />{P(hi)}% {L.still}</div>
        </div>
      </section>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px 16px" }}>
      <CohortRetention tour />
    </div>
  );
}

const CSS = `
.qlcr-root { width: 100%; max-width: 960px; container-type: inline-size; font-family: var(--ql-font, Inter, system-ui, sans-serif); color: var(--ql-text, #111110); -webkit-font-smoothing: antialiased; }
.qlcr-root, .qlcr-root * { box-sizing: border-box; }
.qlcr-card { --l: 64px; --u: 64px; padding: 24px 28px 20px; border-radius: var(--ql-r-4, 24px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
.qlcr-top { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
.qlcr-top h2 { margin: 0; font-size: var(--ql-t-14, .875rem); font-weight: 500; color: var(--ql-text-3, #6d6b64); }
.qlcr-sw { display: inline-flex; gap: 2px; padding: 3px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-2, #eeede8); }
.qlcr-sw button { min-height: 44px; min-width: 44px; margin: -3px 0; padding: 0 14px; border: 0; border-radius: var(--ql-r-pill, 999px); background: none; font: inherit; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); cursor: pointer; transition: background var(--ql-m-fast, 160ms), color var(--ql-m-fast, 160ms); }
.qlcr-sw button[aria-pressed="true"] { background: var(--ql-surface-1, #faf9f6); color: var(--ql-text, #111110); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); }
.qlcr-say { margin-top: 8px; min-height: 76px; }
.qlcr-say b { display: block; font-family: var(--ql-font-display, inherit); font-weight: 500; font-size: var(--ql-t-28, 1.75rem); letter-spacing: -.02em; line-height: 1.15; }
.qlcr-say p { margin: 8px 0 0; font-size: var(--ql-t-14, .875rem); color: var(--ql-text-2, #4a4944); line-height: 1.43; font-variant-numeric: tabular-nums; }
i.qlcr-ln { display: inline-block; width: 16px; height: 0; padding: 0; background: none; box-shadow: none; border-top: 2px solid var(--ql-text, #111110); vertical-align: 3px; margin-right: 6px; }
i.qlcr-dash { border-top-style: dashed; }
.qlcr-plot { position: relative; margin: 14px 0 0 calc(var(--l) + var(--u) + 6px); }
.qlcr-plot svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.qlcr-plot text { font-size: var(--ql-t-12, .75rem); fill: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; }
.qlcr-plot path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
.qlcr-grid { margin-top: 6px; border-radius: var(--ql-r-2, 12px); }
.qlcr-grid:focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 4px; }
.qlcr-row { display: grid; grid-template-columns: var(--l) var(--u) repeat(var(--n), minmax(0, 1fr)); gap: 3px; align-items: center; }
.qlcr-row + .qlcr-row { margin-top: 3px; }
.qlcr-hd { margin-bottom: 4px; font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); }
.qlcr-hd > span { text-align: center; padding: 5px 0; white-space: nowrap; }
.qlcr-hd > :first-child { text-align: left; }
.qlcr-hd > .qlcr-n { text-align: right; padding-right: 12px; }
.qlcr-hd .qlcr-on { color: var(--ql-text, #111110); font-weight: 600; }
.qlcr-nm { height: 44px; display: flex; align-items: center; padding: 0; border: 0; background: none; font: inherit; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-2, #4a4944); text-align: left; white-space: nowrap; cursor: pointer; }
.qlcr-row.qlcr-on .qlcr-nm { color: var(--ql-text, #111110); font-weight: 600; }
.qlcr-n { font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); text-align: right; padding-right: 12px; font-variant-numeric: tabular-nums; }
.qlcr-c { height: 44px; border-radius: var(--ql-r-1, 8px); display: grid; place-items: center; font-size: var(--ql-t-12, .75rem); font-variant-numeric: tabular-nums; cursor: pointer; transition: opacity var(--ql-m-fast, 160ms); animation: qlcr-in var(--ql-m-move, 320ms) ease-out backwards; }
.qlcr-c.qlcr-dim { opacity: .4; }
.qlcr-c.qlcr-hit { box-shadow: 0 0 0 2px var(--ql-text, #111110); }
.qlcr-ft { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-top: 14px; font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); }
.qlcr-key { display: flex; align-items: center; gap: 8px; white-space: nowrap; margin-left: auto; }
.qlcr-key span { width: 96px; height: 8px; border-radius: var(--ql-r-pill, 999px); background: linear-gradient(90deg, color-mix(in srgb, var(--ql-text, #111110) 6%, transparent), color-mix(in srgb, var(--ql-text, #111110) 82%, transparent)); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); }
.qlcr-s { display: none; }
@container (max-width: 600px) {
  .qlcr-card { --l: 46px; --u: 0px; padding: 20px 14px 16px; }
  .qlcr-n { visibility: hidden; overflow: hidden; padding: 0; width: 0; }
  .qlcr-row { gap: 2px; }
  .qlcr-plot { margin-left: calc(var(--l) + 4px); }
  .qlcr-say b { font-size: var(--ql-t-20, 1.25rem); }
  .qlcr-say { min-height: 96px; }
  .qlcr-w { display: none; }
  .qlcr-s { display: inline; }
  .qlcr-tip { display: none; }
  }
@keyframes qlcr-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .qlcr-c, .qlcr-sw button { animation: none; transition: none; } }
`;
