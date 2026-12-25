"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * LimePricing (Retainer Pricing and Reserve Modal): an editorial pricing block with two tabs - a fixed monthly plan
 * and a team plan with a seats slider, need chips and a note - and a reserve modal that drifts in
 * (React 18/19 + TypeScript, no dependencies).
 * - Both main buttons open the same modal: phone and email with inline checks, then a thank-you.
 *   Nothing is sent anywhere: onReserve gives you the values to send yourself.
 * - Ink on ivory from the theme tokens, pill buttons, big rounded card. Green is used only for the live dot.
 */
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";

export type LimePlan = "monthly" | "custom";
export type LimeReserve = { plan: LimePlan; phone: string; email: string; seats?: number; chips?: string[]; brief?: string };

export type LimePricingProps = {
  tag?: string; heading?: string; quote?: string; trust?: string;
  /** How many generated avatar circles to draw in the social proof row. */
  avatars?: number;
  monthly?: { title: string; desc: string; price: string; period: string; cta: string; note: string; features: string[] };
  custom?: { title: string; desc: string; cta: string; note: string; features: string[] };
  tabs?: { monthly: string; custom: string };
  /** The seats slider. `price` is the made-up price per seat per month. */
  seats?: { min: number; max: number; step: number; value: number; price: number; currency: string };
  tiers?: { upTo: number; label: string }[];
  chips?: string[];
  modal?: { eyebrow: string; title: string; desc: string; submit: string; footer: string; doneTitle: string; doneText: string };
  defaultPlan?: LimePlan;
  onPlanChange?: (p: LimePlan) => void;
  onSeatsChange?: (n: number) => void;
  onChipsChange?: (chips: string[]) => void;
  onOpen?: (p: LimePlan) => void;
  onClose?: () => void;
  onReserve?: (data: LimeReserve) => void;
  className?: string; style?: CSSProperties;
};

const MONTHLY = { title: "Solo plan", desc: "Everything you need to keep a clear, honest journal. One person, every feature, pause any time.", price: "$19", period: "/m", cta: "Join the waitlist", note: "Early access, limited spots",
  features: ["Unlimited journal entries", "Daily and weekly review pages", "Tags, notes and attachments", "Import from CSV", "Private by default", "Export your data any time", "Light and dark themes", "Cancel or pause any time"] };
const CUSTOM = { title: "Team plan", desc: "A shared journal for a small desk. Pick the number of seats and what you need.", cta: "Request a team plan", note: "We reply within a day",
  features: ["Shared tags and templates", "Review sessions with comments", "Roles for each seat", "Central billing", "Priority support", "Admin export of all data", "Single sign-on on request", "Fixed price, no surprise invoices"] };
const TIERS = [{ upTo: 3, label: "A small desk" }, { upTo: 10, label: "A growing team" }, { upTo: 25, label: "A full floor" }, { upTo: Infinity, label: "Company wide" }];
const CHIPS = ["Shared journal", "Review sessions", "Exports", "Templates", "Reports", "Roles"];
const MODAL = { eyebrow: "EARLY ACCESS", title: "Join the waitlist", desc: "Leave your phone and email. We will reach out within a day.", submit: "Join the list", footer: "No payment now. Nothing is sent from this demo.", doneTitle: "You are on the list", doneText: "We will be in touch within a day." };

const Arrow = () => <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;

