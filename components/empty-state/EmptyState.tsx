import { useRef, useState } from "react";

export type EmptyStateProps = {
  title?: string;
  body?: string;
  /** Text of the pill button. No button when empty or when there is no onAction. */
  actionLabel?: string;
  /** May return a promise. A second tap is ignored until it settles. A rejection shows "Did not work. Try again." */
  onAction?: () => void | Promise<unknown>;
  /** True when reading failed. Shows "Could not load" and a Retry button, not the empty state. */
  loadFailed?: boolean;
  failedTitle?: string;
  failedBody?: string;
  retryLabel?: string;
};

const css = `
.empty-state-root { display: grid; justify-items: start; gap: 8px; max-width: 46ch; padding: clamp(24px, 5vh, 48px) 0; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); box-sizing: border-box; min-width: 0; }
.empty-state-ghost { display: grid; gap: 10px; width: min(360px, 100%); margin-bottom: 18px; -webkit-mask-image: linear-gradient(180deg, #000, transparent); mask-image: linear-gradient(180deg, #000, transparent); }
.empty-state-ghost i { display: block; height: 12px; width: calc(var(--g) * 100%); border-radius: 6px; background: var(--ql-track, rgba(17,17,16,.1)); }
.empty-state-h { margin: 0; font: 600 var(--ql-t-28, 1.75rem) / 1.15 var(--ql-font-display, ui-sans-serif, system-ui, sans-serif); letter-spacing: -0.03em; color: var(--ql-text, #111110); overflow-wrap: anywhere; }
.empty-state-p { margin: 0; font-size: var(--ql-t-16, 1rem); line-height: 1.5; color: var(--ql-text-2, #4a4944); }
.empty-state-act { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.empty-state-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 20px; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font: 550 var(--ql-t-14, .875rem) var(--ql-font, ui-sans-serif, system-ui, sans-serif); cursor: pointer; transition: scale var(--ql-m-press, 150ms) var(--ql-ease-out, ease-out), opacity var(--ql-m-fast, 160ms) ease-out; }
.empty-state-btn:active:not([aria-disabled="true"]) { scale: 0.97; }
.empty-state-btn[aria-disabled="true"] { opacity: 0.55; cursor: progress; }
.empty-state-fail { align-self: center; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-2, #4a4944); }
.empty-state-btn:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .empty-state-btn { transition: none; } .empty-state-btn:active:not([aria-disabled="true"]) { scale: 1; } }
`;

const rows = [0.92, 0.64, 0.78, 0.5, 0.7];

export default function EmptyState({
  title = "Nothing here yet",
  body = "Your trades will show up here once you log the first one.",
  actionLabel,
  onAction,
  loadFailed = false,
  failedTitle = "Could not load",
  failedBody = "This did not come through. Check your connection and try again.",
  retryLabel = "Retry",
}: EmptyStateProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const btn = useRef<HTMLButtonElement>(null);
  const run = async () => {
    if (lock.current || !onAction) return;
    lock.current = true;
    setBusy(true);
    setFailed(false);
    try { await onAction(); } catch { setFailed(true); } finally {
      lock.current = false;
      setBusy(false);
      // aria-disabled keeps focus on the button; this covers a browser that dropped it anyway.
      requestAnimationFrame(() => { if (btn.current && (!document.activeElement || document.activeElement === document.body)) btn.current.focus(); });
    }
  };
  const label = onAction ? (loadFailed ? retryLabel : actionLabel) : undefined;
  return (
    <section className={`empty-state-root${loadFailed ? " is-failed" : ""}`} role={loadFailed ? "alert" : undefined}>
      <style>{css}</style>
      <div className="empty-state-ghost" aria-hidden="true">{rows.map((g, i) => <i key={i} style={{ "--g": g } as React.CSSProperties} />)}</div>
      <h2 className="empty-state-h">{loadFailed ? failedTitle : title}</h2>
      <p className="empty-state-p">{loadFailed ? failedBody : body}</p>
      {label && (
        <div className="empty-state-act">
          <button ref={btn} type="button" className="empty-state-btn" aria-disabled={busy} aria-busy={busy} onClick={run}>{label}</button>
          <span className="empty-state-fail" role="status">{failed ? "Did not work. Try again." : ""}</span>
        </div>
      )}
    </section>
  );
}

const demoCss = `
.empty-state-demo { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 16px; width: min(100%, 860px); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); }
.empty-state-card { box-sizing: border-box; padding: 8px 28px; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); position: relative; min-width: 0; }
.empty-state-card::before { content: ""; position: absolute; inset: 0; border-radius: inherit; background: var(--ql-sheen, none); pointer-events: none; }
.empty-state-tag { position: relative; display: block; margin: 20px 0 0; font-size: var(--ql-t-12, .75rem); font-weight: 600; color: var(--ql-text-3, #6d6b64); }
`;

export function Demo() {
  const [tries, setTries] = useState(0);
  return (
    <div className="empty-state-demo">
      <style>{demoCss}</style>
      <div className="empty-state-card">
        <span className="empty-state-tag">Empty</span>
        <EmptyState title="Nothing here yet" body="Log your first trade and the day will fill in here." actionLabel="Add a trade" onAction={() => undefined} />
      </div>
      <div className="empty-state-card">
        <span className="empty-state-tag">Failed to load{tries > 0 ? `, tried ${tries}` : ""}</span>
        <EmptyState loadFailed onAction={() => new Promise((r) => setTimeout(() => { setTries((n) => n + 1); r(null); }, 800))} />
      </div>
    </div>
  );
}
