// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type PointerEvent as RPointerEvent } from "react";

export type TaskState = "todo" | "doing" | "done";
export type PlanTask = { id?: string; title: string; state: TaskState };
export type PlanTrack = {
  id: string;
  name: string;
  /** Small line under the name. */
  note?: string;
  /** Letters in the round badge. Default: first two letters of the name. */
  initials?: string;
  tasks: PlanTask[];
  /** Tasks closed on each day so far (length = week.today). Missing: spread evenly over the days so far. */
  daily?: number[];
};
export type PlanWeek = { name: string; days: number; /** Days finished so far, 0 to days. */ today: number; dayLabels?: string[] };

export type TeamProgressProps = {
  tracks?: PlanTrack[];
  week?: PlanWeek;
  /** Track id picked at the start. */
  selected?: string;
  title?: string;
  labels?: Partial<typeof LABELS>;
  className?: string;
  style?: CSSProperties;
  onSelect?: (track: PlanTrack) => void;
  /** A task moved on: to do, then in progress, then done, then to do again. */
  onTaskChange?: (track: PlanTrack, task: PlanTask, state: TaskState) => void;
  onAddTask?: (track: PlanTrack, title: string) => void;
};

const LABELS = {
  done: "done", tasks: "tasks", of: "of", behind: "behind", left: "left", day: "day", days: "days",
  ahead: "Ahead", on: "On track", late: "Behind", plan: "Plan", today: "Today", start: "Start",
  addTask: "Add task", add: "Add", taskName: "Task name", stateTodo: "to do", stateDoing: "in progress", stateDone: "done", list: "Tracks",
};

const tasks = (s: string): PlanTask[] => s.split("|").map((x, i) => ({ id: "t" + i, title: x.replace(/^[+~]/, ""), state: x[0] === "+" ? "done" : x[0] === "~" ? "doing" : "todo" }));
/** Invented demo plan: 5 trading days, 3 finished. Counts and daily numbers add up. */
export const DEMO_TRACKS: PlanTrack[] = [
  { id: "prep", name: "Prep", note: "Before the open", daily: [2, 2, 2], tasks: tasks("+Mark ES levels|+Mark NQ levels|+Check the news calendar|+Set alerts|+Write a bias note|+Review the overnight range|~Pick the A setup|Pre-market checklist") },
  { id: "exec", name: "Execution", note: "Setup A and B", daily: [0, 1, 2], tasks: tasks("+Trade setup A only|+Max 2 trades a day|+Hold to target once|~Wait for the 5 min bar|~Take a half size day|Skip the midday chop|No revenge trades|Stop at the daily limit|Log every entry live") },
  { id: "risk", name: "Risk rules", note: "Stops and size", daily: [1, 1, 2], tasks: tasks("+Risk 1R per trade|+Set max loss in R|+Check the firm limit|+Size from stop distance|~Only move stops to protect|Review the weekly cap") },
  { id: "review", name: "Review", note: "Daily and weekly", daily: [1, 1, 2], tasks: tasks("+Daily review Mon|+Daily review Tue|+Tag Tue screenshots|+Tag Wed trades|~Daily review Wed|Daily review Thu|Daily review Fri|Weekly review") },
  { id: "learn", name: "Learning", note: "Lessons and drills", daily: [0, 1, 1], tasks: tasks("+Read one lesson|+Rewatch the open drill|~Write 3 lessons|Quiz: risk basics|Backtest 20 setups|Share a lesson note") },
];
export const DEMO_WEEK: PlanWeek = { name: "Week 52", days: 5, today: 3, dayLabels: ["Mon", "Tue", "Wed", "Thu", "Fri"] };

type Row = { track: PlanTrack; tasks: PlanTask[]; d: number[] };
const doneOf = (t: PlanTask[]) => t.filter((x) => x.state === "done").length;
function makeRow(track: PlanTrack, today: number): Row {
  const list = track.tasks.map((t) => ({ ...t }));
  const n = doneOf(list);
  let d = (track.daily ?? []).slice(0, today);
  while (d.length < today) d.push(0);
  if (!track.daily?.length) d = d.map((_, i) => Math.floor((n * (i + 1)) / today) - Math.floor((n * i) / today));
  // the last day absorbs any difference, so the line always ends at the real count
  if (today > 0) d[today - 1] = Math.max(0, d[today - 1] + n - d.reduce((a, x) => a + x, 0));
  return { track, tasks: list, d };
}
const cumOf = (r: Row) => { let c = 0; return [0, ...r.d.map((x) => (c += x))]; };