/** a small generated avatar: a gradient disc with one soft shape */
function Avatar({ i }: { i: number }) {
  const id = `lmp-av${i}`, a = 20 + i * 47;
  return (
    <svg viewBox="0 0 32 32" width="36" height="36" className="lmp-av" aria-hidden="true">
      <defs>
        <linearGradient id={id} gradientTransform={`rotate(${a})`}>
          <stop offset="0" style={{ stopColor: `color-mix(in srgb, var(--ql-text, #111110) ${14 + i * 9}%, var(--ql-surface-2, #eeede8))` }} />
          <stop offset="1" style={{ stopColor: `color-mix(in srgb, var(--ql-text, #111110) ${55 + i * 8}%, var(--ql-surface-2, #eeede8))` }} />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="16" fill={`url(#${id})`} />
      <circle cx={11 + (i % 3) * 4} cy={13} r={5} style={{ fill: "var(--ql-surface-1, #faf9f6)", opacity: 0.85 }} />
      <path d={`M3 32 Q16 ${16 + (i % 2) * 4} 29 32Z`} style={{ fill: "var(--ql-surface-1, #faf9f6)", opacity: 0.55 }} />
    </svg>
  );
}

export default function LimePricing({
  tag = "[PRICING]", heading = "Simple plans\nfor careful work",
  quote = "Calm tools for people who take their process seriously. Keep the record, learn from it, and move on.",
  trust = "Made up example copy", avatars = 4, monthly = MONTHLY, custom = CUSTOM,
  tabs = { monthly: "Monthly", custom: "Team" },
  seats = { min: 2, max: 30, step: 1, value: 5, price: 12, currency: "$" }, tiers = TIERS, chips = CHIPS, modal = MODAL,
  defaultPlan = "monthly",
  onPlanChange, onSeatsChange, onChipsChange, onOpen, onClose, onReserve,
  className, style,
}: LimePricingProps) {
  const [plan, setPlanS] = useState<LimePlan>(defaultPlan);
  const [amt, setAmt] = useState(seats.value);
  const [sel, setSel] = useState<string[]>([]);
  const [brief, setBrief] = useState("");
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [phone, setPhone] = useState(""); const [email, setEmail] = useState("");
  const [err, setErr] = useState<{ phone?: string; email?: string }>({});
  const phoneRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const setPlan = (p: LimePlan) => { setPlanS(p); onPlanChange?.(p); };
  const setSeats = (n: number) => { setAmt(n); onSeatsChange?.(n); };
  const toggleChip = (c: string) => {
    const n = sel.includes(c) ? sel.filter((x) => x !== c) : [...sel, c];
    setSel(n); onChipsChange?.(n);
  };
  const openModal = () => {
    openerRef.current = document.activeElement as HTMLElement | null;
    setOpen(true); onOpen?.(plan); later(() => phoneRef.current?.focus(), 300);
  };
  const closeModal = () => {
    setOpen(false); onClose?.(); openerRef.current?.focus();
    later(() => { setDone(false); setPhone(""); setEmail(""); setErr({}); }, 500);
  };
  const closeRef = useRef(closeModal); closeRef.current = closeModal;
  const openRef = useRef(open); openRef.current = open;
  useEffect(() => {
    const k = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape" && openRef.current) closeRef.current(); };
    document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k);
  }, []);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const er: typeof err = {};
    if (phone.replace(/\D/g, "").length < 7) er.phone = "Enter a valid phone number";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) er.email = "Enter a valid email address";
    setErr(er); if (er.phone || er.email) return;
    setDone(true);
    onReserve?.({ plan, phone, email, ...(plan === "custom" ? { seats: amt, chips: sel, brief } : null) });
    later(() => closeRef.current(), 2600);
  };
  const tabKey = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const p = plan === "monthly" ? "custom" : "monthly"; setPlan(p); (e.currentTarget.querySelector(`[data-plan="${p}"]`) as HTMLElement | null)?.focus(); }
  };

  const pct = ((amt - seats.min) / (seats.max - seats.min)) * 100;
  const tier = (tiers.find((t) => amt <= t.upTo) ?? tiers[tiers.length - 1])?.label;
  const total = amt * seats.price;
  const card = plan === "monthly" ? monthly : custom;

  return (
    <div className={"lmp" + (className ? " " + className : "")} style={style}>
      <style>{CSS}</style>
      <div className="lmp-page">
        <div className="lmp-main">
          <div className="lmp-left">
            <div>
              <div className="lmp-tag">{tag}</div>
              <h2 className="lmp-h">{heading.split("\n").map((l, i) => <span key={i}>{l}</span>)}</h2>
            </div>
            <div className="lmp-lb">
              <p className="lmp-quote">{quote}</p>
              <div className="lmp-proof">
                <div className="lmp-avs">{Array.from({ length: Math.min(6, avatars) }, (_, i) => <Avatar key={i} i={i} />)}</div>
                <div className="lmp-stars" role="img" aria-label="5 stars">{[0, 1, 2, 3, 4].map((i) => <svg key={i} viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18.3 5.5 22l1.7-7.4L1.5 9.6 9 8.9z" /></svg>)}</div>
              </div>
              <div className="lmp-trust">{trust}</div>
            </div>
          </div>
          <div className="lmp-right">
            <div className="lmp-tabs" role="tablist" onKeyDown={tabKey}>
              {(["monthly", "custom"] as LimePlan[]).map((p) => (
                <button key={p} type="button" role="tab" data-plan={p} aria-selected={plan === p} tabIndex={plan === p ? 0 : -1} className={"lmp-tab" + (plan === p ? " on" : "")} onClick={() => setPlan(p)}>
                  {p === "monthly"
                    ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" /></svg>
                    : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>}
                  {tabs[p]}
                </button>
              ))}
            </div>
            <div className="lmp-card" key={plan} role="tabpanel">
              <h3 className="lmp-ct">{card.title}</h3>
              <p className="lmp-cd">{card.desc}</p>
              {plan === "monthly" ? (
                <div className="lmp-price"><span>{monthly.price}</span><em>{monthly.period}</em></div>
              ) : (
                <>
                  <div className="lmp-field">
                    <div className="lmp-fh"><span className="lmp-fl">Seats</span><span className="lmp-fv">{amt}{amt >= seats.max ? "+" : ""}<i> = {seats.currency}{total.toLocaleString("en-US")}/m</i></span></div>
                    <input type="range" className="lmp-range" min={seats.min} max={seats.max} step={seats.step} value={amt} onChange={(e) => setSeats(+e.target.value)}
                      style={{ background: `linear-gradient(to right, var(--ql-accent, #111110) ${pct}%, var(--ql-hairline-strong, rgba(17,17,16,.22)) ${pct}%) center / 100% 4px no-repeat` }} aria-label="Seats" />
                    <div className="lmp-hint"><span>{seats.min}</span><span className="lmp-tier">{tier}</span><span>{seats.max}+</span></div>
                  </div>
                  <div className="lmp-field">
                    <div className="lmp-fh"><span className="lmp-fl">What do you need?</span></div>
                    <div className="lmp-chips">{chips.map((c) => <button key={c} type="button" aria-pressed={sel.includes(c)} className={"lmp-chip" + (sel.includes(c) ? " on" : "")} onClick={() => toggleChip(c)}>{c}</button>)}</div>
                    <textarea className="lmp-ta" value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Tell us about your desk and how you work. The clearer, the sharper our reply." aria-label="Notes" />
                  </div>
                </>
              )}
              <div className="lmp-act">
                <button type="button" className="lmp-btn" onClick={openModal}>{card.cta}<Arrow /></button>
                <span className="lmp-note">{plan === "monthly" && <i className="lmp-dot" />}{card.note}</span>
              </div>
              <div className="lmp-div" />
              <div className="lmp-ft">What is included</div>
              <ul className="lmp-feat">{card.features.map((f) => <li key={f}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" /></svg>{f}</li>)}</ul>
            </div>
          </div>
        </div>
      </div>

      <div className={"lmp-ov" + (open ? " on" : "")} onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }} aria-hidden={!open}>
        <div className={"lmp-modal" + (done ? " done" : "")} role="dialog" aria-modal="true" aria-label={modal.title}>
          <button type="button" className="lmp-x" aria-label="Close" onClick={closeModal}><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>
          {!done ? (
            <form onSubmit={submit} noValidate>
              <div className="lmp-eye"><i className="lmp-dot" />{modal.eyebrow}</div>
              <h4 className="lmp-mt">{modal.title}</h4>
              <p className="lmp-md">{modal.desc}</p>
              <label className="lmp-ff"><span className="lmp-flb">Phone number</span>
                <input ref={phoneRef} className={"lmp-in" + (err.phone ? " err" : "")} type="tel" autoComplete="tel" placeholder="+1 555 010 0199" value={phone} aria-invalid={!!err.phone}
                  onChange={(e) => { setPhone(e.target.value); setErr((x) => ({ ...x, phone: undefined })); }} />
                {err.phone && <span className="lmp-et" role="alert">{err.phone}</span>}</label>
              <label className="lmp-ff"><span className="lmp-flb">Email</span>
                <input className={"lmp-in" + (err.email ? " err" : "")} type="email" autoComplete="email" placeholder="you@example.com" value={email} aria-invalid={!!err.email}
                  onChange={(e) => { setEmail(e.target.value); setErr((x) => ({ ...x, email: undefined })); }} />
                {err.email && <span className="lmp-et" role="alert">{err.email}</span>}</label>
              <button type="submit" className="lmp-btn lmp-full">{modal.submit}<Arrow /></button>
              <p className="lmp-mf">{modal.footer}</p>
            </form>
          ) : (
            <div className="lmp-ok" role="status">
              <span className="lmp-tick"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
              <h4 className="lmp-mt">{modal.doneTitle}</h4>
              <p className="lmp-md">{modal.doneText}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function Demo() {
  return <LimePricing />;
}

const CSS = `
.lmp, .lmp *, .lmp *::before, .lmp *::after { box-sizing: border-box; }
.lmp button, .lmp input, .lmp textarea { font: inherit; color: inherit; }
.lmp { position: relative; width: 100%; color: var(--ql-text, #111110); font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; -webkit-tap-highlight-color: transparent; }
.lmp .lmp-page { padding: 56px 40px; container-type: inline-size; }
.lmp .lmp-main { max-width: 1100px; margin: 0 auto; display: grid; grid-template-columns: 340px 1fr; gap: 72px; }
.lmp .lmp-left { display: flex; flex-direction: column; justify-content: space-between; gap: 48px; }
.lmp .lmp-tag { font-size: var(--ql-t-11, .6875rem); font-weight: 600; letter-spacing: .12em; color: var(--ql-text-3, #6d6b64); margin-bottom: 18px; }
.lmp .lmp-h { margin: 0; font-family: var(--ql-font-display, inherit); font-size: var(--ql-t-56, 3.5rem); font-weight: 500; line-height: 1.04; letter-spacing: -.04em; display: flex; flex-direction: column; }
.lmp .lmp-quote { margin: 0 0 20px; font-size: var(--ql-t-14, .875rem); color: var(--ql-text-2, #4a4944); line-height: 1.6; }
.lmp .lmp-proof { display: flex; align-items: center; gap: 14px; margin-bottom: 8px; }
.lmp .lmp-avs { display: flex; }
.lmp .lmp-av { border-radius: 50%; box-shadow: 0 0 0 2px var(--ql-bg, #f3f2ee); margin-right: -10px; }
.lmp .lmp-av:last-child { margin-right: 0; }
.lmp .lmp-stars { display: flex; gap: 2px; margin-left: 16px; }
.lmp .lmp-stars svg { fill: var(--ql-text, #111110); }
.lmp .lmp-trust { font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); }

.lmp .lmp-tabs { display: inline-flex; gap: 4px; padding: 4px; margin-bottom: 14px; background: var(--ql-surface-2, #eeede8); border-radius: var(--ql-r-pill, 999px); }
.lmp .lmp-tab { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 20px; border: 0; border-radius: var(--ql-r-pill, 999px); font-size: var(--ql-t-14, .875rem); font-weight: 500; color: var(--ql-text-2, #4a4944); background: transparent; cursor: pointer; transition: background-color var(--ql-m-fast, 160ms), color var(--ql-m-fast, 160ms); }
.lmp .lmp-tab svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.lmp .lmp-tab.on { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
@media (hover: hover) { .lmp .lmp-tab:not(.on):hover { color: var(--ql-text, #111110); } }
.lmp .lmp-card { padding: 44px; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09), 0 8px 24px -8px rgba(17,17,16,.12)); animation: lmp-in var(--ql-m-move, 400ms) cubic-bezier(.2,.8,.2,1); }
@keyframes lmp-in { from { opacity: 0; transform: translateY(6px); } }
.lmp .lmp-ct { margin: 0 0 12px; font-family: var(--ql-font-display, inherit); font-size: var(--ql-t-28, 1.75rem); font-weight: 500; letter-spacing: -.03em; }
.lmp .lmp-cd { margin: 0 0 28px; font-size: var(--ql-t-14, .875rem); color: var(--ql-text-3, #6d6b64); line-height: 1.6; max-width: 440px; }
.lmp .lmp-price { display: flex; align-items: baseline; margin-bottom: 28px; }
.lmp .lmp-price span { font-family: var(--ql-font-display, inherit); font-size: var(--ql-t-56, 3.5rem); font-weight: 500; letter-spacing: -.04em; line-height: 1; }
.lmp .lmp-price em { font-style: normal; font-size: var(--ql-t-20, 1.25rem); color: var(--ql-text-3, #6d6b64); margin-left: 2px; }
.lmp .lmp-field { margin-bottom: 26px; }
.lmp .lmp-fh { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; }
.lmp .lmp-fl { font-size: var(--ql-t-11, .6875rem); font-weight: 600; text-transform: uppercase; letter-spacing: .1em; color: var(--ql-text-2, #4a4944); }
.lmp .lmp-fv { font-size: var(--ql-t-28, 1.75rem); letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
.lmp .lmp-fv i { font-style: normal; font-size: var(--ql-t-14, .875rem); color: var(--ql-text-3, #6d6b64); letter-spacing: 0; }
.lmp .lmp-range { display: block; width: 100%; height: 44px; margin: 0; outline: none; cursor: pointer; -webkit-appearance: none; appearance: none; border-radius: var(--ql-r-pill, 999px); }
.lmp .lmp-range::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; border-radius: 50%; background: var(--ql-accent, #111110); box-shadow: 0 0 0 4px var(--ql-surface-1, #faf9f6), var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); cursor: grab; transition: transform var(--ql-m-press, 150ms) ease; }
.lmp .lmp-range:active::-webkit-slider-thumb { cursor: grabbing; transform: scale(1.12); }
.lmp .lmp-range::-moz-range-thumb { width: 24px; height: 24px; border-radius: 50%; background: var(--ql-accent, #111110); border: 4px solid var(--ql-surface-1, #faf9f6); cursor: grab; }
.lmp .lmp-range:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.lmp .lmp-hint { display: flex; justify-content: space-between; gap: 10px; margin-top: 4px; font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); }
.lmp .lmp-tier { color: var(--ql-text, #111110); text-align: center; }
.lmp .lmp-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.lmp .lmp-chip { min-height: 44px; padding: 0 16px; font-size: var(--ql-t-13, .8125rem); font-weight: 500; color: var(--ql-text-2, #4a4944); background: var(--ql-surface-1, #faf9f6); border: 1px solid var(--ql-hairline-strong, rgba(17,17,16,.22)); border-radius: var(--ql-r-pill, 999px); cursor: pointer; user-select: none; transition: background-color var(--ql-m-fast, 160ms), color var(--ql-m-fast, 160ms), border-color var(--ql-m-fast, 160ms); }
@media (hover: hover) { .lmp .lmp-chip:hover { border-color: var(--ql-text-3, #6d6b64); color: var(--ql-text, #111110); } }
.lmp .lmp-chip.on { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); border-color: var(--ql-accent, #111110); }
.lmp .lmp-ta { display: block; width: 100%; min-height: 96px; resize: vertical; background: var(--ql-surface-1, #faf9f6); border: 1px solid var(--ql-hairline-strong, rgba(17,17,16,.22)); border-radius: var(--ql-r-2, 12px); padding: 14px 16px; font-size: var(--ql-t-13, .8125rem); line-height: 1.55; outline: none; transition: border-color var(--ql-m-fast, 160ms); }
.lmp .lmp-ta:focus { border-color: var(--ql-text, #111110); }
.lmp .lmp-act { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; }
.lmp .lmp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 48px; padding: 0 26px; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font-size: var(--ql-t-14, .875rem); font-weight: 500; cursor: pointer; transition: transform var(--ql-m-press, 150ms) ease, opacity var(--ql-m-fast, 160ms); }
.lmp .lmp-btn svg { transition: transform var(--ql-m-move, 400ms) ease; }
@media (hover: hover) { .lmp .lmp-btn:hover { opacity: .88; } .lmp .lmp-btn:hover svg { transform: translate(2px, -2px); } }
.lmp .lmp-btn:active { transform: scale(.98); }
.lmp button:focus-visible, .lmp .lmp-x:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 3px; }
.lmp .lmp-note { display: inline-flex; align-items: center; gap: 8px; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); }
.lmp .lmp-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ql-up, #0b6e4d); box-shadow: 0 0 0 3px var(--ql-up-wash, rgba(11,110,77,.09)); animation: lmp-pulse calc(var(--ql-m-move, 400ms) * 4.5) ease-in-out infinite; }
@keyframes lmp-pulse { 50% { opacity: .5; } }
.lmp .lmp-div { height: 1px; background: var(--ql-hairline, rgba(17,17,16,.1)); margin: 32px 0; }
.lmp .lmp-ft { font-size: var(--ql-t-14, .875rem); color: var(--ql-text-3, #6d6b64); margin-bottom: 16px; }
.lmp .lmp-feat { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; column-gap: 32px; row-gap: 14px; }
.lmp .lmp-feat li { display: flex; gap: 10px; font-size: var(--ql-t-13, .8125rem); line-height: 1.5; }
.lmp .lmp-feat svg { width: 16px; height: 16px; flex: none; margin-top: 1px; fill: none; stroke: var(--ql-text, #111110); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

.lmp .lmp-ov { position: fixed; inset: 0; z-index: 1000; display: flex; justify-content: center; align-items: center; background: color-mix(in srgb, var(--ql-text, #111110) 35%, transparent); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); opacity: 0; visibility: hidden; pointer-events: none; transition: opacity calc(var(--ql-m-move, 400ms) * 1.1) cubic-bezier(.22,1,.36,1), visibility 0s calc(var(--ql-m-move, 400ms) * 1.1); }
.lmp .lmp-ov.on { opacity: 1; visibility: visible; pointer-events: auto; transition-delay: 0s; }
.lmp .lmp-modal { position: relative; width: 92%; max-width: 420px; max-height: calc(100% - 32px); overflow: auto; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); padding: 36px; opacity: 0; transform: translateY(-60px) rotate(-4deg) scale(.94); transition: transform calc(var(--ql-m-move, 400ms) * 1.75) cubic-bezier(.22,1,.36,1), opacity calc(var(--ql-m-move, 400ms) * 1.4) cubic-bezier(.22,1,.36,1); }
.lmp .lmp-ov.on .lmp-modal { opacity: 1; transform: none; animation: lmp-drift calc(var(--ql-m-move, 400ms) * 15) ease-in-out calc(var(--ql-m-move, 400ms) * 2) infinite alternate; }
@keyframes lmp-drift { from { transform: translateY(0) rotate(0deg); } to { transform: translateY(-6px) rotate(.4deg); } }
.lmp .lmp-x { position: absolute; top: 8px; right: 8px; width: 44px; height: 44px; display: grid; place-items: center; border: 0; background: none; border-radius: 50%; color: var(--ql-text-3, #6d6b64); cursor: pointer; transition: color var(--ql-m-fast, 160ms), background-color var(--ql-m-fast, 160ms); }
.lmp .lmp-x path { fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; }
@media (hover: hover) { .lmp .lmp-x:hover { color: var(--ql-text, #111110); background: var(--ql-surface-2, #eeede8); } }
.lmp .lmp-eye { display: flex; align-items: center; gap: 10px; font-size: var(--ql-t-11, .6875rem); font-weight: 600; letter-spacing: .12em; color: var(--ql-text-2, #4a4944); margin-bottom: 16px; }
.lmp .lmp-mt { margin: 0 0 10px; font-family: var(--ql-font-display, inherit); font-size: var(--ql-t-28, 1.75rem); font-weight: 500; letter-spacing: -.03em; }
.lmp .lmp-md { margin: 0 0 24px; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); line-height: 1.55; }
.lmp .lmp-ff { display: block; margin-bottom: 16px; }
.lmp .lmp-flb { display: block; font-size: var(--ql-t-11, .6875rem); font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: var(--ql-text-2, #4a4944); margin-bottom: 8px; }
.lmp .lmp-in { display: block; width: 100%; min-height: 48px; background: var(--ql-surface-1, #faf9f6); border: 1px solid var(--ql-hairline-strong, rgba(17,17,16,.22)); border-radius: var(--ql-r-2, 12px); padding: 0 14px; font-size: var(--ql-t-14, .875rem); outline: none; transition: border-color var(--ql-m-fast, 160ms); }
.lmp .lmp-in:focus { border-color: var(--ql-text, #111110); }
.lmp .lmp-in.err { border-color: var(--ql-down, #b3261e); background: var(--ql-down-wash, rgba(179,38,30,.08)); }
.lmp .lmp-et { display: block; margin-top: 6px; font-size: var(--ql-t-12, .75rem); color: var(--ql-down, #b3261e); }
.lmp .lmp-full { width: 100%; margin-top: 8px; }
.lmp .lmp-mf { margin: 20px 0 0; padding-top: 20px; border-top: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); line-height: 1.5; }
.lmp .lmp-ok { text-align: center; padding: 18px 0 6px; }
.lmp .lmp-ok .lmp-md { margin-bottom: 0; }
.lmp .lmp-tick { width: 48px; height: 48px; margin: 0 auto 18px; display: grid; place-items: center; border-radius: 50%; background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); animation: lmp-pop var(--ql-m-move, 400ms) cubic-bezier(.34,1.56,.64,1); }
.lmp .lmp-tick path { fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
@keyframes lmp-pop { from { transform: scale(.4); } }

@container (max-width: 860px) {
  .lmp .lmp-main { grid-template-columns: 1fr; gap: 40px; }
  .lmp .lmp-h { font-size: var(--ql-t-40, 2.5rem); }
  .lmp .lmp-feat { grid-template-columns: 1fr; }
  .lmp .lmp-card { padding: 28px 22px; }
}
@container (max-width: 500px) {
  .lmp .lmp-h { font-size: var(--ql-t-28, 1.75rem); }
  .lmp .lmp-price span { font-size: var(--ql-t-40, 2.5rem); }
  .lmp .lmp-hint { font-size: var(--ql-t-11, .6875rem); }
}
@media (max-width: 500px) { .lmp .lmp-page { padding: 32px 16px; } .lmp .lmp-modal { padding: 28px 22px; } }
@media (prefers-reduced-motion: reduce) {
  .lmp .lmp-ov.on .lmp-modal, .lmp .lmp-card, .lmp .lmp-dot, .lmp .lmp-tick { animation: none; }
  .lmp .lmp-modal, .lmp .lmp-ov, .lmp .lmp-btn svg { transition-duration: .01ms !important; }
}
`;
