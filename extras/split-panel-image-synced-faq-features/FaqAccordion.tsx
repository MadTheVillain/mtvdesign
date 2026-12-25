"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useId, useState, type CSSProperties } from "react";

/* A split panel: an accordion on the left, a soft blurred picture on the right
   that cross-fades to match the open item. One item open at a time.
   The pictures are drawn in code (blurred shapes in ink tones), no files needed. */

export type FaqItem = {
  num: string;
  question: string;
  answer: string;
  /** Seed for the generated picture on the right (any whole number). */
  art: number;
};

const DEFAULT_ITEMS: FaqItem[] = [
  { num: "01", question: "What is a trade journal?", art: 1,
    answer: "A place to write down each trade with the reason you took it, the plan, and how it ended. Over time it shows which habits help and which cost you money." },
  { num: "02", question: "Can I change the fields?", art: 2,
    answer: "Yes. Every field has a name, a type and an order that you control. Add a tag, hide a column or rename a label and your old entries keep working." },
  { num: "03", question: "Does it work on my phone?", art: 3,
    answer: "Yes. The layout adapts down to 320 px wide. Tap targets stay large and the text stays easy to read." },
  { num: "04", question: "Can I export my notes?", art: 4,
    answer: "Yes. Export everything as plain files at any time. Your notes are yours and you can take them anywhere." },
  { num: "05", question: "Do the parts work together?", art: 5,
    answer: "They share the same tokens, spacing and timing, so a chart, a table and a note card placed side by side look like one page." },
];

export type FaqAccordionProps = {
  /** Small label above the list. */
  eyebrow?: string;
  items?: FaqItem[];
  /** Index open at first. Use -1 for all closed. */
  defaultOpen?: number;
  /** Height of the whole piece. Default fills the parent. */
  height?: number | string;
  className?: string;
  style?: CSSProperties;
};

function rnd(seed: number) {
  let s = (Math.abs(seed) * 9301 + 49297) % 233280;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

/** Big soft blobs in ink tones. They are blurred by CSS. */
function Blobs({ seed }: { seed: number }) {
  const r = rnd(seed * 17 + 3);
  const tones = ["var(--ql-text, #111110)", "var(--ql-text-3, #6d6b64)", "var(--ql-surface-1, #faf9f6)", "var(--ql-text-2, #3d3c38)"];
  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => (
        <circle key={i} cx={r() * 400} cy={r() * 400} r={60 + r() * 110} fill={tones[i % tones.length]} opacity={0.35 + r() * 0.5} />
      ))}
    </svg>
  );
}

