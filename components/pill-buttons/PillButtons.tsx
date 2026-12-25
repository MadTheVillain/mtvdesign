import type { MouseEvent, ReactNode } from "react";

export type PillButtonProps = {
  variant?: "primary" | "quiet" | "text" | "icon";
  size?: "md" | "sm";
  busy?: boolean;
  disabled?: boolean;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  href?: string;
  /** Needed for the icon variant, it has no visible text. */
  label?: string;
  children?: ReactNode;
};

const css = `
.pill-buttons-btn { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 8px; box-sizing: border-box; min-height: 44px; padding: 0 18px; border: 1px solid transparent; border-radius: var(--ql-r-pill, 999px); background: none; color: var(--ql-text, #111110); font: 550 var(--ql-t-14, .875rem) / 1 var(--ql-font, ui-sans-serif, system-ui, sans-serif); white-space: nowrap; cursor: pointer; text-decoration: none; transition: scale var(--ql-m-press, 150ms) ease-out, background-color var(--ql-m-fast, 160ms) ease-out, color var(--ql-m-fast, 160ms) ease-out, box-shadow var(--ql-m-fast, 160ms) ease-out; -webkit-tap-highlight-color: transparent; }
.pill-buttons-btn:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
.pill-buttons-btn:not(.is-off):active { scale: 0.96; }
.pill-buttons-btn.is-primary { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); box-shadow: inset 0 1px 0 rgba(255,255,255,.18), 0 6px 18px -8px rgba(0,0,0,.45); }
.pill-buttons-btn.is-quiet { background: transparent; color: var(--ql-text, #111110); box-shadow: inset 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.pill-buttons-btn.is-text { min-height: 44px; min-width: 44px; padding: 0 6px; color: var(--ql-text-2, #4a4944); text-decoration: underline; text-decoration-color: var(--ql-hairline-strong, rgba(17,17,16,.22)); text-underline-offset: 4px; }
.pill-buttons-btn.is-icon { width: 44px; padding: 0; color: var(--ql-text-2, #4a4944); }
.pill-buttons-btn.is-sm { font-size: var(--ql-t-13, .8125rem); padding: 0 14px; }
.pill-buttons-btn.is-sm::before { content: ""; position: absolute; inset: -6px 0; }
.pill-buttons-btn.is-sm.is-text { padding: 0 6px; }
.pill-buttons-btn.is-sm.is-icon { width: 44px; }
@media (hover: hover) {
  .pill-buttons-btn.is-primary:not(.is-off):hover { background: color-mix(in srgb, var(--ql-accent, #111110) 86%, var(--ql-bg, #f3f2ee)); }
  .pill-buttons-btn.is-quiet:not(.is-off):hover { background: var(--ql-surface-2, #eeede8); }
  .pill-buttons-btn.is-text:not(.is-off):hover { color: var(--ql-text, #111110); text-decoration-color: currentColor; }
  .pill-buttons-btn.is-icon:not(.is-off):hover { background: var(--ql-surface-2, #eeede8); color: var(--ql-text, #111110); }
}
.pill-buttons-btn.is-disabled { opacity: 0.45; cursor: not-allowed; }
.pill-buttons-btn.is-busy { cursor: progress; }
.pill-buttons-label { transition: opacity var(--ql-m-fast, 160ms) ease-out; }
.pill-buttons-btn.is-busy .pill-buttons-label { opacity: 0; }
.pill-buttons-dots { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 4px; }
.pill-buttons-dots i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; animation: pill-buttons-bob 1000ms var(--ql-ease-move, cubic-bezier(.2,0,0,1)) infinite; }
.pill-buttons-dots i:nth-child(2) { animation-delay: 120ms; }
.pill-buttons-dots i:nth-child(3) { animation-delay: 240ms; }
@keyframes pill-buttons-bob { 0%, 70%, 100% { opacity: .3; transform: translateY(0); } 35% { opacity: 1; transform: translateY(-3px); } }
.pill-buttons-svg { width: 18px; height: 18px; flex: none; }
.pill-buttons-board { display: grid; gap: 22px; width: min(680px, 100%); padding: 24px; box-sizing: border-box; border-radius: var(--ql-r-4, 24px); background: var(--ql-surface-1, #faf9f6); background-image: var(--ql-sheen, none); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); }
.pill-buttons-row { display: grid; grid-template-columns: 96px 1fr; align-items: center; gap: 12px; padding-top: 18px; border-top: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); }
.pill-buttons-row:first-of-type { padding-top: 0; border-top: 0; }
.pill-buttons-name { font-size: var(--ql-t-12, .75rem); font-weight: 500; color: var(--ql-text-3, #6d6b64); }
.pill-buttons-set { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
@media (max-width: 480px) { .pill-buttons-row { grid-template-columns: 1fr; gap: 8px; } .pill-buttons-board { padding: 18px; } }
@media (prefers-reduced-motion: reduce) {
  .pill-buttons-btn, .pill-buttons-label { transition: none; }
  .pill-buttons-btn:not(.is-off):active { scale: 1; }
  .pill-buttons-dots i { animation: none; opacity: .75; }
  .pill-buttons-dots i:nth-child(2) { opacity: 1; }
}
`;

