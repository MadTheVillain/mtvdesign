import { useId, useState } from "react";

export type PlanStep = {
  id: string;
  title: string;
  /** The words under the step. Shown when it opens. */
  detail: string;
  /** True when the journal checks it for you. */
  checked?: boolean;
};

export type PlanStepsProps = {
  steps: PlanStep[];
  /** Called when a step opens or closes. */
  onToggle?: (id: string, open: boolean) => void;
  /** Called only when a step opens. */
  onOpen?: (id: string) => void;
  /** Id of the step open at the start. */
  defaultOpenId?: string | null;
  stepsHeading?: string;
  checkedHeading?: string;
  checkedHint?: string;
};

const css = `
.plan-steps-root { font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); width: 100%; max-width: 680px; box-sizing: border-box; padding: 20px 16px 24px; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); position: relative; min-width: 0; }
.plan-steps-root::before { content: ""; position: absolute; inset: 0; border-radius: inherit; background: var(--ql-sheen, none); pointer-events: none; }
@media (min-width: 640px) { .plan-steps-root { padding: 28px 32px 30px; } }
.plan-steps-group + .plan-steps-group { margin-top: 24px; }
.plan-steps-gh { margin: 0 0 2px; font-size: var(--ql-t-13, .8125rem); font-weight: 650; letter-spacing: 0.02em; color: var(--ql-text-3, #6d6b64); }
.plan-steps-hint { margin: 2px 0 4px; font-size: var(--ql-t-13, .8125rem); line-height: 1.5; color: var(--ql-text-3, #6d6b64); max-width: 60ch; }
.plan-steps-rows { list-style: none; margin: 0; padding: 0; }
.plan-steps-row { border-top: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); min-width: 0; }
.plan-steps-row:first-child { border-top: 0; }
.plan-steps-b { display: flex; align-items: flex-start; gap: 10px; width: 100%; min-height: 64px; padding: 10px 0; text-align: left; font: inherit; color: var(--ql-text, #111110); background: none; border: 0; cursor: pointer; box-sizing: border-box; }
.plan-steps-b.is-auto { min-height: 48px; align-items: center; }
.plan-steps-b:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; border-radius: 6px; }
.plan-steps-n { flex: none; display: inline-grid; place-items: center; min-width: 22px; height: 22px; margin-top: 1px; padding: 0 6px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-2, #eeede8); font-size: var(--ql-t-12, .75rem); font-weight: 650; color: var(--ql-text-2, #4a4944); font-variant-numeric: tabular-nums; }
.plan-steps-tick { flex: none; display: inline-grid; place-items: center; width: 22px; height: 22px; color: var(--ql-text-2, #4a4944); }
.plan-steps-main { flex: 1; min-width: 0; display: grid; gap: 3px; }
.plan-steps-t { font-size: var(--ql-t-14, .875rem); font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
.is-auto .plan-steps-t { font-weight: 500; color: var(--ql-text-2, #4a4944); }
.plan-steps-peek { font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; transition: opacity var(--ql-m-fast, 160ms) ease-out; }
.plan-steps-row.is-open .plan-steps-peek { display: none; }
.plan-steps-caret { flex: none; align-self: center; color: var(--ql-text-3, #6d6b64); transition: transform var(--ql-m-base, 260ms) var(--ql-ease-move, cubic-bezier(.2,0,0,1)); }
.plan-steps-row.is-open .plan-steps-caret { transform: rotate(180deg); }
.plan-steps-panel { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows var(--ql-m-base, 260ms) var(--ql-ease-move, cubic-bezier(.2,0,0,1)), visibility 0s linear var(--ql-m-base, 260ms); }
.plan-steps-row.is-open .plan-steps-panel { grid-template-rows: 1fr; visibility: visible; transition-delay: 0s; }
.plan-steps-panel > div { overflow: hidden; min-height: 0; }
.plan-steps-detail { margin: 0 0 12px 32px; padding: 2px 0 2px 12px; border-left: 2px solid var(--ql-hairline, rgba(17,17,16,.1)); font-size: var(--ql-t-14, .875rem); line-height: 1.55; color: var(--ql-text-2, #4a4944); overflow-wrap: anywhere; }
.plan-steps-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.plan-steps-empty { margin: 12px 0 0; font-size: var(--ql-t-14, .875rem); color: var(--ql-text-2, #4a4944); }
@media (prefers-reduced-motion: reduce) { .plan-steps-panel, .plan-steps-caret, .plan-steps-peek { transition: none; } }
`;

