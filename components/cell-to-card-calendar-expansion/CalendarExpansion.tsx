// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

export type Trade = { sym: string; setup: string; r: number };
export type DayResult = { trades: Trade[]; note?: string };
export type Month = { label: string; startOffset: number; days: number; results: Record<number, DayResult> };

export type CalendarExpansionProps = {
  months?: Month[];                                   // startOffset = empty cells before day 1 (Monday first)
  defaultMonth?: number;
  onOpenDay?: (month: string, day: number) => void;
  onCloseDay?: (month: string, day: number) => void;
  className?: string;
  style?: CSSProperties;
};

/* R is the only unit here. Sums use tenths so 0.1 + 0.2 never shows 0.30000000000000004. */
const tenths = (n: number) => Math.round(n * 10);
export const sumR = (trades: Trade[]) => trades.reduce((a, t) => a + tenths(t.r), 0) / 10;
export const fmtR = (n: number) => {
  const v = Math.round(n * 10) / 10 + 0; // + 0 turns -0 into 0
  const abs = Math.abs(v), s = Number.isInteger(abs) ? String(abs) : abs.toFixed(1);
  return `${v > 0 ? "+" : v < 0 ? "\u2212" : ""}${s}R`;
};
const tone = (n: number) => (tenths(n) > 0 ? "up" : tenths(n) < 0 ? "down" : "flat");
const hasTrades = (d?: DayResult): d is DayResult => !!d && d.trades.length > 0;
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/* Made-up demo months: a small seeded generator, so nothing here is a real result. */
const SETUPS = ["Opening range break", "Pullback to VWAP", "Failed breakout", "Range fade"];
const RS = [-1, -1, -1, -0.5, -0.5, -1.5, -0.4, 0.5, 0.8, 1.2, 2, 1.5];
const NOTES = ["Waited for the retest. Risk stayed at 1R.", "Chased once, then stopped. Review the second entry.", "Followed the plan. Left the last 30 minutes alone.", "Size was right, patience was not."];
function demoMonth(label: string, startOffset: number, days: number, seed: number): Month {
  let s = seed; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const results: Record<number, DayResult> = {};
  for (let d = 1; d <= days; d++) {
    if ((startOffset + d - 1) % 7 > 4 || rnd() < 0.22) continue; // weekends closed, some weekdays skipped
    const n = 1 + Math.floor(rnd() * 3);
    results[d] = { note: NOTES[Math.floor(rnd() * NOTES.length)], trades: Array.from({ length: n }, () => ({ sym: rnd() < 0.6 ? "ES" : "NQ", setup: SETUPS[Math.floor(rnd() * SETUPS.length)], r: RS[Math.floor(rnd() * RS.length)] })) };
  }
  return { label, startOffset, days, results };
}
const DEMO_MONTHS: Month[] = [demoMonth("Oct", 3, 31, 7), demoMonth("Nov", 6, 30, 21), demoMonth("Dec", 1, 31, 5)];

