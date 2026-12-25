import { useId, useRef, useState, type KeyboardEvent } from "react";

export type KeptBrokeValue = "kept" | "broke" | null;

export type KeptBrokeRowProps = {
  /** The rule, in the person's words. */
  label: string;
  /** null is undecided. */
  value: KeptBrokeValue;
  onChange: (value: "kept" | "broke") => void;
  keptLabel?: string;
  brokeLabel?: string;
  /** True while the answer is being saved. Taps and arrow keys change nothing until it is false. */
  busy?: boolean;
};

const css = `
.kept-broke-row-root { display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; min-height: 56px; padding: 6px 0; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); box-sizing: border-box; min-width: 0; }
.kept-broke-row-label { flex: 1 1 10rem; min-width: 0; padding: 10px 0; font-size: var(--ql-t-14, .875rem); font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.kept-broke-row-pills { flex: none; display: inline-flex; gap: 6px; }
.kept-broke-row-pill { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 44px; padding: 0 14px; font: 550 var(--ql-t-13, .8125rem) var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text-2, #4a4944); background: none; border: 0; border-radius: var(--ql-r-pill, 999px); box-shadow: inset 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)); cursor: pointer; white-space: nowrap; transition: background-color var(--ql-m-fast, 160ms) ease-out, color var(--ql-m-fast, 160ms) ease-out, scale var(--ql-m-press, 150ms) var(--ql-ease-out, ease-out); }
.kept-broke-row-pill:active { scale: 0.97; }
.kept-broke-row-pill[aria-disabled="true"] { opacity: 0.6; cursor: progress; }
.kept-broke-row-pill:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
@media (hover: hover) { .kept-broke-row-pill:hover { background: var(--ql-surface-2, #eeede8); color: var(--ql-text, #111110); } }
.kept-broke-row-pill[aria-checked="true"] { color: var(--ql-text, #111110); }
.kept-broke-row-pill.is-kept[aria-checked="true"] { background: var(--ql-up-wash, rgba(11,110,77,.09)); box-shadow: inset 0 0 0 1px var(--ql-up, #0b6e4d); }
.kept-broke-row-pill.is-broke[aria-checked="true"] { background: var(--ql-down-wash, rgba(179,38,30,.08)); box-shadow: inset 0 0 0 1px var(--ql-down, #b3261e); }
.kept-broke-row-pill svg { flex: none; display: none; }
.kept-broke-row-pill[aria-checked="true"] svg { display: block; }
.kept-broke-row-pill.is-kept svg { color: var(--ql-up, #0b6e4d); }
.kept-broke-row-pill.is-broke svg { color: var(--ql-down, #b3261e); }
.kept-broke-row-state { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .kept-broke-row-pill { transition: none; } .kept-broke-row-pill:active { scale: 1; } }
`;

export default function KeptBrokeRow({ label, value, onChange, keptLabel = "Kept", brokeLabel = "Broke it", busy = false }: KeptBrokeRowProps) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const opts = [
    { v: "kept" as const, text: keptLabel },
    { v: "broke" as const, text: brokeLabel },
  ];
  // With nothing chosen the first pill takes the tab stop, otherwise the chosen one does.
  const stop = value === "broke" ? 1 : 0;
  const key = (e: KeyboardEvent, i: number) => {
    const move = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!move) return;
    e.preventDefault();
    if (busy) return;
    const n = (i + move + opts.length) % opts.length;
    refs.current[n]?.focus();
    if (opts[n].v !== value) onChange(opts[n].v);
  };
  return (
    <div className="kept-broke-row-root">
      <style>{css}</style>
      <span className="kept-broke-row-label" id={`${id}-l`}>{label}</span>
      <div className="kept-broke-row-pills" role="radiogroup" aria-labelledby={`${id}-l`} aria-busy={busy || undefined}>
        {opts.map((o, i) => (
          <button
            key={o.v}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={value === o.v}
            aria-disabled={busy || undefined}
            tabIndex={i === stop ? 0 : -1}
            className={`kept-broke-row-pill is-${o.v}`}
            onClick={() => { if (!busy && value !== o.v) onChange(o.v); }}
            onKeyDown={(e) => key(e, i)}
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              {o.v === "kept" ? <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
            </svg>
            {o.text}
          </button>
        ))}
      </div>
      <span className="kept-broke-row-state" aria-live="polite">{value === null ? "Not answered" : value === "kept" ? keptLabel : brokeLabel}</span>
    </div>
  );
}

const demoCss = `
.kept-broke-row-demo { width: min(100%, 560px); box-sizing: border-box; padding: 24px 20px 20px; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); position: relative; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); }
.kept-broke-row-demo::before { content: ""; position: absolute; inset: 0; border-radius: inherit; background: var(--ql-sheen, none); pointer-events: none; }
.kept-broke-row-demo h3 { margin: 0 0 4px; font: 620 var(--ql-t-20, 1.25rem) / 1.2 var(--ql-font-display, ui-sans-serif, system-ui, sans-serif); letter-spacing: -0.025em; }
.kept-broke-row-demo p { margin: 0 0 10px; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); }
.kept-broke-row-demo .kept-broke-row-root + .kept-broke-row-root { border-top: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); }
`;

export function Demo() {
  const [v, setV] = useState<Record<string, KeptBrokeValue>>({ a: "kept", b: null, c: "broke", d: null });
  const rows = [
    { id: "a", label: "Wait for the first pullback" },
    { id: "b", label: "Size from the stop" },
    { id: "c", label: "Stop after two losses" },
    { id: "d", label: "Write the review before bed" },
  ];
  const left = rows.filter((r) => v[r.id] === null).length;
  return (
    <div className="kept-broke-row-demo">
      <style>{demoCss}</style>
      <h3>Your plan today</h3>
      <p>{left === 0 ? "All answered." : `${left} left to answer`}</p>
      {rows.map((r) => <KeptBrokeRow key={r.id} label={r.label} value={v[r.id]} onChange={(x) => setV((s) => ({ ...s, [r.id]: x }))} />)}
    </div>
  );
}
