// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * Dynamic Notch Poll - a feedback bubble that drops out of a header bar.
 * Zero dependencies. Pure CSS transitions plus a small state machine.
 * Vertical mode drops a tall list, horizontal mode stretches a pill across the header.
 * Colours come from the theme tokens: the notch is ink on ivory and flips in dark.
 */
import React, { useEffect, useRef, useState } from 'react';

export interface PollOption { label: string; value: number }   // value 0..1 draws a small filled dial
export type NotchMode = 'vertical' | 'horizontal';

export interface DynamicNotchPollProps {
  question?: string;
  options?: PollOption[];
  compactText?: string;
  successText?: string;
  mode?: NotchMode;
  autoStartMs?: number;
  /** Start already open (for screenshots and docs). */
  defaultExpanded?: boolean;
  brand?: string;
  tabs?: string[];
  /** Show a "show again" button after the poll closes. */
  showRestart?: boolean;
  restartLabel?: string;
  /** Page content under the header. */
  children?: React.ReactNode;
  minHeight?: number | string;
  onSubmit?: (option: PollOption) => void;
}

const DEFAULT_OPTIONS: PollOption[] = [
  { label: 'Excellent', value: 1 },
  { label: 'Good', value: 0.75 },
  { label: 'Average', value: 0.5 },
  { label: 'Poor', value: 0.25 },
  { label: 'Terrible', value: 0 },
];

function Dial({ value }: { value: number }) {
  const v = Math.max(0, Math.min(1, value)), a = v * Math.PI * 2, x = 12 + 7 * Math.sin(a), y = 12 - 7 * Math.cos(a);
  return (
    <svg className="dnp-dial" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.6" opacity=".5" />
      {v >= 1 ? <circle cx="12" cy="12" r="6" fill="currentColor" /> : v > 0 ? <path d={`M12 12 L12 5 A7 7 0 ${v > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`} fill="currentColor" /> : null}
    </svg>
  );
}

