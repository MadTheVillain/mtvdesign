// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from "react";

export type FAQItem = { id: string; question: string; /** A blank line starts a new paragraph. */ answer: string };
export type ContactMessage = { email: string; message: string };
export type FAQLabels = {
  eyebrow: string; title: string; helpTitle: string; helpText: string; contact: string;
  fieldMessage: string; fieldEmail: string; send: string; sending: string; cancel: string; done: string; retry: string;
  sent: string; invalidMessage: string; invalidEmail: string; failed: string;
};

export type FAQCardProps = {
  items?: FAQItem[];
  /** Ids open on first render. */
  defaultOpen?: string[];
  /** Let several answers stay open. Default: one at a time. */
  allowMultiple?: boolean;
  labels?: Partial<FAQLabels>;
  /**
   * Called once per send with the form values. Nothing is sent by this component: your function decides what
   * happens. Return a promise to show the sending state; throw or reject to show the error state.
   */
  onSubmit?: (msg: ContactMessage) => void | Promise<void>;
  onToggle?: (id: string, open: boolean) => void;
  onContact?: () => void;
  className?: string;
  style?: CSSProperties;
};

export const FAQ_ITEMS: FAQItem[] = [
  { id: "broker", question: "Do I have to connect a broker?", answer: "No. You can log trades by hand, import a file, or connect later. The journal works the same way either way." },
  { id: "r", question: "Why track R instead of dollars?", answer: "R is your result divided by what you risked. It lets you compare a small day with a big one.\n\nDollars and R are shown side by side, and never added together." },
  { id: "day", question: "What counts as a trading day?", answer: "A futures day runs from the evening session open to the next afternoon, so an evening trade belongs to the next day." },
  { id: "rules", question: "Can I set my own rules?", answer: "Yes. You write the rules, like a max loss in R or a number of trades, and the journal only reminds you. It never decides for you." },
  { id: "private", question: "Is my journal private?", answer: "Your notes and trades are yours. Only you can read them, unless you choose to share a result." },
];

