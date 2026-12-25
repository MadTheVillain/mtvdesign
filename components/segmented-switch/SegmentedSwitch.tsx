import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

export type SegmentedOption = { value: string; label: string; count?: number };

export type SegmentedSwitchProps = {
  options: SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
  size?: "md" | "sm";
  label?: string;
};

const css = `
.segmented-switch-root { position: relative; display: inline-flex; box-sizing: border-box; max-width: 100%; padding: 4px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-3, #e5e3dc); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); }
[data-theme="dark"] .segmented-switch-root { background: var(--ql-surface-1, #0d0d0d); box-shadow: var(--ql-ring, 0 0 0 1px rgba(255,255,255,.07)); }
.segmented-switch-thumb { position: absolute; top: 4px; left: 0; height: calc(100% - 8px); border-radius: var(--ql-r-pill, 999px); background: #fff; box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)), 0 2px 6px -2px rgba(18,21,27,.16); will-change: transform; }
[data-theme="dark"] .segmented-switch-thumb { background: var(--ql-surface-3, #1b1b1b); box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(255,255,255,.13)), inset 0 1px 0 rgba(255,255,255,.06), 0 2px 6px -2px rgba(0,0,0,.3); }
.segmented-switch-thumb.is-moving { transition: transform var(--ql-m-move, 400ms) var(--ql-ease-move, cubic-bezier(.2,0,0,1)), width var(--ql-m-move, 400ms) var(--ql-ease-move, cubic-bezier(.2,0,0,1)); }
.segmented-switch-opt { position: relative; z-index: 1; display: inline-flex; align-items: center; gap: 7px; box-sizing: border-box; min-height: 44px; padding: 0 16px; border: 0; border-radius: var(--ql-r-pill, 999px); background: none; color: var(--ql-text-2, #4a4944); font: 550 var(--ql-t-13, .8125rem) / 1 var(--ql-font, ui-sans-serif, system-ui, sans-serif); white-space: nowrap; cursor: pointer; transition: color var(--ql-m-fast, 160ms) ease-out, scale var(--ql-m-press, 150ms) ease-out; -webkit-tap-highlight-color: transparent; }
.segmented-switch-root.is-sm .segmented-switch-opt { padding: 0 12px; font-size: var(--ql-t-12, .75rem); }
.segmented-switch-opt:active { scale: 0.96; }
.segmented-switch-opt:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 1px; }
.segmented-switch-opt[aria-checked="true"] { color: var(--ql-text, #111110); }
@media (hover: hover) { .segmented-switch-opt[aria-checked="false"]:hover { color: var(--ql-text, #111110); } }
.segmented-switch-count { font-size: var(--ql-t-11, .6875rem); font-weight: 500; color: var(--ql-text-2, #4a4944); font-variant-numeric: tabular-nums; }
.segmented-switch-demo { display: grid; gap: 22px; justify-items: start; width: min(560px, 100%); box-sizing: border-box; padding: 24px; border-radius: var(--ql-r-4, 24px); background-color: var(--ql-surface-1, #faf9f6); background-image: var(--ql-sheen, none); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); color: var(--ql-text, #111110); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); }
.segmented-switch-demo .segmented-switch-note { margin: 0; font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); }
.segmented-switch-big { margin: 0; font: 600 var(--ql-t-28, 1.75rem) / 1 var(--ql-font-display, var(--ql-font, sans-serif)); letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
@media (max-width: 480px) { .segmented-switch-demo { padding: 16px; } .segmented-switch-opt { padding: 0 11px; } .segmented-switch-root.is-sm .segmented-switch-opt { padding: 0 9px; } }
@media (prefers-reduced-motion: reduce) {
  .segmented-switch-thumb.is-moving { transition: none; }
  .segmented-switch-opt { transition: none; }
  .segmented-switch-opt:active { scale: 1; }
}
`;

export default function SegmentedSwitch({ options, value, onChange, size = "md", label = "Options" }: SegmentedSwitchProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const optRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [box, setBox] = useState<{ x: number; w: number } | null>(null);
  const [moving, setMoving] = useState(false);
  const found = options.findIndex((o) => o.value === value);
  // Unknown value: nothing is checked, the first option is still the tab stop.
  const idx = Math.max(0, found);

  const measure = useCallback(() => {
    const el = optRefs.current[idx];
    if (el) setBox((b) => (b && b.x === el.offsetLeft && b.w === el.offsetWidth ? b : { x: el.offsetLeft, w: el.offsetWidth }));
  }, [idx]);

  useLayoutEffect(() => { measure(); }, [measure, options, size]);
  useLayoutEffect(() => {
    const t = requestAnimationFrame(() => setMoving(true));
    const ro = typeof ResizeObserver !== "undefined" && rootRef.current ? new ResizeObserver(() => measure()) : null;
    if (ro && rootRef.current) ro.observe(rootRef.current);
    return () => { cancelAnimationFrame(t); ro?.disconnect(); };
  }, [measure]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = options.length;
    if (!n) return;
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(options[next].value);
    optRefs.current[next]?.focus();
  };

  return (
    <div ref={rootRef} className={`segmented-switch-root${size === "sm" ? " is-sm" : ""}`} role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      <style>{css}</style>
      {box && found >= 0 ? <span className={`segmented-switch-thumb${moving ? " is-moving" : ""}`} aria-hidden="true" style={{ width: box.w, transform: `translateX(${box.x}px)` }} /> : null}
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => { optRefs.current[i] = el; }}
          type="button"
          role="radio"
          aria-checked={found >= 0 && i === idx}
          tabIndex={i === idx ? 0 : -1}
          className="segmented-switch-opt"
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count !== undefined ? <small className="segmented-switch-count">{o.count}</small> : null}
        </button>
      ))}
    </div>
  );
}

export function Demo() {
  const [range, setRange] = useState("month");
  const [kind, setKind] = useState("all");
  const ranges = [
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
    { value: "quarter", label: "Quarter" },
    { value: "year", label: "Year" },
  ];
  const kinds = [
    { value: "all", label: "All", count: 48 },
    { value: "wins", label: "Wins", count: 27 },
    { value: "losses", label: "Losses", count: 19 },
    { value: "flat", label: "Flat", count: 2 },
  ];
  return (
    <div className="segmented-switch-demo">
      <style>{css}</style>
      <p className="segmented-switch-big">{{ week: "+1.8R", month: "+6.2R", quarter: "+14.9R", year: "+41.3R" }[range]}</p>
      <SegmentedSwitch options={ranges} value={range} onChange={setRange} label="Range" />
      <SegmentedSwitch options={kinds} value={kind} onChange={setKind} size="sm" label="Trades" />
      <p className="segmented-switch-note">Use the arrow keys once a switch has focus.</p>
    </div>
  );
}
