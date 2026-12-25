import { useEffect, useRef, useState } from "react";

export type CalendarMonthProps = {
  year: number;
  /** 0 to 11. */
  month: number;
  /** Day results in R, keyed "YYYY-MM-DD". */
  results?: Record<string, number>;
  /** Today as "YYYY-MM-DD". Gets a ring. */
  today?: string;
  /** Show a total for each week. */
  weekTotals?: boolean;
  /** 0 = Sunday first, 1 = Monday first. */
  weekStart?: 0 | 1;
  onSelectDay?: (date: string) => void;
  onMonthChange?: (year: number, month: number) => void;
  /** Quiet skeleton in place of the days. No day is shown as empty while loading. */
  loading?: boolean;
  /** Shows "Could not load" in place of the days. A failed read is not an empty month. */
  error?: boolean;
  /** Adds a "Try again" button to the error state. */
  onRetry?: () => void;
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const css = `
.calendar-month-root { container-type: inline-size; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); background: var(--ql-surface-1, #faf9f6); background-image: var(--ql-sheen, none); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); padding: 20px; width: 100%; max-width: 760px; box-sizing: border-box; min-width: 0; }
.calendar-month-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.calendar-month-title { margin: 0; font: 600 var(--ql-t-20, 1.25rem) / 1.2 var(--ql-font-display, sans-serif); letter-spacing: -0.015em; }
.calendar-month-nav { display: flex; gap: 8px; }
.calendar-month-btn { width: 44px; height: 44px; display: grid; place-items: center; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-2, #eeede8); color: var(--ql-text, #111110); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); cursor: pointer; transition: scale var(--ql-m-press, 150ms) ease-out, box-shadow var(--ql-m-fast, 160ms) ease-out; }
.calendar-month-btn:hover { box-shadow: var(--ql-ring-hover, 0 0 0 1px rgba(17,17,16,.18)); }
.calendar-month-btn:active { scale: 0.97; }
.calendar-month-btn:focus-visible, .calendar-month-day:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
.calendar-month-scroll { overflow-x: auto; overflow-y: hidden; padding: 3px; margin: -3px; overscroll-behavior-x: contain; }
.calendar-month-cells { display: grid; gap: 4px; grid-template-columns: repeat(7, minmax(44px, 1fr)); }
.calendar-month-cells[data-wk="true"] { grid-template-columns: repeat(7, minmax(44px, 1fr)) minmax(48px, 1.15fr); }
.calendar-month-skel { min-height: 64px; border-radius: var(--ql-r-2, 12px); background: var(--ql-surface-2, #eeede8); opacity: 0.7; animation: calendar-month-pulse 1.6s ease-in-out infinite; }
.calendar-month-msg { display: grid; justify-items: center; align-content: center; gap: 12px; min-height: 240px; padding: 16px; border-radius: var(--ql-r-2, 12px); background: var(--ql-surface-2, #eeede8); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); color: var(--ql-text-2, #4a4944); font-size: var(--ql-t-14, .875rem); text-align: center; }
.calendar-month-retry { min-height: 44px; min-width: 44px; padding: 0 18px; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font: 600 var(--ql-t-13, .8125rem) var(--ql-font, sans-serif); cursor: pointer; }
.calendar-month-retry:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
.calendar-month-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@keyframes calendar-month-pulse { 0%, 100% { opacity: 0.45; } 50% { opacity: 0.8; } }
.calendar-month-dow { padding: 0 0 6px; text-align: center; font-size: var(--ql-t-12, .75rem); font-weight: 500; color: var(--ql-text-2, #6d6b64); }
.calendar-month-gap { min-height: 44px; }
.calendar-month-day { position: relative; min-height: 64px; min-width: 0; padding: 8px; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; border: 0; border-radius: var(--ql-r-2, 12px); background: var(--ql-surface-2, #eeede8); color: var(--ql-text, #111110); font: inherit; text-align: left; cursor: pointer; transition: scale var(--ql-m-press, 150ms) ease-out, box-shadow var(--ql-m-fast, 160ms) ease-out; }
.calendar-month-day:hover { box-shadow: var(--ql-ring-hover, 0 0 0 1px rgba(17,17,16,.18)); }
.calendar-month-day:active { scale: 0.97; }
.calendar-month-day[data-tone="up"] { background: var(--ql-up-wash, rgba(11,110,77,.09)); }
.calendar-month-day[data-tone="down"] { background: var(--ql-down-wash, rgba(179,38,30,.08)); }
.calendar-month-day[data-today="true"] { box-shadow: 0 0 0 2px var(--ql-text, #111110); }
.calendar-month-day[data-empty="true"] { background: transparent; box-shadow: inset 0 0 0 1px var(--ql-hairline, rgba(17,17,16,.1)); }
.calendar-month-day[data-today="true"][data-empty="true"] { box-shadow: 0 0 0 2px var(--ql-text, #111110); }
.calendar-month-num { font-size: var(--ql-t-12, .75rem); font-weight: 500; color: var(--ql-text-2, #4a4944); font-variant-numeric: tabular-nums; }
.calendar-month-res { align-self: flex-end; max-width: 100%; overflow: hidden; font: 600 var(--ql-t-13, .8125rem) / 1 var(--ql-font-display, sans-serif); letter-spacing: -0.02em; font-variant-numeric: tabular-nums; white-space: nowrap; }
.calendar-month-res[data-tone="up"] { color: var(--ql-up, #0b6e4d); }
.calendar-month-res[data-tone="down"] { color: var(--ql-down, #b3261e); }
.calendar-month-res[data-tone="flat"] { color: var(--ql-text-2, #4a4944); }
.calendar-month-wk { min-height: 64px; display: flex; flex-direction: column; justify-content: center; align-items: flex-end; gap: 4px; padding: 8px; font-variant-numeric: tabular-nums; }
.calendar-month-wk small { font-size: var(--ql-t-11, .6875rem); color: var(--ql-text-2, #6d6b64); }
.calendar-month-wk strong { font: 600 var(--ql-t-14, .875rem) / 1 var(--ql-font-display, sans-serif); letter-spacing: -0.02em; white-space: nowrap; }
.calendar-month-wk strong[data-tone="up"] { color: var(--ql-up, #0b6e4d); }
.calendar-month-wk strong[data-tone="down"] { color: var(--ql-down, #b3261e); }
.calendar-month-wk strong[data-tone="flat"] { color: var(--ql-text-2, #4a4944); }
@container (max-width: 520px) {
  .calendar-month-root { padding: 14px; border-radius: var(--ql-r-3, 16px); }
  .calendar-month-cells { gap: 3px; }
  .calendar-month-day { min-height: 52px; padding: 5px 3px; border-radius: var(--ql-r-1, 8px); }
  .calendar-month-num { font-size: var(--ql-t-11, .6875rem); }
  .calendar-month-res { font-size: 0.625rem; letter-spacing: -0.04em; }
  .calendar-month-skel { min-height: 52px; border-radius: var(--ql-r-1, 8px); }
  .calendar-month-wk { min-height: 52px; padding: 5px 2px; }
  .calendar-month-wk small { display: none; }
  .calendar-month-wk strong { font-size: var(--ql-t-11, .6875rem); }
  .calendar-month-dow { font-size: var(--ql-t-11, .6875rem); }
}
@media (prefers-reduced-motion: reduce) { .calendar-month-btn, .calendar-month-day { transition: none; } .calendar-month-skel { animation: none; } .calendar-month-btn:active, .calendar-month-day:active { scale: 1; } }
`;

const p2 = (n: number) => (n < 10 ? "0" + n : String(n));
/** Date keys come from y/m/d numbers only. No string parsing, no time zone. */
export const dateKey = (y: number, m: number, d: number) => `${y}-${p2(m + 1)}-${p2(d)}`;
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const weekdayOf = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).getUTCDay();
/** Move by whole days with pure date math. */
const shift = (y: number, m: number, d: number, by: number) => {
  const t = new Date(Date.UTC(y, m, d + by));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() };
};
/** Tone follows the value as displayed: -0.04 rounds to 0.0 and is neutral. */
const tone = (n: number) => (Number(Math.abs(n).toFixed(1)) === 0 ? "flat" : n > 0 ? "up" : "down");
export function fmtR(n: number): string {
  const body = Math.abs(n).toFixed(1);
  if (Number(body) === 0) return "0.0R";
  return `${n < 0 ? "-" : "+"}${body}R`;
}
/** Short form for the cell so +123.4R never spills: 100 and up drop the decimal, 1000 and up use k. */
function fmtShort(n: number): string {
  const a = Math.abs(n);
  if (a < 99.95) return fmtR(n);
  const sign = n < 0 ? "-" : "+";
  return a >= 1000 ? `${sign}${(a / 1000).toFixed(1)}kR` : `${sign}${Math.round(a)}R`;
}