export default function DynamicNotchPoll({
  question = 'How was your week in the journal?',
  options = DEFAULT_OPTIONS,
  compactText = 'Quick question for you',
  successText = 'Thanks for your feedback!',
  mode = 'vertical',
  autoStartMs = 500,
  defaultExpanded = false,
  brand = 'quantlab',
  tabs = ['Journal', 'Review', 'Stats'],
  showRestart = true,
  restartLabel = 'Show again',
  children,
  minHeight = 0,
  onSubmit,
}: DynamicNotchPollProps) {
  const [active, setActive] = useState(false);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [submitted, setSubmitted] = useState(false);
  const [hidden, setHidden] = useState(false);
  const submittedRef = useRef(false);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  useEffect(() => {
    const t = window.setTimeout(() => setActive(true), autoStartMs);
    return () => clearTimeout(t);
  }, [autoStartMs]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  function open() { if (submittedRef.current || !active) return; setExpanded(true); }
  function close() { if (submittedRef.current) return; setExpanded(false); }
  function handlePick(opt: PollOption) {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitted(true);
    onSubmit?.(opt);
    later(() => { setExpanded(false); setActive(false); setHidden(true); }, 1500);
  }
  function resetNotch() {
    submittedRef.current = false;
    setHidden(false); setSubmitted(false); setExpanded(false); setActive(false);
    later(() => setActive(true), 50);
  }

  const notchClass = ['dnp-notch', active ? 'active' : '', expanded ? 'expanded' : '', submitted ? 'submitted' : '', hidden ? 'hide' : ''].filter(Boolean).join(' ');

  return (
    <>
      <style>{CSS}</style>
      <div className={`dnp-scope ${mode === 'horizontal' ? 'dnp-horizontal' : ''}`} style={{ minHeight }}>
        <div className="dnp-header">
          <div className="dnp-header-left">
            <div className="dnp-brand">{brand}</div>
            <div className="dnp-tabs">
              {tabs.map((t) => <span key={t}>{t}</span>)}
            </div>
          </div>

          <div className="dnp-container">
            <div
              className={notchClass}
              tabIndex={active && !hidden ? 0 : -1}
              role="group"
              aria-label={question}
              onMouseEnter={open}
              onMouseLeave={close}
              onFocus={open}
              onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) close(); }}
              onClick={open}
            >
              <div className="dnp-content dnp-compact">
                <svg className="dnp-icon dnp-icon-pulse" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                <span>{compactText}</span>
              </div>

              <div className="dnp-content dnp-expanded-poll">
                <div className="dnp-poll-header">{question}</div>
                <div className="dnp-poll-options">
                  {options.map((opt, i) => (
                    <button key={opt.label} type="button" className="dnp-poll-btn" style={{ ['--i' as string]: i } as React.CSSProperties}
                      onClick={(e) => { e.stopPropagation(); handlePick(opt); }}>
                      <span>{opt.label}</span>
                      <Dial value={opt.value} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="dnp-content dnp-success-msg" role="status">
                <svg className="dnp-icon-success" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <span>{successText}</span>
              </div>
            </div>
          </div>
        </div>

        {children}

        {hidden && showRestart && (
          <button type="button" className="dnp-restart" onClick={resetNotch}>{restartLabel}</button>
        )}
      </div>
    </>
  );
}

export function Demo() {
  const cards = [
    { t: 'Morning notes', a: 86, b: 62 },
    { t: 'Review queue', a: 72, b: 48 },
    { t: 'Weekly recap', a: 90, b: 70 },
  ];
  return (
    <DynamicNotchPoll defaultExpanded autoStartMs={150} minHeight="100vh">
      <div style={{ maxWidth: 1000, margin: '0 auto', padding: '56px 32px' }}>
        <div style={{ fontFamily: 'var(--ql-font-display, Inter, sans-serif)', fontSize: 'var(--ql-t-40, 2.5rem)', letterSpacing: '-0.03em', fontWeight: 500, color: 'var(--ql-text, #111110)' }}>This week</div>
        <div style={{ marginTop: 8, fontSize: 'var(--ql-t-16, 1rem)', color: 'var(--ql-text-3, #6d6b64)' }}>A quiet page under the poll.</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20, marginTop: 40 }}>
          {cards.map((c) => (
            <div key={c.t} style={{ background: 'var(--ql-surface-1, #faf9f6)', borderRadius: 'var(--ql-r-4, 24px)', padding: 24, height: 300, boxShadow: 'var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09))' }}>
              <div style={{ fontSize: 'var(--ql-t-14, .875rem)', fontWeight: 500, color: 'var(--ql-text-2, #4a4944)' }}>{c.t}</div>
              <div style={{ marginTop: 18, height: 10, borderRadius: 99, width: `${c.a}%`, background: 'var(--ql-surface-3, #e5e3dc)' }} />
              <div style={{ marginTop: 10, height: 10, borderRadius: 99, width: `${c.b}%`, background: 'var(--ql-surface-2, #eeede8)' }} />
            </div>
          ))}
        </div>
      </div>
    </DynamicNotchPoll>
  );
}