const useIso = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function CalendarExpansion({ months = DEMO_MONTHS, defaultMonth = 2, onOpenDay, onCloseDay, className, style }: CalendarExpansionProps = {}) {
  const [mi, setMi] = useState(Math.min(defaultMonth, months.length - 1));
  const [open, setOpen] = useState<number | null>(null);
  const [phase, setPhase] = useState<"" | "in" | "out">("");
  const root = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const from = useRef<HTMLElement | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false); // one open or close at a time: a second tap does nothing
  const m = months[mi], cur = open != null ? m.results[open] : undefined;

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const rel = (el: HTMLElement) => { const r = root.current!.getBoundingClientRect(), b = el.getBoundingClientRect(); return { left: b.left - r.left, top: b.top - r.top, width: b.width, height: b.height }; };
  const put = (b: { left: number; top: number; width: number; height: number }) => { const c = card.current!; c.style.left = b.left + "px"; c.style.top = b.top + "px"; c.style.width = b.width + "px"; c.style.height = b.height + "px"; };
  const target = () => {
    const r = root.current!.getBoundingClientRect(), w = Math.min(360, r.width - 32);
    inner.current!.style.width = w + "px";
    const h = inner.current!.offsetHeight;
    return { left: (r.width - w) / 2, top: Math.max(12, (r.height - h) / 2), width: w, height: h };
  };

  // FLIP: place the card exactly on the cell (no transition), then let it grow to the centre.
  useIso(() => {
    if (open == null || phase !== "" || !from.current) return;
    const c = card.current!; c.style.transition = "none"; put(rel(from.current)); void c.offsetWidth;
    const id = requestAnimationFrame(() => { c.style.transition = ""; put(target()); setPhase("in"); closeBtn.current?.focus({ preventScroll: true }); });
    return () => cancelAnimationFrame(id);
  }, [open, phase]);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const openDay = (el: HTMLElement, day: number) => {
    if (busy.current) return; busy.current = true;
    from.current = el; setPhase(""); setOpen(day); onOpenDay?.(m.label, day);
    timer.current = setTimeout(() => { busy.current = false; }, 400);
  };
  const close = () => {
    if (open == null || phase === "out") return;
    if (timer.current) clearTimeout(timer.current);
    const day = open, cell = from.current; busy.current = true; setPhase("out");
    if (cell && cell.isConnected) put(rel(cell));
    timer.current = setTimeout(() => { setOpen(null); setPhase(""); busy.current = false; cell?.focus({ preventScroll: true }); onCloseDay?.(m.label, day); }, 420);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (open != null) { if (e.key === "Escape") { e.stopPropagation(); close(); } else if (e.key === "Tab") { e.preventDefault(); closeBtn.current?.focus(); } return; }
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && (e.target as HTMLElement).getAttribute("role") === "tab") {
      const n = (mi + (e.key === "ArrowRight" ? 1 : -1) + months.length) % months.length; setMi(n);
      requestAnimationFrame(() => root.current?.querySelectorAll<HTMLElement>('[role="tab"]')[n]?.focus());
    }
  };

  const traded = Object.values(m.results).filter(hasTrades);
  const total = traded.reduce((a, d) => a + tenths(sumR(d.trades)), 0) / 10;
  const green = traded.filter((d) => tenths(sumR(d.trades)) > 0).length, red = traded.filter((d) => tenths(sumR(d.trades)) < 0).length;
  const cells = m.startOffset + m.days > 35 ? 42 : 35;

  return (
    <div ref={root} className={"qlcx-root" + (className ? " " + className : "")} style={style} onKeyDown={onKey}>
      <style>{CSS}</style>
      <div className="qlcx-top">
        <div className="qlcx-sum">
          <span className="qlcx-k">{m.label} total</span>
          <b className={"qlcx-big qlcx-" + tone(total)}>{fmtR(total)}</b>
        </div>
        <div className="qlcx-tabs" role="tablist" aria-label="Month" style={{ "--n": months.length } as CSSProperties}>
          <span className="qlcx-thumb" style={{ transform: `translateX(${mi * 100}%)` }} />
          {months.map((x, i) => <button key={x.label} type="button" role="tab" aria-selected={i === mi} tabIndex={i === mi ? 0 : -1} className="qlcx-tab" onClick={() => setMi(i)}>{x.label}</button>)}
        </div>
      </div>
      <p className="qlcx-meta">{traded.length} trading days, {green} up, {red} down, {Math.max(0, traded.length - green - red)} flat. All figures in R.</p>

      <div className="qlcx-dow" aria-hidden="true">{DOW.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="qlcx-grid" key={mi}>
        {Array.from({ length: cells }, (_, i) => {
          const day = i - m.startOffset + 1, inMonth = day >= 1 && day <= m.days;
          if (!inMonth) return <div key={i} className="qlcx-cell qlcx-void" />;
          const weekend = i % 7 > 4, d = m.results[day], t = hasTrades(d), r = t ? sumR(d.trades) : 0;
          if (weekend) return <div key={i} className="qlcx-cell qlcx-closed"><span className="qlcx-n">{day}</span></div>;
          return (
            <button key={i} type="button" data-day={day} style={{ "--i": i } as CSSProperties} className={"qlcx-cell qlcx-day qlcx-w-" + (t ? tone(r) : "none")}
              aria-label={`${DOW[i % 7]} ${m.label} ${day}: ${t ? fmtR(r) + " from " + d.trades.length + (d.trades.length === 1 ? " trade" : " trades") : "no trades"}`}
              onClick={(e) => openDay(e.currentTarget, day)}>
              <span className="qlcx-n">{day}</span>
              {t ? <span className={"qlcx-r qlcx-" + tone(r)}>{fmtR(r)}</span> : <span className="qlcx-nt">no trades</span>}
            </button>
          );
        })}
      </div>

      <div className={"qlcx-veil" + (phase === "in" ? " qlcx-on" : "")} onClick={close} />
      {open != null && (
        <div ref={card} className={"qlcx-card" + (phase === "in" ? " qlcx-on" : "")} role="dialog" aria-modal="true" aria-label={`${m.label} ${open}`}>
          <div ref={inner} className="qlcx-in">
            <div className="qlcx-hd">
              <span className="qlcx-date">{DOW[(m.startOffset + open - 1) % 7]} {open} {m.label}</span>
              <button ref={closeBtn} type="button" className="qlcx-x" aria-label="Close" onClick={close}><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>
            </div>
            {hasTrades(cur) ? <>
              <b className={"qlcx-huge qlcx-" + tone(sumR(cur.trades))}>{fmtR(sumR(cur.trades))}</b>
              <span className="qlcx-k">{cur.trades.length} {cur.trades.length === 1 ? "trade" : "trades"}</span>
              <ul className="qlcx-list">
                {cur.trades.map((t, i) => <li key={i}><span><b>{t.sym}</b> {t.setup}</span><span className={"qlcx-" + tone(t.r)}>{fmtR(t.r)}</span></li>)}
                <li className="qlcx-tot"><span>Day total</span><span className={"qlcx-" + tone(sumR(cur.trades))}>{fmtR(sumR(cur.trades))}</span></li>
              </ul>
              {cur.note && <p className="qlcx-note">{cur.note}</p>}
            </> : <>
              <b className="qlcx-huge">No trades</b>
              <p className="qlcx-note">Nothing was taken. This day is left out of the up and down counts.</p>
            </>}
          </div>
        </div>
      )}
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box" }}>
      <CalendarExpansion style={{ width: "min(660px,100%)" }} />
    </div>
  );
}