const L0: FAQLabels = {
  eyebrow: "FAQ", title: "Questions traders often ask",
  helpTitle: "Still have a question?", helpText: "Write to us and a real person will reply, usually within a day.", contact: "Contact us",
  fieldMessage: "Your message", fieldEmail: "Email for the reply", send: "Send", sending: "Sending", cancel: "Cancel", done: "Done", retry: "Try again",
  sent: "Sent. We will reply by email, usually within a day.",
  invalidMessage: "Write a few words about your question.", invalidEmail: "Enter an email like name@example.com.",
  failed: "That did not send. Your message is still here, so you can try again.",
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
type Phase = "idle" | "sending" | "sent" | "error";

export default function FAQCard({
  items = FAQ_ITEMS, defaultOpen = ["r"], allowMultiple = false, labels, onSubmit, onToggle, onContact, className, style,
}: FAQCardProps) {
  const L = { ...L0, ...labels };
  const uid = useId().replace(/:/g, "");
  const [open, setOpen] = useState<Set<string>>(() => new Set(defaultOpen));
  const [asking, setAsking] = useState(false);
  const [form, setForm] = useState({ email: "", message: "" });
  const [bad, setBad] = useState<{ email?: boolean; message?: boolean }>({});
  const [phase, setPhase] = useState<Phase>("idle");
  const listRef = useRef<HTMLDivElement>(null);
  const msgRef = useRef<HTMLTextAreaElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const toggle = (id: string) => {
    const was = open.has(id);
    const next = new Set(allowMultiple ? open : []);
    if (was) next.delete(id); else next.add(id);
    setOpen(next);
    onToggle?.(id, !was);
  };
  const onRowKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    const btns = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>(".qlfq-q") ?? []);
    const i = btns.indexOf(e.currentTarget);
    if (e.key === "Home" || e.key === "End") { e.preventDefault(); btns[e.key === "Home" ? 0 : btns.length - 1]?.focus(); return; }
    if (!step || i < 0) return;
    e.preventDefault(); btns[(i + step + btns.length) % btns.length]?.focus();
  };

  const startAsking = () => { setAsking(true); setPhase("idle"); setBad({}); onContact?.(); requestAnimationFrame(() => msgRef.current?.focus()); };
  const stopAsking = () => { setAsking(false); setPhase("idle"); setBad({}); requestAnimationFrame(() => ctaRef.current?.focus()); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy.current) return; // a second tap or Enter while sending does nothing
    const flags = { message: form.message.trim().length < 4, email: !EMAIL.test(form.email.trim()) };
    setBad(flags);
    if (flags.message || flags.email) { (flags.message ? msgRef.current : document.getElementById(uid + "-email"))?.focus(); return; }
    busy.current = true; setPhase("sending");
    try {
      await onSubmit?.({ email: form.email.trim(), message: form.message.trim() });
      if (!alive.current) return;
      setPhase("sent"); setForm({ email: "", message: "" });
    } catch {
      if (!alive.current) return;
      setPhase("error");
    } finally { busy.current = false; }
  };

  const sending = phase === "sending";
  return (
    <div className={"qlfq-root" + (className ? " " + className : "")} style={style}>
      <style>{CSS}</style>
      <section className="qlfq-card" aria-label={L.title}>
        <div className="qlfq-side">
          <div>
            <p className="qlfq-eyebrow"><span className="qlfq-dot" aria-hidden="true" />{L.eyebrow}</p>
            <h2 className="qlfq-title">{L.title}</h2>
          </div>
          <div className="qlfq-help">
            {!asking ? (
              <>
                <p className="qlfq-help-title">{L.helpTitle}</p>
                <p className="qlfq-help-text">{L.helpText}</p>
                <button type="button" className="qlfq-cta" ref={ctaRef} onClick={startAsking}>{L.contact}</button>
              </>
            ) : phase === "sent" ? (
              <div className="qlfq-sent" role="status">
                <p>{L.sent}</p>
                <button type="button" className="qlfq-ghost" onClick={stopAsking}>{L.done}</button>
              </div>
            ) : (
              <form className="qlfq-form" onSubmit={submit} noValidate aria-busy={sending}>
                <label htmlFor={uid + "-msg"}>{L.fieldMessage}</label>
                <textarea id={uid + "-msg"} ref={msgRef} rows={3} value={form.message} disabled={sending} aria-invalid={bad.message || undefined}
                  aria-describedby={bad.message ? uid + "-msg-err" : undefined} onChange={(e) => { setForm({ ...form, message: e.target.value }); setBad((b) => ({ ...b, message: false })); }} />
                {bad.message && <p className="qlfq-err" id={uid + "-msg-err"}>{L.invalidMessage}</p>}
                <label htmlFor={uid + "-email"}>{L.fieldEmail}</label>
                <input id={uid + "-email"} type="email" autoComplete="email" value={form.email} disabled={sending} aria-invalid={bad.email || undefined}
                  aria-describedby={bad.email ? uid + "-email-err" : undefined} onChange={(e) => { setForm({ ...form, email: e.target.value }); setBad((b) => ({ ...b, email: false })); }} />
                {bad.email && <p className="qlfq-err" id={uid + "-email-err"}>{L.invalidEmail}</p>}
                {phase === "error" && <p className="qlfq-err" role="alert">{L.failed}</p>}
                <div className="qlfq-actions">
                  <button type="submit" className="qlfq-cta" disabled={sending} aria-disabled={sending}>{sending ? L.sending + "..." : phase === "error" ? L.retry : L.send}</button>
                  <button type="button" className="qlfq-ghost" disabled={sending} onClick={stopAsking}>{L.cancel}</button>
                </div>
              </form>
            )}
          </div>
        </div>
        <div className="qlfq-list" ref={listRef}>
          {items.map((it, n) => {
            const isOpen = open.has(it.id);
            return (
              <div key={it.id} className={"qlfq-item" + (isOpen ? " qlfq-open" : "")}>
                <h3>
                  <button type="button" className="qlfq-q" id={`${uid}-q-${it.id}`} aria-expanded={isOpen} aria-controls={`${uid}-a-${it.id}`} onClick={() => toggle(it.id)} onKeyDown={onRowKey}>
                    <span className="qlfq-n">{String(n + 1).padStart(2, "0")}</span>
                    <span className="qlfq-qt">{it.question}</span>
                    <svg className="qlfq-pm" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M2.5 8h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                      <path className="qlfq-v" d="M8 2.5v11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </button>
                </h3>
                <div className="qlfq-a" id={`${uid}-a-${it.id}`} role="region" aria-labelledby={`${uid}-q-${it.id}`}>
                  <div className="qlfq-a-in">{it.answer.split(/\n\s*\n/).map((p, k) => <p key={k}>{p}</p>)}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "48px 24px" }}>
      <FAQCard onSubmit={() => new Promise<void>((ok) => setTimeout(ok, 700))} />
    </div>
  );
}

const CSS = `
.qlfq-root { width: min(1040px, 100%); container-type: inline-size; font-family: var(--ql-font, Inter, system-ui, sans-serif); color: var(--ql-text, #111110); -webkit-font-smoothing: antialiased; }
.qlfq-root, .qlfq-root * { box-sizing: border-box; }
:where(.qlfq-root) :where(p, h2, h3) { margin: 0; }
:where(.qlfq-root) button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.qlfq-root :focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 2px; }
.qlfq-card { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 48px; padding: 52px 44px 52px 52px; border-radius: calc(var(--ql-r-4, 24px) + 8px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
.qlfq-side { min-width: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 40px; }
.qlfq-eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: var(--ql-t-12, .75rem); font-weight: 600; letter-spacing: .02em; }
.qlfq-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ql-text, #111110); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ql-text, #111110) 14%, transparent); }
.qlfq-title { margin-top: 16px; font-family: var(--ql-font-display, inherit); font-weight: 500; font-size: clamp(2rem, 4cqw, var(--ql-t-40, 2.5rem)); line-height: 1.1; letter-spacing: -.025em; max-width: 11em; text-wrap: balance; }
.qlfq-help-title { font-size: var(--ql-t-20, 1.25rem); font-weight: 600; letter-spacing: -.015em; }
.qlfq-help-text { margin-top: 8px; font-size: var(--ql-t-14, .875rem); line-height: 1.55; color: var(--ql-text-2, #4a4944); max-width: 24em; }
.qlfq-cta { margin-top: 20px; min-height: 44px; padding: 0 22px; display: inline-flex; align-items: center; justify-content: center; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font-size: var(--ql-t-14, .875rem); font-weight: 600; box-shadow: 0 1px 0 rgba(255,255,255,.18) inset, 0 8px 18px -8px color-mix(in srgb, var(--ql-text, #111110) 60%, transparent); transition: transform var(--ql-m-press, 150ms), opacity var(--ql-m-fast, 160ms); }
.qlfq-cta:hover:not(:disabled) { opacity: .88; }
.qlfq-cta:active:not(:disabled) { transform: scale(.97); }
.qlfq-cta:disabled { opacity: .55; cursor: default; }
.qlfq-ghost { min-height: 44px; padding: 0 16px; border-radius: var(--ql-r-pill, 999px); font-size: var(--ql-t-14, .875rem); font-weight: 600; color: var(--ql-text-2, #4a4944); transition: background var(--ql-m-fast, 160ms); }
.qlfq-ghost:hover:not(:disabled) { background: var(--ql-surface-2, #eeede8); color: var(--ql-text, #111110); }
.qlfq-ghost:disabled { opacity: .5; cursor: default; }
.qlfq-form { display: grid; gap: 6px; animation: qlfq-in var(--ql-m-move, 320ms) cubic-bezier(.16,1,.3,1); }
.qlfq-form label { margin-top: 6px; font-size: var(--ql-t-13, .8125rem); font-weight: 500; color: var(--ql-text-3, #6d6b64); }
.qlfq-form textarea, .qlfq-form input { width: 100%; min-height: 44px; padding: 11px 14px; border: 0; border-radius: var(--ql-r-2, 12px); background: var(--ql-surface-2, #eeede8); box-shadow: inset 0 0 0 1px var(--ql-hairline, rgba(17,17,16,.1)); font: inherit; font-size: var(--ql-t-14, .875rem); line-height: 1.45; color: var(--ql-text, #111110); resize: vertical; }
.qlfq-form textarea:disabled, .qlfq-form input:disabled { opacity: .6; }
.qlfq-form [aria-invalid="true"] { box-shadow: inset 0 0 0 1.5px var(--ql-down, #b3261e); }
.qlfq-err { font-size: var(--ql-t-13, .8125rem); line-height: 1.4; color: var(--ql-down, #b3261e); }
.qlfq-actions { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
.qlfq-actions .qlfq-cta { margin-top: 0; }
.qlfq-sent { animation: qlfq-in var(--ql-m-move, 320ms) cubic-bezier(.16,1,.3,1); }
.qlfq-sent p { font-size: var(--ql-t-14, .875rem); line-height: 1.5; padding: 12px 14px; border-radius: var(--ql-r-2, 12px); background: var(--ql-up-wash, rgba(11,110,77,.1)); color: var(--ql-up, #0b6e4d); font-weight: 500; }
.qlfq-sent .qlfq-ghost { margin-top: 12px; margin-left: -8px; }
.qlfq-list { display: grid; gap: 8px; align-content: start; min-width: 0; }
.qlfq-item { border-radius: var(--ql-r-3, 16px); background: var(--ql-surface-2, #eeede8); transition: background var(--ql-m-move, 320ms); }
.qlfq-item.qlfq-open { box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); }
@media (hover: hover) { .qlfq-item:not(.qlfq-open):hover { background: var(--ql-surface-3, #e5e3dc); } }
.qlfq-q { width: 100%; min-height: 64px; display: grid; grid-template-columns: 36px 1fr 20px; align-items: center; gap: 10px; padding: 14px 22px; text-align: left; border-radius: var(--ql-r-3, 16px); }
.qlfq-q:focus-visible { outline-offset: -2px; }
.qlfq-n { font-size: var(--ql-t-14, .875rem); color: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; }
.qlfq-qt { font-size: var(--ql-t-16, 1rem); font-weight: 500; letter-spacing: -.01em; line-height: 1.35; }
.qlfq-pm .qlfq-v { transform-origin: 8px 8px; transition: transform 400ms cubic-bezier(.16,1,.3,1); }
.qlfq-open .qlfq-pm .qlfq-v { transform: scaleY(0); }
.qlfq-a { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 420ms cubic-bezier(.16,1,.3,1); }
.qlfq-open .qlfq-a { grid-template-rows: 1fr; }
.qlfq-a-in { overflow: hidden; min-height: 0; padding: 0 56px 0 68px; opacity: 0; visibility: hidden; transition: opacity 240ms, padding 420ms cubic-bezier(.16,1,.3,1), visibility 0s linear 420ms; }
.qlfq-open .qlfq-a-in { opacity: 1; visibility: visible; padding-bottom: 20px; transition-delay: 60ms, 0s, 0s; }
.qlfq-a-in p { margin-top: -6px; font-size: var(--ql-t-14, .875rem); line-height: 1.6; color: var(--ql-text-2, #4a4944); max-width: 60ch; text-wrap: pretty; }
.qlfq-a-in p + p { margin-top: 10px; }
@keyframes qlfq-in { from { opacity: 0; transform: translateY(-4px); } }
@container (max-width: 820px) {
  .qlfq-card { grid-template-columns: minmax(0, 1fr); gap: 28px; padding: 32px 18px; }
  .qlfq-side { display: contents; }
  .qlfq-side > div:first-child { order: 1; }
  .qlfq-list { order: 2; }
  .qlfq-help { order: 3; }
  .qlfq-q { padding: 12px 16px; grid-template-columns: 28px 1fr 20px; }
  .qlfq-a-in { padding-left: 54px; padding-right: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .qlfq-root *, .qlfq-root *::before, .qlfq-root *::after { animation: none !important; transition: none !important; }
}
`;