function Caret() {
  return <svg className="plan-steps-caret" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function Tick() {
  return <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export default function PlanSteps({ steps, onToggle, onOpen, defaultOpenId = null, stepsHeading = "Steps you tick", checkedHeading = "Checked for you", checkedHint = "The journal checks these on every trade. You do not tick them." }: PlanStepsProps) {
  const uid = useId();
  const [openId, setOpenId] = useState<string | null>(defaultOpenId);
  const toggle = (id: string) => {
    const open = openId !== id;
    setOpenId(open ? id : null);
    onToggle?.(id, open);
    if (open) onOpen?.(id);
  };
  const mine = steps.filter((s) => !s.checked);
  const auto = steps.filter((s) => s.checked);
  const row = (s: PlanStep, i: number, isAuto: boolean) => {
    const open = openId === s.id;
    const pid = `${uid}-${s.id}`;
    return (
      <li key={s.id} className={`plan-steps-row${open ? " is-open" : ""}`}>
        <button type="button" className={`plan-steps-b${isAuto ? " is-auto" : ""}`} aria-expanded={open} aria-controls={pid} onClick={() => toggle(s.id)}>
          {isAuto ? <span className="plan-steps-tick"><Tick /></span> : <b className="plan-steps-n">{i + 1}</b>}
          <span className="plan-steps-main">
            <span className="plan-steps-t">{isAuto && <span className="plan-steps-sr">Checked for you: </span>}{s.title}</span>
            {!isAuto && <span className="plan-steps-peek">{s.detail}</span>}
          </span>
          <Caret />
        </button>
        <div className="plan-steps-panel" id={pid} role="region" aria-label={s.title} aria-hidden={!open}>
          <div><p className="plan-steps-detail">{isAuto ? `Checked as: ${s.detail}` : s.detail}</p></div>
        </div>
      </li>
    );
  };
  return (
    <section className="plan-steps-root">
      <style>{css}</style>
      <div className="plan-steps-group">
        <h2 className="plan-steps-gh">{stepsHeading}</h2>
        {mine.length === 0 ? <p className="plan-steps-empty">No steps yet.</p> : <ul className="plan-steps-rows">{mine.map((s, i) => row(s, i, false))}</ul>}
      </div>
      {auto.length > 0 && (
        <div className="plan-steps-group">
          <h2 className="plan-steps-gh">{checkedHeading}</h2>
          <p className="plan-steps-hint">{checkedHint}</p>
          <ul className="plan-steps-rows">{auto.map((s, i) => row(s, i, true))}</ul>
        </div>
      )}
    </section>
  );
}

export function Demo() {
  const steps: PlanStep[] = [
    { id: "a", title: "Check the daily levels", detail: "Mark the prior high and low before the open. Write one line on where price sits." },
    { id: "b", title: "Wait for the first pullback", detail: "No entry in the first five minutes. Let the opening range form first." },
    { id: "c", title: "Size from the stop", detail: "Pick the stop first, then the size that risks one R. Never widen the stop." },
    { id: "d", title: "Stop after two losses", detail: "Two losing trades in a row ends the session. Close the platform and write the review." },
    { id: "e", title: "Every trade has a stop", detail: "a stop order is on the trade within one minute of entry", checked: true },
    { id: "f", title: "Risk at most one R", detail: "the loss at the stop is no more than one R", checked: true },
  ];
  return <div style={{ width: "min(100%, 640px)" }}><PlanSteps steps={steps} defaultOpenId="a" /></div>;
}
