// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent as RMouseEvent, type ReactNode } from "react";

export type PlanItem = {
  id: string;
  /** "HH:MM", shown as given. */
  time: string;
  category: string;
  text: string;
  /** A ghost row, for example a line captured from a voice note and not yet confirmed. */
  faded?: boolean;
  /** Show the small action button on this row (opens the day picker). */
  action?: boolean;
};
/** ISO dates, "YYYY-MM-DD". */
export type PlanRange = { start: string; end: string | null };

export type DayPlannerProps = {
  date?: string;
  title?: string;
  /** First entry means "all". */
  filters?: string[];
  items?: PlanItem[];
  defaultActiveId?: string;
  actionLabel?: string;
  /** Seconds already played, total length, and whether it plays on mount. Visual demo only, no audio. */
  voiceStart?: number;
  voiceLength?: number;
  voicePlaying?: boolean;
  calendarTitle?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Month shown in the day picker, "YYYY-MM". */
  month?: string;
  /** Days of that month that get a small dot. */
  markedDays?: number[];
  className?: string;
  style?: CSSProperties;
  onBack?: () => void;
  onFilterChange?: (filter: string) => void;
  onItemClick?: (item: PlanItem) => void;
  onPlayChange?: (playing: boolean) => void;
  onSeek?: (seconds: number) => void;
  onDeleteVoice?: () => void;
  onSendVoice?: (seconds: number) => void;
  onCalendarOpen?: () => void;
  onConfirm?: (range: PlanRange) => void;
  onCancel?: () => void;
};

