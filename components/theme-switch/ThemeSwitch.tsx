import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

export type ThemeValue = "light" | "dark" | "system";

export type ThemeSwitchProps = {
  value: ThemeValue;
  onChange: (value: ThemeValue) => void;
  /** Set false for a plain light and dark pair. */
  system?: boolean;
};

const css = `
.theme-switch-root { position: relative; display: inline-flex; box-sizing: border-box; padding: 4px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-3, #e5e3dc); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); }
[data-theme="dark"] .theme-switch-root { background: var(--ql-surface-1, #0d0d0d); box-shadow: var(--ql-ring, 0 0 0 1px rgba(255,255,255,.07)); }
.theme-switch-thumb { position: absolute; top: 4px; left: 0; height: calc(100% - 8px); border-radius: var(--ql-r-pill, 999px); background: #fff; box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)), 0 2px 6px -2px rgba(18,21,27,.16); will-change: transform; }
[data-theme="dark"] .theme-switch-thumb { background: var(--ql-surface-3, #1b1b1b); box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(255,255,255,.13)), inset 0 1px 0 rgba(255,255,255,.06), 0 2px 6px -2px rgba(0,0,0,.3); }
.theme-switch-thumb.is-moving { transition: transform var(--ql-m-move, 400ms) var(--ql-ease-move, cubic-bezier(.2,0,0,1)), width var(--ql-m-move, 400ms) var(--ql-ease-move, cubic-bezier(.2,0,0,1)); }
.theme-switch-opt { position: relative; z-index: 1; display: inline-grid; place-items: center; box-sizing: border-box; width: 52px; min-height: 44px; border: 0; border-radius: var(--ql-r-pill, 999px); background: none; color: var(--ql-text-3, #6d6b64); cursor: pointer; transition: color var(--ql-m-fast, 160ms) ease-out, scale var(--ql-m-press, 150ms) ease-out; -webkit-tap-highlight-color: transparent; }
.theme-switch-opt:active { scale: 0.94; }
.theme-switch-opt:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 1px; }
.theme-switch-opt[aria-checked="true"] { color: var(--ql-text, #111110); }
@media (hover: hover) { .theme-switch-opt[aria-checked="false"]:hover { color: var(--ql-text, #111110); } }
.theme-switch-opt svg { width: 18px; height: 18px; }
.theme-switch-demo { box-sizing: border-box; width: min(560px, 100%); padding: 28px; border-radius: var(--ql-r-4, 24px); background: var(--ql-bg, #f3f2ee); color: var(--ql-text, #111110); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); display: grid; gap: 20px; }
.theme-switch-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.theme-switch-h { margin: 0; font: 600 var(--ql-t-20, 1.25rem) / 1.1 var(--ql-font-display, var(--ql-font, sans-serif)); letter-spacing: -0.03em; }
.theme-switch-card { padding: 20px; border-radius: var(--ql-r-3, 16px); background-color: var(--ql-surface-1, #faf9f6); background-image: var(--ql-sheen, none); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); }
.theme-switch-card small { font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); }
.theme-switch-card .theme-switch-num { color: var(--ql-text, #111110); margin: 4px 0 2px; font: 600 var(--ql-t-40, 2.5rem) / 1 var(--ql-font-display, var(--ql-font, sans-serif)); letter-spacing: -0.058em; font-variant-numeric: tabular-nums; }
.theme-switch-card p { margin: 0; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-2, #4a4944); }
.theme-switch-tint { color: var(--ql-up, #0b6e4d); font-weight: 550; }
@media (max-width: 480px) { .theme-switch-demo { padding: 18px; } }
@media (prefers-reduced-motion: reduce) {
  .theme-switch-thumb.is-moving { transition: none; }
  .theme-switch-opt { transition: none; }
  .theme-switch-opt:active { scale: 1; }
}
`;

const svgProps = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
const ICONS: Record<ThemeValue, ReactNode> = {
  light: <svg {...svgProps}><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></svg>,
  dark: <svg {...svgProps}><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" /></svg>,
  system: <svg {...svgProps}><rect x="3.5" y="4.5" width="17" height="11.5" rx="2.5" /><path d="M9 20h6M12 16v4" /></svg>,
};
const NAMES: Record<ThemeValue, string> = { light: "Light", dark: "Dark", system: "System" };

export default function ThemeSwitch({ value, onChange, system = true }: ThemeSwitchProps) {
  const opts: ThemeValue[] = system ? ["light", "dark", "system"] : ["light", "dark"];
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ x: number; w: number } | null>(null);
  const [moving, setMoving] = useState(false);
  const found = opts.indexOf(value);
  // "system" with system={false}: nothing is checked, the first option stays the tab stop.
  const idx = Math.max(0, found);

  const measure = useCallback(() => {
    const el = refs.current[idx];
    if (el) setBox((b) => (b && b.x === el.offsetLeft && b.w === el.offsetWidth ? b : { x: el.offsetLeft, w: el.offsetWidth }));
  }, [idx]);
  useLayoutEffect(() => { measure(); }, [measure, system]);
  useEffect(() => {
    const t = requestAnimationFrame(() => setMoving(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = opts.length;
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + n) % n;
    if (next < 0) return;
    e.preventDefault();
    onChange(opts[next]);
    refs.current[next]?.focus();
  };

  return (
    <div ref={rootRef} className="theme-switch-root" role="radiogroup" aria-label="Theme" onKeyDown={onKeyDown}>
      <style>{css}</style>
      {box && found >= 0 ? <span className={`theme-switch-thumb${moving ? " is-moving" : ""}`} aria-hidden="true" style={{ width: box.w, transform: `translateX(${box.x}px)` }} /> : null}
      {opts.map((o, i) => (
        <button
          key={o}
          ref={(el) => { refs.current[i] = el; }}
          type="button"
          role="radio"
          aria-checked={found >= 0 && i === idx}
          aria-label={NAMES[o]}
          title={NAMES[o]}
          tabIndex={i === idx ? 0 : -1}
          className="theme-switch-opt"
          onClick={() => onChange(o)}
        >
          {ICONS[o]}
        </button>
      ))}
    </div>
  );
}

export function Demo() {
  const [value, setValue] = useState<ThemeValue>("light");
  const [sysDark, setSysDark] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const t = wrap.current?.parentElement?.closest("[data-theme]")?.getAttribute("data-theme");
    if (t === "dark") setValue("dark");
  }, []);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSysDark(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const theme = value === "system" ? (sysDark ? "dark" : "light") : value;
  return (
    <div ref={wrap} className="theme-switch-demo" data-theme={theme}>
      <style>{css}</style>
      <div className="theme-switch-head">
        <h3 className="theme-switch-h">Appearance</h3>
        <ThemeSwitch value={value} onChange={setValue} />
      </div>
      <div className="theme-switch-card">
        <small>This week</small>
        <p className="theme-switch-num">+2.4R</p>
        <p><span className="theme-switch-tint">+0.6R</span> better than last week. Showing the {theme} theme.</p>
      </div>
    </div>
  );
}
