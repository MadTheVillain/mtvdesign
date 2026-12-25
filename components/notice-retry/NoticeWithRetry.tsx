import { useRef, useState } from "react";

export type NoticeTone = "error" | "info" | "warn";

export type NoticeWithRetryProps = {
  title?: string;
  message: string;
  tone?: NoticeTone;
  onRetry?: () => void | Promise<unknown>;
  onDismiss?: () => void;
  retryLabel?: string;
};

const css = `
.notice-retry-root { display: flex; align-items: center; gap: 12px; width: 100%; max-width: 560px; box-sizing: border-box; padding: 12px 12px 12px 16px; border-radius: var(--ql-r-3, 16px); background: var(--ql-surface-2, #eeede8); color: var(--ql-text, #111110); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); }
.notice-retry-root[data-tone="error"] { background: var(--ql-down-wash, rgba(179, 38, 30, 0.08)); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ql-down, #b3261e) 30%, transparent); }
.notice-retry-root[data-tone="warn"] { background: var(--ql-surface-3, #e5e3dc); box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.notice-retry-mark { flex: none; display: grid; place-items: center; width: 24px; height: 24px; color: var(--ql-text-2, #4a4944); }
.notice-retry-root[data-tone="error"] .notice-retry-mark { color: var(--ql-down, #b3261e); }
.notice-retry-mark svg { width: 20px; height: 20px; }
.notice-retry-body { flex: 1; min-width: 0; display: grid; gap: 2px; }
.notice-retry-title { font: 600 var(--ql-t-14, .875rem) var(--ql-font, sans-serif); color: var(--ql-text, #111110); }
.notice-retry-message { font: 400 var(--ql-t-13, .8125rem) / 1.45 var(--ql-font, sans-serif); color: var(--ql-text-2, #4a4944); }
.notice-retry-actions { flex: none; display: flex; align-items: center; gap: 4px; }
.notice-retry-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; min-width: 44px; padding: 0 18px; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font: 550 var(--ql-t-14, .875rem) var(--ql-font, sans-serif); cursor: pointer; transition: scale var(--ql-m-press, 150ms) ease-out, opacity var(--ql-m-fast, 160ms) ease-out; }
.notice-retry-btn:active:not([aria-disabled="true"]) { scale: 0.97; }
.notice-retry-btn[aria-disabled="true"] { opacity: 0.6; cursor: progress; }
.notice-retry-x { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--ql-text-3, #6d6b64); cursor: pointer; transition: background-color var(--ql-m-fast, 160ms) ease-out, color var(--ql-m-fast, 160ms) ease-out; }
.notice-retry-x svg { width: 16px; height: 16px; }
@media (hover: hover) { .notice-retry-x:hover { color: var(--ql-text, #111110); background: var(--ql-hairline, rgba(17,17,16,.1)); } }
.notice-retry-btn:focus-visible, .notice-retry-x:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
.notice-retry-spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; animation: notice-retry-turn 700ms linear infinite; }
@keyframes notice-retry-turn { to { rotate: 360deg; } }
@media (max-width: 520px) { .notice-retry-root[data-retry="true"] { flex-wrap: wrap; } .notice-retry-root[data-retry="true"] .notice-retry-body { flex-basis: calc(100% - 40px); } .notice-retry-root[data-retry="true"] .notice-retry-actions { width: 100%; justify-content: space-between; } }
.notice-retry-stage { display: grid; place-items: center; gap: 16px; padding: 32px 12px; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); }
.notice-retry-note { margin: 0; font: 400 var(--ql-t-13, .8125rem) var(--ql-font, sans-serif); color: var(--ql-text-3, #6d6b64); }
@media (prefers-reduced-motion: reduce) { .notice-retry-btn, .notice-retry-x { transition: none; } .notice-retry-btn:active { scale: 1; } .notice-retry-spin { animation: none; border-right-color: currentColor; border-style: dotted; } }
`;

function Mark({ tone }: { tone: NoticeTone }) {
  const d = tone === "info" ? "M12 11v5M12 8v.01" : "M12 8v5M12 16v.01";
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d={d} />
    </svg>
  );
}

export default function NoticeWithRetry({ title = "Could not load", message, tone = "error", onRetry, onDismiss, retryLabel = "Retry" }: NoticeWithRetryProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const btn = useRef<HTMLButtonElement>(null);

  const retry = async () => {
    if (lock.current || !onRetry) return;
    lock.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await onRetry();
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setBusy(false);
      // aria-disabled keeps focus on the button; this covers a browser that dropped it anyway.
      requestAnimationFrame(() => { if (btn.current && (!document.activeElement || document.activeElement === document.body)) btn.current.focus(); });
    }
  };

  return (
    <div className="notice-retry-root" data-tone={tone} data-retry={onRetry ? "true" : "false"} role={tone === "error" ? "alert" : "status"}>
      <style>{css}</style>
      <span className="notice-retry-mark"><Mark tone={tone} /></span>
      <div className="notice-retry-body">
        <span className="notice-retry-title">{title}</span>
        <span className="notice-retry-message">{message}</span>
        {onRetry ? <span className="notice-retry-message" role="status">{failed ? "Did not work. Try again." : ""}</span> : null}
      </div>
      <div className="notice-retry-actions">
        {onRetry ? (
          <button ref={btn} type="button" className="notice-retry-btn" aria-disabled={busy} aria-busy={busy} onClick={retry}>
            {busy ? <span className="notice-retry-spin" aria-hidden="true" /> : null}
            {busy ? "Retrying" : retryLabel}
          </button>
        ) : null}
        {onDismiss ? (
          <button type="button" className="notice-retry-x" aria-label="Dismiss" onClick={onDismiss}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        ) : null}
      </div>
    </div>
  );
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Demo() {
  const [state, setState] = useState<"failed" | "ok" | "dismissed">("failed");
  const [tries, setTries] = useState(0);

  const retry = async () => {
    await wait(1000);
    // The first retry fails again, the second works.
    if (tries + 1 >= 2) setState("ok");
    setTries((n) => n + 1);
  };

  return (
    <div className="notice-retry-stage">
      <style>{css}</style>
      {state === "failed" ? (
        <NoticeWithRetry
          message={tries === 0 ? "The journal could not be read. Check your connection and try again." : "Still could not read it. Try once more."}
          onRetry={retry}
          onDismiss={() => setState("dismissed")}
        />
      ) : null}
      {state === "ok" ? <NoticeWithRetry tone="info" title="Loaded" message="Your journal is back. Nothing was lost." onDismiss={() => { setTries(0); setState("failed"); }} /> : null}
      {state === "dismissed" ? (
        <p className="notice-retry-note">Dismissed. <button type="button" className="notice-retry-x" style={{ width: "auto", borderRadius: 999, padding: "0 14px", font: "inherit" }} onClick={() => { setTries(0); setState("failed"); }}>Show again</button></p>
      ) : null}
      <NoticeWithRetry tone="warn" title="Slow connection" message="Prices may arrive a few seconds late." onDismiss={() => {}} />
    </div>
  );
}