export default function FaqAccordion({
  eyebrow = "questions",
  items = DEFAULT_ITEMS,
  defaultOpen = 0,
  height,
  className,
  style,
}: FaqAccordionProps) {
  const uid = useId();
  const [active, setActive] = useState<number | null>(defaultOpen >= 0 ? defaultOpen : null);
  const [lastImg, setLastImg] = useState<number>(Math.max(0, defaultOpen));

  const onClick = (i: number) => {
    if (active === i) { setActive(null); return; }
    setActive(i);
    setLastImg(i);
  };

  return (
    <div className={`spfaq${className ? ` ${className}` : ""}`} style={{ ...(height !== undefined ? { height } : null), ...style }}>
      <style>{CSS}</style>
      <section className="spfaq-left">
        <span className="spfaq-eyebrow">{eyebrow}</span>
        <div className="spfaq-list">
          {items.map((it, i) => {
            const open = active === i;
            return (
              <div key={it.num} className={`spfaq-item${open ? " open" : ""}`}>
                <h3 className="spfaq-h">
                  <button type="button" className="spfaq-row" aria-expanded={open}
                    aria-controls={`${uid}-p${i}`} id={`${uid}-b${i}`} onClick={() => onClick(i)}>
                    <span className="spfaq-num">{it.num}</span>
                    <span className="spfaq-q">{it.question}</span>
                    <span className="spfaq-icon" aria-hidden="true"><span className="spfaq-v" /><span className="spfaq-hz" /></span>
                  </button>
                </h3>
                <div className="spfaq-body" id={`${uid}-p${i}`} role="region" aria-labelledby={`${uid}-b${i}`}>
                  <span />
                  <div className="spfaq-wrap"><div className="spfaq-content"><p>{it.answer}</p></div></div>
                  <span />
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <aside className="spfaq-right" aria-hidden="true">
        {items.map((it, i) => (
          <div key={it.num} className={`spfaq-art${lastImg === i ? " active" : ""}`}><Blobs seed={it.art} /></div>
        ))}
      </aside>
    </div>
  );
}

export function Demo() {
  return <div style={{ height: "100vh", padding: 16, boxSizing: "border-box" }}><FaqAccordion /></div>;
}

const CSS = `
:where(.spfaq) *, :where(.spfaq) *::before, :where(.spfaq) *::after { box-sizing: border-box; }
:where(.spfaq) :where(button) { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-align: left; }
:where(.spfaq) :where(h3, p) { margin: 0; font-weight: inherit; }
.spfaq { display: grid; grid-template-columns: 1fr 1fr; width: 100%; height: 100%; min-height: 420px; overflow: hidden;
  border-radius: var(--ql-r-4, 20px); background: var(--ql-surface-1, #faf9f6); color: var(--ql-text, #111110);
  box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; }
.spfaq-left { padding: 56px 64px; display: flex; flex-direction: column; min-width: 0; overflow: auto; }
.spfaq-eyebrow { font-family: var(--ql-font-mono, ui-monospace, Menlo, monospace); font-size: var(--ql-t-12, .75rem); font-weight: 700; letter-spacing: .04em; text-transform: uppercase; margin-bottom: auto; padding-bottom: 24px; }
.spfaq-item { border-bottom: 1px solid var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.spfaq-row { width: 100%; min-height: 64px; display: grid; grid-template-columns: 40px 1fr 22px; column-gap: 24px; align-items: center; padding: 12px 0;
  opacity: .45; transition: opacity calc(var(--ql-m-move, 400ms) * .875) cubic-bezier(.22,1,.36,1); }
.spfaq-item.open .spfaq-row { opacity: 1; }
.spfaq-item:not(.open) .spfaq-row:hover { opacity: .75; }
.spfaq-row:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; opacity: 1; }
.spfaq-num { font-family: var(--ql-font-mono, ui-monospace, Menlo, monospace); font-size: var(--ql-t-12, .75rem); font-weight: 700; line-height: 1; }
.spfaq-q { font-size: var(--ql-t-18, 1.125rem); letter-spacing: -.01em; line-height: 1.25; }
.spfaq-icon { position: relative; width: 14px; height: 14px; justify-self: end; }
.spfaq-v, .spfaq-hz { position: absolute; background: currentColor; transition: transform calc(var(--ql-m-move, 400ms) * .875) cubic-bezier(.22,1,.36,1); }
.spfaq-v { left: 50%; top: 0; width: 1.5px; height: 100%; transform: translateX(-50%); }
.spfaq-hz { left: 0; top: 50%; width: 100%; height: 1.5px; transform: translateY(-50%); }
.spfaq-item.open .spfaq-v { transform: translateX(-50%) rotate(90deg); }
.spfaq-item.open .spfaq-hz { transform: translateY(-50%) rotate(180deg); }
.spfaq-body { display: grid; grid-template-columns: 40px 1fr 22px; column-gap: 24px; }
.spfaq-wrap { display: grid; grid-template-rows: 0fr; transition: grid-template-rows calc(var(--ql-m-move, 400ms) * 1.25) cubic-bezier(.22,1,.36,1); }
.spfaq-item.open .spfaq-wrap { grid-template-rows: 1fr; }
.spfaq-content { overflow: hidden; min-height: 0; visibility: hidden; transition: visibility 0s linear calc(var(--ql-m-move, 400ms) * 1.25); }
.spfaq-item.open .spfaq-content { visibility: visible; transition-delay: 0s; }
.spfaq-body p { padding: 0 0 26px; font-size: var(--ql-t-15, .9375rem); line-height: 1.5; color: var(--ql-text-2, #3d3c38); }
.spfaq-right { position: relative; overflow: hidden; background: var(--ql-surface-3, #e5e3dc); min-height: 0; }
.spfaq-art { position: absolute; inset: 0; opacity: 0; filter: blur(28px); transform: scale(1.18);
  transition: opacity calc(var(--ql-m-move, 400ms) * 2) cubic-bezier(.22,1,.36,1), transform calc(var(--ql-m-move, 400ms) * 3) cubic-bezier(.22,1,.36,1); }
.spfaq-art svg { display: block; width: 100%; height: 100%; }
.spfaq-art.active { opacity: 1; transform: scale(1.1); }
@media (max-width: 900px) {
  .spfaq { grid-template-columns: 1fr; grid-template-rows: 1fr 32%; }
  .spfaq-left { padding: 28px 20px; }
  .spfaq-row { grid-template-columns: 28px 1fr 22px; column-gap: 14px; }
  .spfaq-body { grid-template-columns: 28px 1fr 22px; column-gap: 14px; }
  .spfaq-q { font-size: var(--ql-t-16, 1rem); }
}
@media (prefers-reduced-motion: reduce) {
  .spfaq-wrap, .spfaq-row, .spfaq-v, .spfaq-hz, .spfaq-art, .spfaq-content { transition-duration: 1ms; transition-delay: 0s; }
}
`;