export const PLAN_ITEMS: PlanItem[] = [
  { id: "a", time: "07:45", category: "Prep", text: "Mark levels on ES and NQ" },
  { id: "b", time: "08:30", category: "Prep", text: "Read the news calendar" },
  { id: "c", time: "09:30", category: "Session", text: "Wait for the first 5 min bar" },
  { id: "d", time: "09:45", category: "Session", text: "Setup A only, max 2 trades" },
  { id: "e", time: "11:30", category: "Session", text: "From voice note: trim size on news", faded: true },
  { id: "f", time: "12:00", category: "Session", text: "Stop trading, midday chop" },
  { id: "g", time: "15:45", category: "Review", text: "Tag each trade and add a screenshot" },
  { id: "h", time: "16:30", category: "Review", text: "Write the daily review", action: true },
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SVG = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: 2, "aria-hidden": true } as const;
const Icon = ({ children, size = 18 }: { children: ReactNode; size?: number }) => <svg {...SVG} width={size} height={size}>{children}</svg>;
const BARS = Array.from({ length: 28 }, (_, i) => Math.round((5 + Math.abs(Math.sin(i * 1.7) * 9 + Math.cos(i * 0.6) * 4)) * 10) / 10);
const Wave = ({ muted }: { muted?: boolean }) => (
  <svg width="112" height="24" viewBox="0 0 112 24" fill="none" strokeWidth="2" strokeLinecap="round" aria-hidden="true"
    stroke={muted ? "color-mix(in srgb, var(--ql-text, #111110) 22%, transparent)" : "var(--ql-text, #111110)"}>
    {BARS.map((h, i) => <line key={i} x1={2 + i * 4} x2={2 + i * 4} y1={12 - h / 2} y2={12 + h / 2} />)}
  </svg>
);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const reduced = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function DayPlanner({
  date = "Mon, Dec 28", title = "Today's plan", filters = ["All", "Prep", "Session", "Review"], items = PLAN_ITEMS,
  defaultActiveId = "d", actionLabel = "Repeat", voiceStart = 4, voiceLength = 24, voicePlaying = true,
  calendarTitle = "Repeat this plan", confirmLabel = "Confirm", cancelLabel = "Cancel", month = "2026-12", markedDays = [30],
  className, style, onBack, onFilterChange, onItemClick, onPlayChange, onSeek, onDeleteVoice, onSendVoice, onCalendarOpen, onConfirm, onCancel,
}: DayPlannerProps) {
  const [filter, setFilter] = useState(filters[0] ?? "All");
  const [tick, setTick] = useState(0);
  const [activeId, setActiveId] = useState(defaultActiveId);
  const [pop, setPop] = useState(0);
  const [t, setT] = useState(Math.min(voiceStart, voiceLength));
  const [playing, setPlaying] = useState(voicePlaying);
  const [voice, setVoice] = useState<"on" | "out" | "gone">("on");
  const [sent, setSent] = useState(false);
  const [cal, setCal] = useState(false);
  const [ym, setYm] = useState<[number, number]>(() => { const [y, m] = month.split("-").map(Number); return [y, (m || 1) - 1]; });
  const [range, setRange] = useState<[number | null, number | null]>([null, null]);
  const sentRef = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const dialog = useRef<HTMLDivElement>(null);

  // voice clock: a visual demo, nothing is recorded or played
  useEffect(() => { if (reduced()) setPlaying(false); }, []);
  useEffect(() => {
    if (!playing || voice !== "on") return;
    const iv = window.setInterval(() => setT((x) => Math.min(voiceLength, x + 1)), 1000);
    return () => clearInterval(iv);
  }, [playing, voice, voiceLength]);
  useEffect(() => { if (t >= voiceLength && playing) { setPlaying(false); onPlayChange?.(false); } }, [t, voiceLength, playing, onPlayChange]);
  useEffect(() => {
    if (voice !== "out") return;
    const id = window.setTimeout(() => setVoice("gone"), reduced() ? 0 : 320);
    return () => clearTimeout(id);
  }, [voice]);

  const visible = items.filter((it) => filter === filters[0] || it.category === filter);
  const idx = visible.findIndex((it) => it.id === activeId);
  const stateOf = (i: number, it: PlanItem) => (idx >= 0 && i < idx ? "completed" : i === idx ? "active" : it.faded ? "faded" : "upcoming");
  const word = { completed: "Done", active: "Current", faded: "Draft", upcoming: "Upcoming" };

  const pickFilter = (f: string) => { if (f === filter) return; setFilter(f); setTick((n) => n + 1); onFilterChange?.(f); };
  const pickItem = (it: PlanItem) => { setActiveId(it.id); setPop((n) => n + 1); onItemClick?.(it); };
  const togglePlay = () => { const n = !playing; if (n && t >= voiceLength) setT(0); setPlaying(n); onPlayChange?.(n); };
  const seekTo = (s: number) => { const v = Math.min(voiceLength, Math.max(0, Math.round(s))); setT(v); onSeek?.(v); };
  const del = () => { if (voice !== "on") return; setVoice("out"); setPlaying(false); onDeleteVoice?.(); };
  const send = () => { if (sentRef.current || voice !== "on") return; sentRef.current = true; setSent(true); setPlaying(false); onSendVoice?.(t); };
  const wavePointer = (e: RMouseEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); seekTo(((e.clientX - r.left) / r.width) * voiceLength); };
  const waveKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (step) { e.preventDefault(); seekTo(t + step); }
    else if (e.key === "Home") { e.preventDefault(); seekTo(0); }
    else if (e.key === "End") { e.preventDefault(); seekTo(voiceLength); }
  };

  // day picker
  const [y, m] = ym;
  const startIdx = (new Date(y, m, 1).getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(startIdx).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const [ra, rb] = range, lo = ra === null ? null : rb === null ? ra : Math.min(ra, rb), hi = ra === null ? null : rb === null ? ra : Math.max(ra, rb);
  const openCal = (e: RMouseEvent<HTMLElement>) => { opener.current = e.currentTarget; setCal(true); onCalendarOpen?.(); };
  const closeCal = (ok: boolean) => {
    if (!cal) return;
    setCal(false);
    if (ok && lo !== null && hi !== null) onConfirm?.({ start: iso(y, m, lo), end: hi === lo ? null : iso(y, m, hi) });
    else if (!ok) onCancel?.();
    opener.current?.focus();
  };
  const go = (d: number) => { setYm(([yy, mm]) => { const n = mm + d; return n < 0 ? [yy - 1, 11] : n > 11 ? [yy + 1, 0] : [yy, n]; }); setRange([null, null]); };
  const pickDay = (d: number) => setRange(ra === null || rb !== null ? [d, null] : [ra, d]);
  useEffect(() => { if (cal) dialog.current?.querySelector<HTMLElement>("button")?.focus(); }, [cal]);
  const dialogKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); closeCal(false); return; }
    if (e.key !== "Tab") return;
    const f = Array.from(dialog.current?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? []);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  return (
    <div className={"qldp-root" + (className ? " " + className : "")} style={style}>
      <style>{CSS}</style>
      <div className="qldp-card">
        <div className="qldp-head">
          {onBack && <button type="button" className="qldp-icon" aria-label="Back" onClick={onBack}><Icon size={20}><path d="M19 12H5M12 19l-7-7 7-7" /></Icon></button>}
          <span className="qldp-date">{date}</span>
        </div>
        <h2 className="qldp-title">{title}</h2>
        <div className="qldp-filters" role="group" aria-label="Filter plan">
          {filters.map((f) => <button type="button" key={f} className="qldp-pill" aria-pressed={filter === f} onClick={() => pickFilter(f)}>{f}</button>)}
        </div>
        {visible.length === 0 ? <p className="qldp-empty">Nothing planned here yet.</p> : (
          <ul className="qldp-tl" key={tick}>
            {visible.map((it, i) => {
              const st = stateOf(i, it);
              const lead = st === "completed" && i < visible.length - 1 && stateOf(i + 1, visible[i + 1]) !== "completed";
              return (
                <li key={it.id} className={"qldp-item" + (lead ? " qldp-lead" : "")} style={{ animationDelay: `${i * 70}ms` }}>
                  <button type="button" className={"qldp-row qldp-" + st} aria-current={st === "active" ? "step" : undefined} onClick={() => pickItem(it)}>
                    <span className="qldp-time">{st === "active" && <i aria-hidden="true" />}{it.time}</span>
                    <span className="qldp-node" key={st === "active" ? pop : 0} aria-hidden="true">
                      {st === "completed" && <svg viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>}
                    </span>
                    <span className="qldp-text"><span className="qldp-vh">{word[st]}: </span>{it.text}</span>
                  </button>
                  {it.action && <button type="button" className="qldp-act" onClick={openCal}>{actionLabel}<Icon size={14}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></Icon></button>}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {voice !== "gone" && (
        <div className={"qldp-pill-bar" + (voice === "out" ? " qldp-out" : "")} role="group" aria-label="Voice note, visual demo without audio">
          <div className="qldp-clock"><i className={playing ? "qldp-live" : undefined} aria-hidden="true" /><span>{sent ? "Saved" : clock(t)}</span></div>
          <div className="qldp-wave" role="slider" tabIndex={0} aria-label="Position" aria-valuemin={0} aria-valuemax={voiceLength} aria-valuenow={t} aria-valuetext={`${clock(t)} of ${clock(voiceLength)}`}
            onClick={wavePointer} onKeyDown={waveKey}>
            <Wave muted />
            <div className="qldp-wave-on" style={{ clipPath: `inset(0 ${100 - (t / (voiceLength || 1)) * 100}% 0 0)` }}><Wave /></div>
          </div>
          <div className="qldp-acts">
            <button type="button" className="qldp-icon" aria-label="Delete voice note" disabled={voice !== "on"} onClick={del}><Icon size={16}><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></Icon></button>
            <button type="button" className="qldp-icon" aria-label={playing ? "Pause" : "Play"} disabled={sent} onClick={togglePlay}>
              {playing ? <Icon size={16}><path d="M9 6v12M15 6v12" /></Icon> : <Icon size={16}><path d="M7 4.5v15l12-7.5z" fill="currentColor" /></Icon>}
            </button>
            <button type="button" className="qldp-icon qldp-solid" aria-label={sent ? "Saved to plan" : "Save to plan"} disabled={sent} onClick={send}>
              {sent ? <Icon size={16}><path d="M20 6 9 17l-5-5" /></Icon> : <Icon size={16}><path d="M5 12l5 5L20 7" /></Icon>}
            </button>
          </div>
        </div>
      )}

      <div className={"qldp-ov" + (cal ? " qldp-show" : "")} aria-hidden={!cal} onMouseDown={(e) => { if (e.target === e.currentTarget) closeCal(false); }}>
        <div className="qldp-modal" role="dialog" aria-modal="true" aria-label={calendarTitle} ref={dialog} onKeyDown={dialogKey}>
          <div className="qldp-mh"><span>{calendarTitle}</span></div>
          <div className="qldp-nav">
            <button type="button" className="qldp-icon" aria-label="Previous month" tabIndex={cal ? 0 : -1} onClick={() => go(-1)}><Icon size={16}><path d="m15 18-6-6 6-6" /></Icon></button>
            <span aria-live="polite">{MONTHS[m]} {y}</span>
            <button type="button" className="qldp-icon" aria-label="Next month" tabIndex={cal ? 0 : -1} onClick={() => go(1)}><Icon size={16}><path d="m9 18 6-6-6-6" /></Icon></button>
          </div>
          <div className="qldp-dow" aria-hidden="true">{["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <span key={d}>{d}</span>)}</div>
          <div className="qldp-days">
            {cells.map((d, i) => d === null ? <span key={i} /> : (
              <button type="button" key={i} tabIndex={cal ? 0 : -1} aria-pressed={lo !== null && hi !== null && d >= lo && d <= hi}
                aria-label={`${MONTHS[m]} ${d}${markedDays.includes(d) ? ", marked" : ""}`}
                className={"qldp-day" + (lo !== null && hi !== null && d >= lo && d <= hi ? " qldp-sel" : "")} onClick={() => pickDay(d)}>
                {d}{markedDays.includes(d) && <i aria-hidden="true" />}
              </button>
            ))}
          </div>
          <div className="qldp-mf">
            <button type="button" className="qldp-btn qldp-primary" tabIndex={cal ? 0 : -1} disabled={lo === null} onClick={() => closeCal(true)}>{confirmLabel}</button>
            <button type="button" className="qldp-btn" tabIndex={cal ? 0 : -1} onClick={() => closeCal(false)}>{cancelLabel}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "48px 16px" }}>
      <div className="qldp-stage">
        <style>{`.qldp-stage { width: min(1040px, 100%); min-height: min(704px, calc(100vh - 96px)); display: grid; place-items: center; padding: 28px 12px; border-radius: 28px; box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); background: var(--ql-surface-2, #eeede8) radial-gradient(color-mix(in srgb, var(--ql-text, #111110) 16%, transparent) 1px, transparent 1px) 0 0 / 20px 20px; }`}</style>
        <DayPlanner onBack={() => {}} />
      </div>
    </div>
  );
}

const CSS = `
.qldp-root { position: relative; width: 100%; max-width: 380px; display: flex; flex-direction: column; gap: 12px; font-family: var(--ql-font, Inter, system-ui, sans-serif); color: var(--ql-text, #111110); -webkit-font-smoothing: antialiased; }
.qldp-root, .qldp-root * { box-sizing: border-box; }
:where(.qldp-root) button { font: inherit; color: inherit; cursor: pointer; border: 0; background: none; padding: 0; }
.qldp-root button:disabled { cursor: default; opacity: .45; }
.qldp-root :focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 2px; }
.qldp-card { padding: 12px 18px 20px; border-radius: var(--ql-r-4, 24px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
.qldp-head { display: flex; align-items: center; gap: 6px; min-height: 44px; margin-left: -10px; }
.qldp-date { font-size: var(--ql-t-13, .8125rem); font-weight: 500; color: var(--ql-text-3, #6d6b64); margin-left: 10px; }
.qldp-head .qldp-icon + .qldp-date { margin-left: 0; }
.qldp-title { margin: 6px 0 14px; font-family: var(--ql-font-display, inherit); font-size: var(--ql-t-28, 1.75rem); font-weight: 600; letter-spacing: -.02em; line-height: 1.1; }
.qldp-icon { width: 44px; height: 44px; border-radius: 50%; display: inline-grid; place-items: center; color: var(--ql-text-2, #4a4944); transition: background var(--ql-m-fast, 160ms), color var(--ql-m-fast, 160ms), transform var(--ql-m-press, 150ms); flex: none; }
.qldp-icon:hover:not(:disabled) { background: var(--ql-surface-2, #eeede8); color: var(--ql-text, #111110); }
.qldp-icon:active:not(:disabled) { transform: scale(.94); }
.qldp-solid { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.qldp-solid:hover:not(:disabled) { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); opacity: .88; }
.qldp-filters { display: flex; gap: 6px; margin: 0 -18px 12px; padding: 0 18px; overflow-x: auto; scrollbar-width: none; }
.qldp-filters::-webkit-scrollbar { display: none; }
.qldp-pill { min-height: 44px; padding: 0 16px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-2, #eeede8); color: var(--ql-text-2, #4a4944); font-size: var(--ql-t-13, .8125rem); font-weight: 500; white-space: nowrap; transition: background var(--ql-m-fast, 160ms), color var(--ql-m-fast, 160ms); }
.qldp-pill[aria-pressed="true"] { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.qldp-empty { margin: 24px 0; font-size: var(--ql-t-14, .875rem); color: var(--ql-text-3, #6d6b64); }
.qldp-tl { list-style: none; margin: 0; padding: 0; position: relative; }
.qldp-tl::before { content: ""; position: absolute; left: 67px; top: 22px; bottom: 22px; width: 1px; background: var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.qldp-item { position: relative; display: flex; align-items: flex-start; animation: qldp-up 480ms cubic-bezier(.16,1,.3,1) backwards; }
.qldp-lead::after { content: ""; position: absolute; left: 67px; top: 30px; bottom: -14px; width: 1px; background: repeating-linear-gradient(to bottom, var(--ql-text, #111110) 0 4px, transparent 4px 8px); }
.qldp-row { flex: 1; min-width: 0; min-height: 44px; display: grid; grid-template-columns: 48px 16px minmax(0, 1fr); gap: 12px; align-items: start; text-align: left; border-radius: var(--ql-r-2, 12px); padding: 0 8px 0 0; transition: background var(--ql-m-fast, 160ms); }
.qldp-row:hover { background: color-mix(in srgb, var(--ql-text, #111110) 4%, transparent); }
.qldp-time { padding-top: 12px; font-size: var(--ql-t-13, .8125rem); font-weight: 500; color: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; display: flex; align-items: center; white-space: nowrap; line-height: 20px; }
.qldp-time i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; margin-right: 4px; margin-left: -9px; }
.qldp-active .qldp-time { color: var(--ql-text, #111110); font-weight: 700; }
.qldp-faded .qldp-time { opacity: .6; }
.qldp-node { position: relative; z-index: 1; width: 16px; height: 16px; margin-top: 14px; border-radius: 50%; display: grid; place-items: center; background: var(--ql-surface-1, #faf9f6); box-shadow: inset 0 0 0 2px var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.qldp-completed .qldp-node { background: var(--ql-text, #111110); box-shadow: none; color: var(--ql-bg, #f3f2ee); }
.qldp-active .qldp-node { box-shadow: inset 0 0 0 2px var(--ql-text, #111110); animation: qldp-pop 300ms cubic-bezier(.34,1.56,.64,1); }
.qldp-faded .qldp-node { background: color-mix(in srgb, var(--ql-text, #111110) 16%, transparent); box-shadow: none; }
.qldp-text { padding: 12px 0; font-size: var(--ql-t-14, .875rem); font-weight: 500; line-height: 20px; color: var(--ql-text, #111110); }
.qldp-completed .qldp-text { color: var(--ql-text-3, #6d6b64); text-decoration: line-through; text-decoration-color: var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.qldp-faded .qldp-text { color: var(--ql-text-3, #6d6b64); font-style: italic; }
.qldp-vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.qldp-act { flex: none; min-height: 44px; padding: 0 12px; margin-left: 4px; display: inline-flex; align-items: center; gap: 6px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-2, #eeede8); font-size: var(--ql-t-12, .75rem); font-weight: 600; white-space: nowrap; align-self: center; }
.qldp-act:hover { background: var(--ql-surface-3, #e5e3dc); }
.qldp-pill-bar { display: flex; align-items: center; justify-content: space-between; gap: 4px; padding: 6px 8px 6px 18px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); animation: qldp-up 480ms cubic-bezier(.16,1,.3,1) 360ms backwards; }
.qldp-out { animation: qldp-out var(--ql-m-move, 320ms) cubic-bezier(.16,1,.3,1) forwards; }
.qldp-clock { display: flex; align-items: center; gap: 6px; min-width: 52px; font-size: var(--ql-t-13, .8125rem); font-weight: 600; font-variant-numeric: tabular-nums; }
.qldp-clock i { width: 7px; height: 7px; border-radius: 50%; background: var(--ql-text, #111110); opacity: .35; }
.qldp-clock i.qldp-live { opacity: 1; animation: qldp-blink 1.4s ease-in-out infinite; }
.qldp-wave { position: relative; width: 112px; height: 44px; display: grid; align-items: center; cursor: pointer; flex: none; border-radius: var(--ql-r-1, 8px); }
.qldp-wave svg { display: block; }
.qldp-wave-on { position: absolute; left: 0; top: 10px; transition: clip-path 1s linear; pointer-events: none; }
.qldp-acts { display: flex; align-items: center; }
.qldp-ov { position: absolute; inset: 0; z-index: 10; display: grid; place-items: center; padding: 12px; border-radius: var(--ql-r-4, 24px); background: color-mix(in srgb, var(--ql-bg, #f3f2ee) 62%, transparent); backdrop-filter: blur(3px); opacity: 0; pointer-events: none; visibility: hidden; transition: opacity var(--ql-m-move, 320ms), visibility 0s linear var(--ql-m-move, 320ms); }
.qldp-ov.qldp-show { opacity: 1; pointer-events: auto; visibility: visible; transition-delay: 0s; }
.qldp-modal { width: 100%; max-width: 340px; padding: 20px; border-radius: var(--ql-r-4, 24px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); transform: translateY(16px) scale(.96); transition: transform var(--ql-m-move, 320ms) cubic-bezier(.16,1,.3,1); }
.qldp-show .qldp-modal { transform: none; }
.qldp-mh { font-size: var(--ql-t-16, 1rem); font-weight: 600; letter-spacing: -.01em; margin-bottom: 4px; }
.qldp-nav { display: flex; align-items: center; justify-content: space-between; font-size: var(--ql-t-14, .875rem); font-weight: 600; }
.qldp-dow, .qldp-days { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; }
.qldp-dow { font-size: var(--ql-t-11, .6875rem); font-weight: 600; color: var(--ql-text-3, #6d6b64); margin: 4px 0; }
.qldp-day { position: relative; height: 44px; border-radius: var(--ql-r-2, 12px); font-size: var(--ql-t-13, .8125rem); font-weight: 600; color: var(--ql-text-2, #4a4944); transition: background var(--ql-m-fast, 160ms); font-variant-numeric: tabular-nums; }
.qldp-day:hover { background: var(--ql-surface-2, #eeede8); }
.qldp-day.qldp-sel { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.qldp-day i { position: absolute; left: 50%; bottom: 6px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: currentColor; }
.qldp-mf { display: flex; gap: 8px; margin-top: 14px; }
.qldp-btn { flex: 1; min-height: 44px; border-radius: var(--ql-r-pill, 999px); font-size: var(--ql-t-14, .875rem); font-weight: 600; color: var(--ql-text-2, #4a4944); transition: background var(--ql-m-fast, 160ms); }
.qldp-btn:hover:not(:disabled) { background: var(--ql-surface-2, #eeede8); }
.qldp-primary { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.qldp-primary:hover:not(:disabled) { opacity: .88; }
@keyframes qldp-up { from { opacity: 0; transform: translateY(10px); } }
@keyframes qldp-pop { 50% { transform: scale(1.3); } }
@keyframes qldp-out { to { opacity: 0; transform: scale(.9); } }
@keyframes qldp-blink { 50% { opacity: .3; } }
@media (prefers-reduced-motion: reduce) {
  .qldp-root *, .qldp-root *::before, .qldp-root *::after { animation: none; transition: none; }
}
`;