const CSS = `
.dnp-scope {
  --dnp-s: var(--ql-m-fast, 160ms);
  --dnp-m: calc(var(--ql-m-move, 400ms) * 1.5);
  --dnp-ink: var(--ql-accent, #111110);
  --dnp-on: var(--ql-on-accent, #faf9f6);
  font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif);
  background: var(--ql-bg, #f3f2ee);
  color: var(--ql-text, #111110);
  -webkit-font-smoothing: antialiased;
  position: relative;
}
.dnp-scope *, .dnp-scope *::before, .dnp-scope *::after { box-sizing: border-box; }
.dnp-header {
  position: relative; height: 56px;
  background: var(--ql-surface-1, #faf9f6);
  box-shadow: 0 1px 0 var(--ql-hairline, rgba(17,17,16,.1));
  display: flex; align-items: center; padding: 0 32px;
}
.dnp-header-left { display: flex; align-items: center; gap: 24px; }
.dnp-brand { font-weight: 600; letter-spacing: -0.02em; font-size: var(--ql-t-16, 1rem); }
.dnp-tabs { display: flex; gap: 20px; margin-left: 20px; }
.dnp-tabs span { color: var(--ql-text-3, #6d6b64); font-size: var(--ql-t-14, .875rem); font-weight: 500; transition: color var(--ql-m-fast, 160ms); }
.dnp-tabs span:hover { color: var(--ql-text, #111110); }

.dnp-container { position: absolute; top: 0; left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; z-index: 100; }
.dnp-notch {
  background: var(--dnp-ink);
  color: var(--dnp-on);
  box-shadow:
    inset 0 -1px 1px color-mix(in srgb, var(--dnp-on) 25%, transparent),
    inset 1px 0 1px color-mix(in srgb, var(--dnp-on) 8%, transparent),
    inset -1px 0 1px color-mix(in srgb, var(--dnp-on) 8%, transparent),
    0 12px 24px color-mix(in srgb, var(--ql-text, #111110) 15%, transparent);
  height: 0; width: 280px;
  border-bottom-left-radius: var(--ql-r-4, 24px);
  border-bottom-right-radius: var(--ql-r-4, 24px);
  position: relative; outline: none;
  transition:
    height var(--dnp-m) cubic-bezier(0.16, 1, 0.3, 1),
    width var(--dnp-m) cubic-bezier(0.16, 1, 0.3, 1),
    border-radius var(--dnp-m) cubic-bezier(0.16, 1, 0.3, 1),
    box-shadow var(--dnp-m) ease,
    transform var(--ql-m-move, 400ms) cubic-bezier(0.16, 1, 0.3, 1),
    opacity var(--ql-m-move, 400ms) ease;
  cursor: default;
}
.dnp-notch:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 3px; }
.dnp-notch.active { height: 56px; }
.dnp-notch.expanded {
  height: 400px; width: 320px;
  box-shadow:
    inset 0 -1px 1px color-mix(in srgb, var(--dnp-on) 20%, transparent),
    0 30px 60px color-mix(in srgb, var(--ql-text, #111110) 30%, transparent);
}
.dnp-scope:not(.dnp-horizontal) .dnp-notch.expanded {
  transition:
    height calc(var(--ql-m-move, 400ms) * 2.5) cubic-bezier(0.16, 1, 0.3, 1),
    width var(--dnp-m) cubic-bezier(0.16, 1, 0.3, 1),
    border-radius var(--dnp-m) cubic-bezier(0.16, 1, 0.3, 1),
    box-shadow var(--dnp-m) ease,
    transform var(--ql-m-move, 400ms) cubic-bezier(0.16, 1, 0.3, 1),
    opacity var(--ql-m-move, 400ms) ease;
}
.dnp-scope.dnp-horizontal .dnp-notch {
  transition:
    height calc(var(--ql-m-move, 400ms) * 2) cubic-bezier(0.34, 1.56, 0.64, 1),
    width calc(var(--ql-m-move, 400ms) * 2) cubic-bezier(0.34, 1.56, 0.64, 1),
    border-radius calc(var(--ql-m-move, 400ms) * 2) cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow var(--dnp-m) ease,
    transform var(--ql-m-move, 400ms) cubic-bezier(0.16, 1, 0.3, 1),
    opacity var(--ql-m-move, 400ms) ease;
}
.dnp-scope.dnp-horizontal .dnp-notch.expanded {
  height: 88px; width: 1020px; max-width: calc(100vw - 16px);
  border-bottom-left-radius: 44px; border-bottom-right-radius: 44px;
  box-shadow:
    inset 0 -1px 1px color-mix(in srgb, var(--dnp-on) 15%, transparent),
    0 40px 80px color-mix(in srgb, var(--ql-text, #111110) 35%, transparent),
    0 20px 40px color-mix(in srgb, var(--ql-text, #111110) 18%, transparent);
}
.dnp-notch.hide { height: 0 !important; opacity: 0; transform: translateY(-20px); pointer-events: none; }

.dnp-notch::before, .dnp-notch::after {
  content: ''; position: absolute; top: 0; width: 16px; height: 16px;
  opacity: 0; transition: opacity var(--ql-m-move, 400ms) ease; pointer-events: none;
}
.dnp-notch.active::before, .dnp-notch.active::after { opacity: 1; }
.dnp-notch::before { left: -16px; background: radial-gradient(circle at 0 100%, transparent 16px, var(--dnp-ink) 16px); }
.dnp-notch::after { right: -16px; background: radial-gradient(circle at 100% 100%, transparent 16px, var(--dnp-ink) 16px); }

.dnp-content {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  opacity: 0; pointer-events: none;
  transition: opacity var(--ql-m-move, 400ms) ease, transform var(--ql-m-move, 400ms) ease;
}
.dnp-compact { gap: 10px; }
.dnp-compact span { font-size: var(--ql-t-14, .875rem); font-weight: 500; }
.dnp-notch.active:not(.expanded):not(.hide) .dnp-compact { opacity: 1; pointer-events: auto; transition-delay: calc(var(--dnp-s) * 2); }
.dnp-notch.expanded .dnp-compact { opacity: 0; transform: translateY(-20px); transition-delay: 0s; }

.dnp-expanded-poll {
  flex-direction: column; padding: 30px 24px; justify-content: flex-start;
  transform: translateY(20px);
  transition: transform var(--dnp-m) cubic-bezier(0.16, 1, 0.3, 1), padding var(--dnp-m) cubic-bezier(0.16, 1, 0.3, 1), opacity var(--ql-m-move, 400ms) ease;
}
.dnp-notch.expanded:not(.submitted) .dnp-expanded-poll { opacity: 1; transform: translateY(0); pointer-events: auto; transition-delay: var(--dnp-s); }
.dnp-poll-header {
  font-size: var(--ql-t-16, 1rem); font-weight: 600; margin-bottom: 24px; text-align: center; letter-spacing: -0.01em;
  opacity: 0; translate: 0 10px;
  transition: opacity var(--dnp-m) cubic-bezier(0.16, 1, 0.3, 1), translate var(--dnp-m) cubic-bezier(0.16, 1, 0.3, 1), margin var(--dnp-m) cubic-bezier(0.16, 1, 0.3, 1);
}
.dnp-notch.expanded:not(.submitted) .dnp-poll-header { opacity: 1; translate: 0 0; transition-delay: var(--dnp-s), var(--dnp-s), 0s; }
.dnp-poll-options { display: flex; flex-direction: column; gap: 10px; width: 100%; }
.dnp-poll-btn {
  --d: calc(var(--dnp-s) * (1 + var(--i, 0) * .6));
  background: color-mix(in srgb, var(--dnp-on) 7%, transparent);
  border: 1px solid color-mix(in srgb, var(--dnp-on) 12%, transparent);
  color: inherit; min-height: 44px; padding: 12px 18px;
  border-radius: var(--ql-r-2, 12px);
  font-size: var(--ql-t-14, .875rem); font-weight: 500;
  cursor: pointer; text-align: left;
  display: flex; justify-content: space-between; align-items: center; gap: 8px;
  white-space: nowrap; font-family: inherit;
  opacity: 0; translate: 0 15px;
  transition:
    opacity var(--ql-m-move, 400ms) cubic-bezier(0.16, 1, 0.3, 1),
    translate var(--ql-m-move, 400ms) cubic-bezier(0.16, 1, 0.3, 1),
    transform var(--ql-m-press, 150ms) cubic-bezier(0.16, 1, 0.3, 1),
    background var(--ql-m-fast, 160ms), border-color var(--ql-m-fast, 160ms), box-shadow var(--ql-m-fast, 160ms);
}
.dnp-notch.expanded:not(.submitted) .dnp-poll-btn { opacity: 1; translate: 0 0; transition-delay: var(--d), var(--d), 0s, 0s, 0s, 0s; }
.dnp-poll-btn:hover { background: color-mix(in srgb, var(--dnp-on) 16%, transparent); transform: scale(1.03); border-color: color-mix(in srgb, var(--dnp-on) 30%, transparent); }
.dnp-poll-btn:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.dnp-dial { width: 20px; height: 20px; flex: none; }

.dnp-scope.dnp-horizontal .dnp-expanded-poll { flex-direction: row; padding: 0 48px; align-items: center; justify-content: center; }
.dnp-scope.dnp-horizontal .dnp-poll-header { margin-bottom: 0; margin-right: 20px; font-size: var(--ql-t-16, 1rem); opacity: .85; flex-shrink: 0; }
.dnp-scope.dnp-horizontal .dnp-poll-options { flex-direction: row; gap: 12px; width: auto; }
.dnp-scope.dnp-horizontal .dnp-poll-btn { padding: 10px 16px; border-radius: var(--ql-r-pill, 999px); gap: 8px; --d: calc(var(--dnp-s) * (.9 + var(--i, 0) * .3)); }
.dnp-scope.dnp-horizontal .dnp-poll-btn:hover { transform: translateY(-4px) scale(1.05); }

.dnp-success-msg { flex-direction: column; gap: 12px; transform: scale(0.9); }
.dnp-success-msg span { font-size: var(--ql-t-16, 1rem); font-weight: 600; }
.dnp-scope.dnp-horizontal .dnp-success-msg { flex-direction: row; }
.dnp-notch.submitted .dnp-success-msg { opacity: 1; transform: scale(1); pointer-events: auto; transition-delay: calc(var(--dnp-s) * 1.25); }
.dnp-notch.submitted .dnp-expanded-poll { opacity: 0; transform: scale(0.95); pointer-events: none; transition-delay: 0s; }

.dnp-icon { width: 18px; height: 18px; }
.dnp-icon-pulse { animation: dnp-pulse calc(var(--ql-m-move, 400ms) * 5) infinite alternate; }
.dnp-icon-success { width: 28px; height: 28px; }
@keyframes dnp-pulse { 0% { opacity: .7; transform: scale(.95); } 100% { opacity: 1; transform: scale(1.05); } }

.dnp-restart {
  display: block; margin: 40px auto 0; min-height: 44px;
  background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6);
  border: none; padding: 12px 24px; border-radius: var(--ql-r-pill, 999px);
  font-size: var(--ql-t-14, .875rem); font-weight: 600; cursor: pointer; font-family: inherit;
  box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09));
  transition: transform var(--ql-m-press, 150ms) ease;
}
.dnp-restart:hover { transform: translateY(-2px); }
.dnp-restart:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 3px; }

@media (max-width: 700px) {
  .dnp-header { padding: 0 16px; }
  .dnp-tabs { display: none; }
  .dnp-scope.dnp-horizontal .dnp-notch.expanded { width: calc(100vw - 16px); height: 220px; border-radius: 0 0 var(--ql-r-4, 24px) var(--ql-r-4, 24px); }
  .dnp-scope.dnp-horizontal .dnp-expanded-poll { flex-direction: column; padding: 20px 16px; justify-content: flex-start; }
  .dnp-scope.dnp-horizontal .dnp-poll-header { margin: 0 0 12px; }
  .dnp-scope.dnp-horizontal .dnp-poll-options { flex-wrap: wrap; justify-content: center; }
}
@media (prefers-reduced-motion: reduce) {
  .dnp-notch, .dnp-content, .dnp-poll-btn, .dnp-poll-header { transition: opacity .2s ease !important; transition-delay: 0s !important; }
  .dnp-icon-pulse { animation: none !important; }
}
`;