export default function PillButton({ variant = "primary", size = "md", busy = false, disabled = false, onClick, children, href, label }: PillButtonProps) {
  const off = disabled || busy;
  const cls = ["pill-buttons-btn", `is-${variant}`, size === "sm" ? "is-sm" : "", disabled ? "is-disabled" : "", busy ? "is-busy" : "", off ? "is-off" : ""].filter(Boolean).join(" ");
  const inner = (
    <>
      <style>{css}</style>
      <span className="pill-buttons-label" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>{children}</span>
      {busy ? <span className="pill-buttons-dots" aria-hidden="true"><i /><i /><i /></span> : null}
    </>
  );
  const handle = (e: MouseEvent<HTMLElement>) => {
    if (off) { e.preventDefault(); return; }
    onClick?.(e);
  };
  if (href && !off) {
    return <a className={cls} href={href} onClick={handle} aria-label={label}>{inner}</a>;
  }
  return (
    <button type="button" className={cls} onClick={handle} disabled={disabled} aria-disabled={off || undefined} aria-busy={busy || undefined} aria-label={label}>
      {inner}
    </button>
  );
}

const Plus = () => (
  <svg className="pill-buttons-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
);
const Dots = () => (
  <svg className="pill-buttons-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" /></svg>
);

export function Demo() {
  const row = (name: string, items: ReactNode) => (
    <div className="pill-buttons-row"><span className="pill-buttons-name">{name}</span><div className="pill-buttons-set">{items}</div></div>
  );
  return (
    <div className="pill-buttons-board">
      <style>{css}</style>
      {row("Primary", <><PillButton>Save entry</PillButton><PillButton size="sm">Save</PillButton><PillButton disabled>Disabled</PillButton><PillButton busy>Saving</PillButton></>)}
      {row("Quiet", <><PillButton variant="quiet">Cancel</PillButton><PillButton variant="quiet" size="sm">Export</PillButton><PillButton variant="quiet" disabled>Disabled</PillButton><PillButton variant="quiet" busy>Saving</PillButton></>)}
      {row("Text", <><PillButton variant="text">Skip for now</PillButton><PillButton variant="text" size="sm">Learn more</PillButton><PillButton variant="text" disabled>Disabled</PillButton></>)}
      {row("Icon", <><PillButton variant="icon" label="Add"><Plus /></PillButton><PillButton variant="icon" size="sm" label="More"><Dots /></PillButton><PillButton variant="icon" label="Add" disabled><Plus /></PillButton></>)}
      {row("As link", <PillButton variant="quiet" href="#links">Open review</PillButton>)}
    </div>
  );
}