const CSS = `
.qlcx-root{position:relative;box-sizing:border-box;width:100%;overflow:hidden;padding:22px 20px 20px;font-family:var(--ql-font,system-ui,sans-serif);color:var(--ql-text,#111110);background:var(--ql-surface-1,#faf9f6);border-radius:var(--ql-r-4,28px);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.08)),var(--ql-lift,0 1px 2px rgba(17,17,16,.06),0 18px 40px -18px rgba(17,17,16,.25))}
.qlcx-root *{box-sizing:border-box}
.qlcx-top{display:flex;align-items:flex-end;justify-content:space-between;gap:14px;flex-wrap:wrap}
.qlcx-sum{display:flex;flex-direction:column;gap:4px}
.qlcx-k{font-size:var(--ql-t-12,.75rem);color:var(--ql-text-3,#6d6b64)}
.qlcx-big{font-family:var(--ql-font-display,inherit);font-size:var(--ql-t-40,2.5rem);line-height:1;letter-spacing:-.02em;font-weight:600;font-variant-numeric:tabular-nums}
.qlcx-up{color:var(--ql-up,#0b6e4d)}.qlcx-down{color:var(--ql-down,#b3261e)}.qlcx-flat{color:var(--ql-text-2,#4a4944)}
.qlcx-tabs{position:relative;display:grid;grid-template-columns:repeat(var(--n),minmax(56px,1fr));padding:3px;border-radius:var(--ql-r-pill,999px);background:var(--ql-surface-2,#eeede8)}
.qlcx-thumb{position:absolute;top:3px;bottom:3px;left:3px;width:calc((100% - 6px) / var(--n));border-radius:var(--ql-r-pill,999px);background:var(--ql-surface-1,#faf9f6);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.08)),0 1px 3px rgba(17,17,16,.12);transition:transform var(--ql-m-move,320ms) cubic-bezier(.22,1,.36,1)}
.qlcx-tab{position:relative;z-index:1;min-height:44px;border:0;background:none;font:inherit;font-size:var(--ql-t-13,.8125rem);font-weight:500;color:var(--ql-text-3,#6d6b64);border-radius:var(--ql-r-pill,999px);cursor:pointer;transition:color var(--ql-m-fast,160ms)}
.qlcx-tab[aria-selected=true]{color:var(--ql-text,#111110)}
.qlcx-meta{margin:12px 0 14px;font-size:var(--ql-t-12,.75rem);color:var(--ql-text-3,#6d6b64)}
.qlcx-dow,.qlcx-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
.qlcx-dow span{text-align:center;font-size:var(--ql-t-11,.6875rem);color:var(--ql-text-3,#6d6b64);padding-bottom:6px}
.qlcx-cell{position:relative;min-height:44px;aspect-ratio:1/.92;border-radius:14px;padding:0;border:0;display:block;text-align:left;font:inherit;color:inherit;animation:qlcx-in 500ms cubic-bezier(.22,1,.36,1) backwards;animation-delay:calc(var(--i,0) * 8ms)}
@keyframes qlcx-in{from{opacity:0;transform:translateY(5px)}}
.qlcx-void{visibility:hidden}
.qlcx-closed{opacity:.5}
.qlcx-n{position:absolute;top:7px;left:8px;font-size:var(--ql-t-12,.75rem);color:var(--ql-text-2,#4a4944);font-variant-numeric:tabular-nums}
.qlcx-day{cursor:pointer;background:var(--ql-surface-2,#eeede8);transition:transform var(--ql-m-press,150ms) cubic-bezier(.34,1.4,.5,1),background var(--ql-m-fast,160ms)}
.qlcx-w-up{background:var(--ql-up-wash,rgba(11,110,77,.1))}.qlcx-w-down{background:var(--ql-down-wash,rgba(179,38,30,.1))}
.qlcx-w-none{background:transparent;box-shadow:inset 0 0 0 1px var(--ql-hairline,rgba(17,17,16,.08))}
@media (hover:hover){.qlcx-day:hover{transform:translateY(-2px);box-shadow:inset 0 0 0 1px var(--ql-hairline-strong,rgba(17,17,16,.2)),0 6px 14px -8px rgba(17,17,16,.3)}}
.qlcx-day:active{transform:scale(.95)}
.qlcx-r{position:absolute;left:8px;right:4px;bottom:7px;font-size:var(--ql-t-13,.8125rem);font-weight:600;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.qlcx-nt{position:absolute;left:8px;right:4px;bottom:7px;font-size:var(--ql-t-11,.6875rem);line-height:1.1;color:var(--ql-text-3,#6d6b64)}
.qlcx-veil{position:absolute;inset:0;z-index:4;opacity:0;pointer-events:none;background:color-mix(in srgb,var(--ql-surface-1,#faf9f6) 62%,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);transition:opacity var(--ql-m-move,320ms) ease}
.qlcx-veil.qlcx-on{opacity:1;pointer-events:auto}
.qlcx-card{position:absolute;z-index:5;overflow:hidden;border-radius:14px;background:var(--ql-surface-1,#faf9f6);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.08)),0 2px 6px rgba(17,17,16,.1),0 28px 60px -20px rgba(17,17,16,.45);transition:left .56s cubic-bezier(.22,1,.36,1),top .56s cubic-bezier(.22,1,.36,1),width .56s cubic-bezier(.22,1,.36,1),height .56s cubic-bezier(.22,1,.36,1),border-radius .56s ease}
.qlcx-card.qlcx-on{border-radius:24px}
.qlcx-in{padding:16px 18px 18px;display:flex;flex-direction:column;gap:6px;opacity:0;transform:translateY(6px);transition:opacity 200ms ease,transform 200ms ease}
.qlcx-card.qlcx-on .qlcx-in{opacity:1;transform:none;transition:opacity 340ms ease 160ms,transform 480ms cubic-bezier(.22,1,.36,1) 160ms}
.qlcx-hd{display:flex;align-items:center;justify-content:space-between;min-height:44px}
.qlcx-date{font-size:var(--ql-t-13,.8125rem);font-weight:500;color:var(--ql-text-2,#4a4944)}
.qlcx-x{width:44px;height:44px;margin:-6px -8px -6px 0;display:grid;place-items:center;border:0;border-radius:50%;background:none;color:var(--ql-text-3,#6d6b64);cursor:pointer;transition:transform var(--ql-m-move,320ms) ease,color var(--ql-m-fast,160ms)}
.qlcx-x path{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round}
@media (hover:hover){.qlcx-x:hover{color:var(--ql-text,#111110);transform:rotate(90deg)}}
.qlcx-huge{font-family:var(--ql-font-display,inherit);font-size:var(--ql-t-40,2.5rem);line-height:1.05;letter-spacing:-.02em;font-weight:600;font-variant-numeric:tabular-nums}
.qlcx-list{list-style:none;margin:10px 0 0;padding:0;font-size:var(--ql-t-13,.8125rem)}
.qlcx-list li{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--ql-hairline,rgba(17,17,16,.08));font-variant-numeric:tabular-nums}
.qlcx-list li span:last-child{font-weight:600}
.qlcx-tot{font-weight:600}
.qlcx-note{margin:8px 0 0;font-size:var(--ql-t-13,.8125rem);line-height:1.5;color:var(--ql-text-2,#4a4944)}
.qlcx-root button:focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:2px}
@media (max-width:480px){.qlcx-root{padding:16px 10px 12px}.qlcx-big{font-size:var(--ql-t-28,1.75rem)}.qlcx-grid,.qlcx-dow{gap:3px}.qlcx-n{top:5px;left:5px}.qlcx-r{left:5px;font-size:var(--ql-t-11,.6875rem)}.qlcx-nt{left:5px;font-size:.5625rem}.qlcx-cell{border-radius:10px}}
@media (prefers-reduced-motion:reduce){.qlcx-root *,.qlcx-root *::before{animation:none!important;transition:none!important}}
`;