function smooth(P: [number, number][]) {
  const n = P.length;
  if (n < 2) return n ? `M${P[0][0]},${P[0][1]}` : "";
  const sl = P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
    let k = (b[1] - a[1]) / (b[0] - a[0] || 1);
    const l = i > 0 ? p[1] - P[i - 1][1] : 0, r = i < n - 1 ? P[i + 1][1] - p[1] : 0;
    if (i > 0 && i < n - 1 && l * r <= 0) k = 0;
    return k;
  });
  let d = `M${P[0][0]},${P[0][1]}`;
  for (let i = 1; i < n; i++) {
    const h = (P[i][0] - P[i - 1][0]) / 3;
    d += `C${P[i - 1][0] + h},${P[i - 1][1] + sl[i - 1] * h} ${P[i][0] - h},${P[i][1] - sl[i] * h} ${P[i][0]},${P[i][1]}`;
  }
  return d;
}

export default function TeamProgress({
  tracks = DEMO_TRACKS, week = DEMO_WEEK, selected, title = "Weekly plan", labels, className, style, onSelect, onTaskChange, onAddTask,
}: TeamProgressProps) {
  const L = { ...LABELS, ...labels };
  const uid = useId().replace(/:/g, "");
  const today = Math.max(0, Math.min(week.days, week.today));
  const [rows, setRows] = useState<Row[]>(() => tracks.map((t) => makeRow(t, today)));
  const [sel, setSel] = useState(() => Math.max(0, tracks.findIndex((t) => t.id === (selected ?? "exec"))));
  const [open, setOpen] = useState(true);
  const [adding, setAdding] = useState(-1);
  const [hov, setHov] = useState(-1);
  const [tip, setTip] = useState<{ x: number; y: number; d: number } | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = chartRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // numbers: one place, so the chart, the list and the summary always agree
  const stats = rows.map((r) => {
    const cum = cumOf(r), tot = Math.max(1, r.tasks.length), done = cum[today], p = Math.min(1, done / tot), e = today / week.days;
    return { cum, tot, done, p, st: p >= e + 0.08 ? "ahead" : p < e - 0.12 ? "behind" : "on" } as const;
  });
  const sumDone = stats.reduce((a, s) => a + s.done, 0), sumTot = stats.reduce((a, s) => a + s.tot, 0);
  const nBehind = stats.filter((s) => s.st === "behind").length;
  const word = { ahead: L.ahead, on: L.on, behind: L.late };
  const dayName = (d: number) => (d === 0 ? L.start : week.dayLabels?.[d - 1] ?? `${L.day} ${d}`);

  const pick = (i: number) => {
    setAdding(-1);
    if (i === sel) setOpen((o) => !o); else { setSel(i); setOpen(true); onSelect?.(rows[i].track); }
  };
  const cycle = (i: number, j: number) => {
    const r = rows[i], t = r.tasks[j];
    const state: TaskState = t.state === "todo" ? "doing" : t.state === "doing" ? "done" : "todo";
    const d = r.d.slice();
    if (today > 0 && (t.state === "done") !== (state === "done")) d[today - 1] = Math.max(0, d[today - 1] + (state === "done" ? 1 : -1));
    const next = r.tasks.map((x, k) => (k === j ? { ...x, state } : x));
    setRows(rows.map((x, k) => (k === i ? { ...x, tasks: next, d } : x)));
    onTaskChange?.(r.track, { ...t, state }, state);
  };
  const addTask = (e: FormEvent<HTMLFormElement>, i: number) => {
    e.preventDefault();
    const v = String(new FormData(e.currentTarget).get("title") ?? "").trim();
    if (!v || adding !== i) return;
    setAdding(-1);
    setRows(rows.map((r, k) => (k === i ? { ...r, tasks: [...r.tasks, { id: "n" + r.tasks.length, title: v, state: "todo" as const }] } : r)));
    onAddTask?.(rows[i].track, v);
  };

  // chart geometry
  const Lm = 38, Rm = 92, Tm = 14, Bm = 30, iw = Math.max(1, box.w - Lm - Rm), ih = Math.max(1, box.h - Tm - Bm);
  const x = (d: number) => Lm + (d / week.days) * iw, y = (p: number) => Tm + (1 - p) * ih;
  const order = rows.map((_, i) => i).sort((a, b) => Number(a === sel) - Number(b === sel));
  const path = (i: number) => smooth(stats[i].cum.map((c, d) => [x(d), y(Math.min(1, c / stats[i].tot))] as [number, number]));
  const ex = x(today);
  const labs = rows.map((_, i) => ({ i, y: y(stats[i].p) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < labs.length; k++) { const a = labs[k - 1], b = labs[k], need = a.i === sel || b.i === sel ? 34 : 26; if (b.y - a.y < need) b.y = a.y + need; }
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), d = Math.round(((e.clientX - r.left - Lm) / iw) * week.days);
    if (d < 0 || d > today) { setTip(null); return; }
    setTip({ d, x: x(d), y: y(Math.min(1, stats[sel].cum[d] / stats[sel].tot)) });
  };
  const onRowKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    const all = Array.from(e.currentTarget.closest(".qltp-side")?.querySelectorAll<HTMLButtonElement>(".qltp-mem") ?? []);
    const k = all.indexOf(e.currentTarget);
    e.preventDefault(); all[(k + step + all.length) % all.length]?.focus();
  };
  const initials = (t: PlanTrack) => (t.initials ?? t.name.slice(0, 2)).toUpperCase();
  const stateWord = { todo: L.stateTodo, doing: L.stateDoing, done: L.stateDone };
  const ink = "var(--ql-text, #111110)", faint = "var(--ql-hairline-strong, rgba(17,17,16,.22))";
  const left = week.days - today;

  return (
    <div className={"qltp-root" + (className ? " " + className : "")} style={style}>
      <style>{CSS}</style>
      <div className="qltp-app">
        <section className="qltp-main" aria-label={title}>
          <h2 className="qltp-h">{title}</h2>
          <p className="qltp-sum">
            {week.name} · <b>{Math.round((sumDone / sumTot) * 100)}% {L.done}</b> · {sumDone} {L.of} {sumTot} {L.tasks}
            {nBehind ? <> · <em>{nBehind} {L.behind}</em></> : null} · {left} {left === 1 ? L.day : L.days} {L.left}
          </p>
          <div className="qltp-chart" ref={chartRef} onPointerMove={move} onPointerLeave={() => { setTip(null); setHov(-1); }}>
            {box.w > 0 && (
              <svg className="qltp-svg" aria-hidden="true">
                <defs>
                  <linearGradient id={uid + "-area"} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" style={{ stopColor: ink, stopOpacity: 0.14 }} /><stop offset="1" style={{ stopColor: ink, stopOpacity: 0 }} />
                  </linearGradient>
                  <linearGradient id={uid + "-av"} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" style={{ stopColor: "var(--ql-surface-3, #e5e3dc)" }} /><stop offset="1" style={{ stopColor: "var(--ql-surface-1, #faf9f6)" }} />
                  </linearGradient>
                </defs>
                {[0, 0.5, 1].map((p) => (
                  <g key={p}><line x1={Lm} x2={Lm + iw} y1={y(p)} y2={y(p)} stroke="var(--ql-hairline, rgba(17,17,16,.1))" /><text className="qltp-ax" x={Lm - 10} y={y(p) + 4} textAnchor="end">{p * 100}%</text></g>
                ))}
                {Array.from({ length: week.days }, (_, k) => k + 1).map((d) => (
                  <text key={d} className={d === today ? "qltp-ax qltp-now" : "qltp-ax"} x={x(d)} y={box.h - 8} textAnchor="middle">{d === today ? L.today : dayName(d)}</text>
                ))}
                <line x1={x(0)} y1={y(0)} x2={x(week.days)} y2={y(1)} stroke={ink} strokeOpacity={0.35} strokeWidth={1.5} strokeDasharray="4 5" />
                <text className="qltp-ax" x={x(week.days)} y={y(1) - 8} textAnchor="end">{L.plan}</text>
                {today > 0 && <line x1={ex} x2={ex} y1={Tm} y2={Tm + ih} stroke={ink} strokeOpacity={0.45} strokeDasharray="2 4" />}
                {order.map((i) => {
                  const on = i === sel, p = path(i);
                  return (
                    <g key={i}>
                      {on && <path d={`${p} L${ex},${y(0)} L${x(0)},${y(0)}Z`} fill={`url(#${uid}-area)`} />}
                      <path d={p} fill="none" strokeLinecap="round" strokeLinejoin="round" stroke={on ? ink : hov === i ? "var(--ql-text-3, #6d6b64)" : faint} strokeWidth={on ? 2.5 : hov === i ? 2 : 1.5} style={{ transition: "stroke var(--ql-m-fast, 160ms)" }} />
                      <path d={p} fill="none" stroke="transparent" strokeWidth={16} style={{ cursor: "pointer" }} onPointerEnter={() => setHov(i)} onClick={() => pick(i)} />
                    </g>
                  );
                })}
                {tip && <><line x1={tip.x} x2={tip.x} y1={Tm} y2={Tm + ih} stroke={ink} strokeOpacity={0.3} /><circle cx={tip.x} cy={tip.y} r={4.5} fill="var(--ql-surface-1, #faf9f6)" stroke={ink} strokeWidth={2} /></>}
                {labs.map((lb) => {
                  const on = lb.i === sel, rr = on ? 14 : 11, t = rows[lb.i].track;
                  return (
                    <g key={t.id} style={{ cursor: "pointer" }} onClick={() => pick(lb.i)} onPointerEnter={() => setHov(lb.i)}>
                      {on && <circle cx={ex} cy={y(stats[lb.i].p)} r={5} fill={ink} stroke="var(--ql-surface-1, #faf9f6)" strokeWidth={2.5} />}
                      <circle cx={ex + 12 + rr} cy={lb.y} r={rr} fill={`url(#${uid}-av)`} stroke={on ? ink : "var(--ql-hairline-strong, rgba(17,17,16,.22))"} strokeWidth={on ? 2 : 1} />
                      <text className="qltp-ini" x={ex + 12 + rr} y={lb.y + 3.5} textAnchor="middle" fontSize={on ? 10 : 8.5}>{initials(t)}</text>
                      <text className={"qltp-pct" + (on ? " qltp-pct-on" : "")} x={ex + 20 + rr * 2} y={lb.y + (on ? 5 : 4)}>{Math.round(stats[lb.i].p * 100)}%</text>
                    </g>
                  );
                })}
              </svg>
            )}
            {tip && <div className="qltp-tip" style={{ left: tip.x, top: tip.y }}>{dayName(tip.d)} · <b>{stats[sel].cum[tip.d]} {L.of} {stats[sel].tot}</b> {L.done}</div>}
          </div>
        </section>

        <aside className="qltp-side" aria-label={L.list}>
          {rows.map((r, i) => {
            const s = stats[i], on = i === sel && open, t = r.track;
            return (
              <div key={t.id}>
                <button type="button" className="qltp-mem" aria-pressed={i === sel} aria-expanded={on} aria-controls={`${uid}-t-${t.id}`} onClick={() => pick(i)} onKeyDown={onRowKey}>
                  <span className="qltp-av" aria-hidden="true">{initials(t)}</span>
                  <span className="qltp-who"><b>{t.name}</b><em>{t.note}</em></span>
                  <span className="qltp-num">{Math.round(s.p * 100)}%<small className={"qltp-" + s.st}>{s.done} {L.of} {s.tot} · {word[s.st]}</small></span>
                </button>
                <div className={"qltp-tks" + (on ? " qltp-on" : "")} id={`${uid}-t-${t.id}`} role="group" aria-label={t.name}>
                  <div>
                    {r.tasks.map((k, j) => (
                      <button type="button" key={k.id ?? j} role="checkbox" aria-checked={k.state === "done" ? true : k.state === "doing" ? "mixed" : false}
                        aria-label={`${k.title}, ${stateWord[k.state]}`} className={"qltp-tk qltp-" + k.state} onClick={() => cycle(i, j)}>
                        <i aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M2.5 6.3l2.4 2.4 4.6-5" /></svg></i><span>{k.title}</span>
                      </button>
                    ))}
                    {adding === i ? (
                      <form className="qltp-addf" onSubmit={(e) => addTask(e, i)} onKeyDown={(e) => { if (e.key === "Escape") setAdding(-1); }}>
                        <input name="title" autoFocus maxLength={80} autoComplete="off" placeholder={L.taskName} aria-label={`${L.taskName}: ${t.name}`} />
                        <button type="submit">{L.add}</button>
                      </form>
                    ) : (
                      <button type="button" className="qltp-addt" onClick={() => setAdding(i)}><i aria-hidden="true">+</i>{L.addTask}</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </aside>
      </div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "48px 24px" }}>
      <style>{`.qltp-demo { width: min(1120px, 100%); height: min(704px, calc(100vh - 96px)); } @media (max-width: 900px) { .qltp-demo { height: auto; } }`}</style>
      <TeamProgress className="qltp-demo" />
    </div>
  );
}

const CSS = `
.qltp-root { container-type: inline-size; width: 100%; font-family: var(--ql-font, Inter, system-ui, sans-serif); color: var(--ql-text, #111110); -webkit-font-smoothing: antialiased; }
.qltp-root, .qltp-root * { box-sizing: border-box; }
.qltp-root :where(p, h2, b, em, small) { margin: 0; }
:where(.qltp-root) button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-align: inherit; }
.qltp-root :focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 2px; }
.qltp-app { height: 100%; min-height: 560px; display: grid; grid-template-columns: minmax(0, 1fr) 330px; overflow: hidden; border-radius: calc(var(--ql-r-4, 24px) + 4px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
.qltp-main { display: flex; flex-direction: column; min-width: 0; padding: 36px 32px 24px 36px; }
.qltp-h { font-family: var(--ql-font-display, inherit); font-size: var(--ql-t-28, 1.75rem); font-weight: 500; letter-spacing: -.02em; line-height: 1.1; }
.qltp-sum { margin-top: 8px; font-size: var(--ql-t-14, .875rem); color: var(--ql-text-2, #4a4944); font-variant-numeric: tabular-nums; }
.qltp-sum b { font-weight: 600; color: var(--ql-text, #111110); }
.qltp-sum em { font-style: normal; color: var(--ql-down, #b3261e); font-weight: 500; }
.qltp-chart { position: relative; flex: 1; min-height: 300px; margin-top: 20px; }
.qltp-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.qltp-ax { font-size: var(--ql-t-12, .75rem); fill: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; }
.qltp-now { fill: var(--ql-text, #111110); font-weight: 600; }
.qltp-ini { fill: var(--ql-text, #111110); font-weight: 600; letter-spacing: .02em; }
.qltp-pct { font-size: var(--ql-t-12, .75rem); fill: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; }
.qltp-pct-on { font-size: var(--ql-t-16, 1rem); font-weight: 600; fill: var(--ql-text, #111110); }
.qltp-tip { position: absolute; pointer-events: none; transform: translate(-50%, -150%); padding: 7px 12px; border-radius: var(--ql-r-2, 12px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-2, #4a4944); white-space: nowrap; font-variant-numeric: tabular-nums; }
.qltp-tip b { color: var(--ql-text, #111110); font-weight: 600; }
.qltp-side { min-height: 0; overflow-y: auto; scrollbar-width: thin; padding: 24px 12px 16px; border-left: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); background: var(--ql-surface-2, #eeede8); }
.qltp-mem { width: 100%; min-height: 60px; display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-radius: var(--ql-r-3, 16px); transition: background var(--ql-m-fast, 160ms), transform var(--ql-m-press, 150ms); }
.qltp-mem:hover { background: color-mix(in srgb, var(--ql-text, #111110) 5%, transparent); }
.qltp-mem[aria-pressed="true"] { background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); }
.qltp-mem:active { transform: scale(.985); }
.qltp-av { flex: none; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; font-size: var(--ql-t-11, .6875rem); font-weight: 600; letter-spacing: .02em; background: linear-gradient(135deg, var(--ql-surface-3, #e5e3dc), var(--ql-surface-1, #faf9f6)); box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.qltp-who { flex: 1; min-width: 0; }
.qltp-who b { display: block; font-size: var(--ql-t-14, .875rem); font-weight: 600; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qltp-who em { display: block; font-style: normal; font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); }
.qltp-num { text-align: right; font-size: var(--ql-t-14, .875rem); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.qltp-num small { display: block; font-size: var(--ql-t-11, .6875rem); font-weight: 500; color: var(--ql-text-3, #6d6b64); }
.qltp-num small.qltp-behind { color: var(--ql-down, #b3261e); }
.qltp-num small.qltp-ahead { color: var(--ql-up, #0b6e4d); }
.qltp-tks { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows var(--ql-m-move, 320ms) cubic-bezier(.4,0,.2,1), visibility 0s linear var(--ql-m-move, 320ms); }
.qltp-tks.qltp-on { grid-template-rows: 1fr; visibility: visible; transition-delay: 0s; }
.qltp-tks > div { overflow: hidden; min-height: 0; padding-left: 20px; }
.qltp-tks.qltp-on > div { padding-bottom: 8px; }
.qltp-tk, .qltp-addt { width: 100%; min-height: 44px; display: flex; align-items: center; gap: 10px; padding: 0 10px; border-radius: var(--ql-r-2, 12px); font-size: var(--ql-t-13, .8125rem); transition: background var(--ql-m-fast, 160ms); }
.qltp-tk:hover, .qltp-addt:hover { background: color-mix(in srgb, var(--ql-text, #111110) 6%, transparent); }
.qltp-tk i { flex: none; width: 18px; height: 18px; border-radius: 6px; display: grid; place-items: center; box-shadow: inset 0 0 0 1.5px var(--ql-text-3, #6d6b64); transition: background var(--ql-m-fast, 160ms), box-shadow var(--ql-m-fast, 160ms); }
.qltp-tk i svg { width: 12px; height: 12px; fill: none; stroke: var(--ql-bg, #f3f2ee); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 14; stroke-dashoffset: 14; transition: stroke-dashoffset var(--ql-m-move, 320ms); }
.qltp-tk.qltp-done i { background: var(--ql-text, #111110); box-shadow: none; }
.qltp-tk.qltp-done i svg { stroke-dashoffset: 0; }
.qltp-tk.qltp-done span { color: var(--ql-text-3, #6d6b64); text-decoration: line-through; }
.qltp-tk.qltp-doing i { box-shadow: inset 0 0 0 1.5px var(--ql-text, #111110); background: linear-gradient(90deg, var(--ql-text, #111110) 50%, transparent 50%); }
.qltp-tk span { flex: 1; min-width: 0; line-height: 1.3; }
.qltp-addt { color: var(--ql-text-2, #4a4944); font-weight: 500; }
.qltp-addt i { font-style: normal; width: 18px; text-align: center; font-size: 1rem; }
.qltp-addf { display: flex; gap: 6px; padding: 4px 0; }
.qltp-addf input { flex: 1; min-width: 0; min-height: 44px; padding: 0 12px; border: 0; border-radius: var(--ql-r-2, 12px); background: var(--ql-surface-1, #faf9f6); box-shadow: inset 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)); font: inherit; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text, #111110); }
.qltp-addf button { min-height: 44px; padding: 0 16px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font-size: var(--ql-t-13, .8125rem); font-weight: 600; }
@container (max-width: 860px) {
  .qltp-app { grid-template-columns: minmax(0, 1fr); min-height: 0; overflow: visible; }
  .qltp-main { padding: 24px 16px 8px; }
  .qltp-chart { flex: none; height: 300px; min-height: 0; }
  .qltp-side { overflow: visible; border-left: 0; border-top: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); border-radius: 0 0 calc(var(--ql-r-4, 24px) + 4px) calc(var(--ql-r-4, 24px) + 4px); padding: 12px 8px; }
}
@media (prefers-reduced-motion: reduce) {
  .qltp-root *, .qltp-root *::before, .qltp-root *::after { animation: none !important; transition: none !important; }
}
`;