const Chevron = ({ dir }: { dir: "l" | "r" }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d={dir === "l" ? "M10 3.5 5.5 8l4.5 4.5" : "M6 3.5 10.5 8 6 12.5"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export default function CalendarMonth({ year, month, results = {}, today, weekTotals = true, weekStart = 1, onSelectDay, onMonthChange, loading = false, error = false, onRetry }: CalendarMonthProps) {
  const [view, setView] = useState({ y: year, m: month });
  useEffect(() => { setView({ y: year, m: month }); }, [year, month]);
  const { y, m } = view;
  const total = daysIn(y, m);
  const todayInView = today === undefined ? 0 : (() => { const t = today.split("-").map(Number); return t[0] === y && t[1] - 1 === m ? t[2] : 0; })();
  const [focusDay, setFocusDay] = useState<number>(todayInView || 1);
  const pending = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pending.current !== null) {
      const d = pending.current;
      pending.current = null;
      setFocusDay(d);
      requestAnimationFrame(() => rootRef.current?.querySelector<HTMLButtonElement>(`[data-day="${d}"]`)?.focus());
    } else {
      setFocusDay(todayInView || 1);
    }
  }, [y, m]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (by: number, focus?: number) => {
    const t = shift(y, m, 1, 0);
    const next = new Date(Date.UTC(t.y, t.m + by, 1));
    const ny = next.getUTCFullYear(), nm = next.getUTCMonth();
    if (focus !== undefined) pending.current = focus;
    setView({ y: ny, m: nm });
    onMonthChange?.(ny, nm);
  };

  const onKey = (e: React.KeyboardEvent, d: number) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" ? 7 : e.key === "ArrowUp" ? -7 : 0;
    if (!by && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    if (e.key === "Home") { setFocusDay(1); rootRef.current?.querySelector<HTMLButtonElement>('[data-day="1"]')?.focus(); return; }
    if (e.key === "End") { setFocusDay(total); rootRef.current?.querySelector<HTMLButtonElement>(`[data-day="${total}"]`)?.focus(); return; }
    const t = shift(y, m, d, by);
    if (t.y === y && t.m === m) {
      setFocusDay(t.d);
      rootRef.current?.querySelector<HTMLButtonElement>(`[data-day="${t.d}"]`)?.focus();
    } else {
      go(by > 0 ? 1 : -1, t.d);
    }
  };

  const lead = (weekdayOf(y, m, 1) - weekStart + 7) % 7;
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const heads = Array.from({ length: 7 }, (_, i) => DAYS[(i + weekStart) % 7]);
  const title = `${MONTHS[m] ?? ""} ${y}`;

  return (
    <section className="calendar-month-root" ref={rootRef} aria-label={title}>
      <style>{css}</style>
      <div className="calendar-month-head">
        <h3 className="calendar-month-title" aria-live="polite">{title}</h3>
        <div className="calendar-month-nav">
          <button type="button" className="calendar-month-btn" aria-label="Previous month" onClick={() => go(-1)}><Chevron dir="l" /></button>
          <button type="button" className="calendar-month-btn" aria-label="Next month" onClick={() => go(1)}><Chevron dir="r" /></button>
        </div>
      </div>
      {error ? (
        <div className="calendar-month-msg" role="alert">
          <span>Could not load</span>
          {onRetry ? <button type="button" className="calendar-month-retry" onClick={onRetry}>Try again</button> : null}
        </div>
      ) : (
      <div className="calendar-month-scroll" aria-busy={loading || undefined}>
      {loading ? <span className="calendar-month-sr" role="status">Loading</span> : null}
      <div className="calendar-month-cells" data-wk={weekTotals} role="group" aria-label={title}>
        {heads.map((h) => (<div className="calendar-month-dow" key={h}>{h}</div>))}
        {weekTotals && <div className="calendar-month-dow" style={{ textAlign: "right", paddingRight: 8 }}>Week</div>}
        {weeks.map((wk, wi) => {
          const vals = wk.map((d) => (d ? results[dateKey(y, m, d)] : undefined)).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
          const sum = vals.reduce((a, b) => a + b, 0);
          return [
            ...wk.map((d, di) => {
              if (!d) return <div className="calendar-month-gap" key={`g${wi}-${di}`} />;
              if (loading) return <div className="calendar-month-skel" aria-hidden="true" key={`s${wi}-${di}`} />;
              const key = dateKey(y, m, d);
              const r = results[key];
              const has = typeof r === "number" && Number.isFinite(r);
              const label = `${DAYS[weekdayOf(y, m, d)]} ${d} ${MONTHS[m]} ${y}, ${has ? fmtR(r) : "no result"}`;
              return (
                  <button
                    key={key}
                    type="button"
                    className="calendar-month-day"
                    data-day={d}
                    data-tone={has ? tone(r) : undefined}
                    data-empty={!has}
                    data-today={key === today}
                    aria-current={key === today ? "date" : undefined}
                    aria-label={label}
                    tabIndex={d === focusDay ? 0 : -1}
                    onFocus={() => setFocusDay(d)}
                    onKeyDown={(e) => onKey(e, d)}
                    onClick={() => onSelectDay?.(key)}
                  >
                    <span className="calendar-month-num">{d}</span>
                    {has && <span className="calendar-month-res" data-tone={tone(r)}>{fmtShort(r)}</span>}
                  </button>
              );
            }),
            weekTotals && (
              <div className="calendar-month-wk" key={`w${wi}`}>
                {!loading && vals.length > 0 && (<><small>Wk {wi + 1}</small><strong data-tone={tone(sum)}>{fmtShort(sum)}</strong></>)}
              </div>
            ),
          ];
        })}
      </div>
      </div>
      )}
    </section>
  );
}

export function Demo() {
  const results: Record<string, number> = {
    "2026-12-01": 1.4, "2026-12-02": -0.8, "2026-12-03": 0.6, "2026-12-04": 2.1,
    "2026-12-07": -1.2, "2026-12-08": 0.9, "2026-12-09": 3.1, "2026-12-10": -0.4, "2026-12-11": 0,
    "2026-12-14": 1.1, "2026-12-15": 0.5, "2026-12-16": -1.8, "2026-12-17": 1.7, "2026-12-18": 0.8,
    "2026-12-21": -0.6, "2026-12-22": 1.3, "2026-12-23": 0.7,
  };
  return <CalendarMonth year={2026} month={11} results={results} today="2026-12-24" />;
}
