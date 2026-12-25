// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue (merges flex-grow-benefits-reveal and collapsing-cards-accordion)
import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactElement } from "react";

export type AccordionCard = {
  wordmark: string;                       // short label, shown vertical on a closed card
  title: string;                          // headline of the open card
  desc: string;                           // text of the open card
  stat?: string;                          // small pill on the open card
  href?: string;                          // optional link target for the action
};

export type FlexAccordionCardsProps = {
  eyebrow?: string;
  headline?: [string, string];
  blurb?: string;
  cards?: AccordionCard[];
  ctaLabel?: string;
  defaultActiveIndex?: number;            // uncontrolled start
  activeIndex?: number;                   // control the open card from outside
  onActiveIndexChange?: (index: number) => void;
  onCtaClick?: (card: AccordionCard, index: number) => void;
  openOnHover?: boolean;                  // mouse hover opens a card too (not touch)
  className?: string;
  style?: CSSProperties;
};

const CARDS: AccordionCard[] = [
  { wordmark: "Plan", title: "Write the plan before the open", desc: "One page: bias, levels, the one setup you trade and the risk in R. If it is not written down, it is not a plan.", stat: "1R risk per trade" },
  { wordmark: "Size", title: "Risk the same R every time", desc: "Think in R, not in dollars. A loss is then just a loss, and a win is just a win. Nothing to chase.", stat: "Stop at 2R down" },
  { wordmark: "Rules", title: "Prop firm rules, always in view", desc: "The daily loss limit and the max drawdown sit next to your trades, so you see them before you click.", stat: "4 rules tracked" },
  { wordmark: "Review", title: "A weekly review that gets done", desc: "Sunday, twenty minutes: best trade, worst trade, one lesson. The lesson goes into next week's plan.", stat: "20 min a week" },
  { wordmark: "Streak", title: "Count days you followed the plan", desc: "Not days you won. The streak rewards process, so a red day with a clean plan still counts.", stat: "Demo streak: 6 days" },
];

/* Generated art, no pictures: five simple SVG patterns drawn with currentColor. */
function Art({ n }: { n: number }) {
  const v = n % 5, dots: ReactElement[] = [];
  if (v === 0) for (let y = 0; y < 6; y++) for (let x = 0; x < 10; x++) dots.push(<circle key={x + "-" + y} cx={12 + x * 20} cy={20 + y * 16} r={1.5 + ((x * 3 + y * 5) % 4) * 0.9} />);
  return (
    <svg className="qlfa-art" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="currentColor">
      {v === 0 && dots}
      {v === 1 && [0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={14 + i * 23} y={104 - (14 + i * i * 1.3 + (i % 2) * 8)} width="14" height={14 + i * i * 1.3 + (i % 2) * 8} rx="4" opacity={0.25 + i * 0.09} />)}
      {v === 2 && [1, 2, 3, 4, 5].map((i) => <circle key={i} cx="100" cy="60" r={i * 13} fill="none" stroke="currentColor" strokeWidth="2" opacity={1.1 - i * 0.17} />)}
      {v === 3 && Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${-20 + i * 24} 130L${40 + i * 24} -10`} stroke="currentColor" strokeWidth={i % 3 === 0 ? 5 : 2} opacity={0.35 + (i % 4) * 0.15} />)}
      {v === 4 && [0, 1, 2, 3, 4].map((i) => <rect key={i} x={20 + i * 22} y={86 - i * 16} width="46" height="22" rx="7" opacity={0.28 + i * 0.16} />)}
    </svg>
  );
}

export default function FlexAccordionCards({
  eyebrow = "Daily process", headline = ["Plan the day,", "review the week"],
  blurb = "Five habits that turn a pile of trades into a process you can check. Open a card to read the rule behind it.",
  cards = CARDS, ctaLabel = "Open lesson", defaultActiveIndex = 0, activeIndex: activeProp, onActiveIndexChange, onCtaClick, openOnHover = true, className, style,
}: FlexAccordionCardsProps = {}) {
  const [state, setState] = useState(defaultActiveIndex);
  const active = Math.min(Math.max(activeProp ?? state, 0), Math.max(cards.length - 1, 0));
  const hits = useRef<(HTMLButtonElement | null)[]>([]);
  const uid = useRef("qlfa" + Math.random().toString(36).slice(2, 7)).current;
  const total = String(cards.length).padStart(2, "0");

  const activate = (i: number) => {
    if (i === active) return;
    if (activeProp === undefined) setState(i);
    onActiveIndexChange?.(i);
  };
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = cards.length; let t = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") t = (i + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") t = (i - 1 + n) % n;
    else if (e.key === "Home") t = 0; else if (e.key === "End") t = n - 1;
    if (t < 0) return;
    e.preventDefault(); hits.current[t]?.focus(); activate(t);
  };

  return (
    <section className={"qlfa-root" + (className ? " " + className : "")} style={style}>
      <style>{CSS}</style>
      <header className="qlfa-head">
        <div>
          <p className="qlfa-eyebrow">{eyebrow}</p>
          <h2 className="qlfa-title">{headline[0]}<br />{headline[1]}</h2>
        </div>
        <p className="qlfa-blurb">{blurb}</p>
      </header>
      <div className="qlfa-row" role="group" aria-label={eyebrow}>
        {cards.map((c, i) => {
          const on = i === active;
          return (
            <article key={i} className={"qlfa-card" + (on ? " qlfa-active" : "")}>
              <div className="qlfa-closed" aria-hidden="true">
                <span className="qlfa-num">{String(i + 1).padStart(2, "0")}</span>
                <Art n={i} />
                <span className="qlfa-word">{c.wordmark}</span>
              </div>
              <div className="qlfa-open" id={`${uid}-p${i}`} role="region" aria-labelledby={`${uid}-h${i}`} ref={(el) => { el?.toggleAttribute("inert", !on); }}>
                <div className="qlfa-hero"><Art n={i} /><span className="qlfa-idx">{String(i + 1).padStart(2, "0")} / {total}</span></div>
                <div className="qlfa-body">
                  <h3 id={`${uid}-h${i}`} className="qlfa-h3">{c.title}</h3>
                  <p className="qlfa-desc">{c.desc}</p>
                  <div className="qlfa-foot">
                    {c.stat && <span className="qlfa-stat">{c.stat}</span>}
                    {c.href
                      ? <a className="qlfa-cta" href={c.href} onClick={() => onCtaClick?.(c, i)}>{ctaLabel} <span aria-hidden="true">&#8599;</span></a>
                      : <button type="button" className="qlfa-cta" onClick={() => onCtaClick?.(c, i)}>{ctaLabel} <span aria-hidden="true">&#8599;</span></button>}
                  </div>
                </div>
              </div>
              <button ref={(el) => { hits.current[i] = el; }} type="button" className="qlfa-hit" aria-expanded={on} aria-controls={`${uid}-p${i}`}
                aria-label={`${c.wordmark}, card ${i + 1} of ${cards.length}`} tabIndex={on ? 0 : -1}
                onClick={() => activate(i)} onKeyDown={(e) => onKey(e, i)}
                onPointerEnter={(e) => { if (openOnHover && e.pointerType === "mouse") activate(i); }} onFocus={() => activate(i)} />
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box" }}>
      <FlexAccordionCards />
    </div>
  );
}

const CSS = `
.qlfa-root{box-sizing:border-box;width:min(1100px,100%);display:flex;flex-direction:column;gap:32px;font-family:var(--ql-font,system-ui,sans-serif);color:var(--ql-text,#111110)}
.qlfa-root *{box-sizing:border-box}
.qlfa-head{display:flex;flex-direction:column;gap:20px}
.qlfa-eyebrow{margin:0 0 10px;font-size:var(--ql-t-12,.75rem);font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--ql-text-3,#6d6b64)}
.qlfa-title{margin:0;font-family:var(--ql-font-display,inherit);font-weight:600;font-size:var(--ql-t-40,2.5rem);line-height:1.05;letter-spacing:-.02em}
.qlfa-blurb{margin:0;max-width:400px;font-size:var(--ql-t-14,.875rem);line-height:1.5;color:var(--ql-text-2,#4a4944)}
@media(min-width:768px){.qlfa-head{flex-direction:row;justify-content:space-between;align-items:flex-end}.qlfa-title{font-size:var(--ql-t-56,3.5rem)}}
.qlfa-row{display:flex;flex-direction:column;gap:10px;height:540px}
@media(min-width:768px){.qlfa-row{flex-direction:row;height:400px}}
.qlfa-card{position:relative;flex:1 1 0;min-width:0;min-height:0;overflow:hidden;border-radius:var(--ql-r-3,20px);background:var(--ql-surface-2,#eeede8);box-shadow:inset 0 0 0 1px var(--ql-hairline,rgba(17,17,16,.08));transition:flex-grow 700ms cubic-bezier(.2,1,.3,1),background 400ms ease,border-radius 500ms ease,box-shadow 500ms ease}
.qlfa-card.qlfa-active{flex-grow:3.4;background:var(--ql-surface-1,#faf9f6);border-radius:var(--ql-r-4,28px);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.08)),var(--ql-lift,0 1px 2px rgba(17,17,16,.06),0 18px 40px -18px rgba(17,17,16,.25))}
.qlfa-hit{position:absolute;inset:0;z-index:1;width:100%;border:0;background:none;padding:0;cursor:pointer;border-radius:inherit}
.qlfa-active .qlfa-hit{cursor:default;pointer-events:none}
.qlfa-hit:focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:-4px}
.qlfa-closed{position:absolute;inset:0;padding:18px;display:flex;flex-direction:column;transition:opacity 300ms ease,transform 400ms ease}
.qlfa-active .qlfa-closed{opacity:0;transform:translateY(-8px)}
.qlfa-num{font-family:var(--ql-font-display,inherit);font-size:var(--ql-t-28,1.75rem);letter-spacing:-.02em;font-weight:600;color:color-mix(in srgb,var(--ql-text,#111110) 28%,transparent)}
.qlfa-closed .qlfa-art{flex:1;min-height:0;width:100%;margin:10px 0;color:color-mix(in srgb,var(--ql-text,#111110) 22%,transparent)}
.qlfa-word{font-size:var(--ql-t-14,.875rem);font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--ql-text-2,#4a4944)}
@media(min-width:768px){.qlfa-word{writing-mode:vertical-rl;transform:rotate(180deg);align-self:flex-start}.qlfa-closed .qlfa-art{max-height:150px}}
.qlfa-open{position:absolute;inset:0;padding:8px;display:flex;flex-direction:column;opacity:0;transform:translateY(10px);transition:opacity 200ms ease,transform 300ms ease}
.qlfa-active .qlfa-open{opacity:1;transform:none;transition:opacity 400ms ease 200ms,transform 560ms cubic-bezier(.2,1,.3,1) 180ms}
.qlfa-hero{position:relative;flex:1 1 0;min-height:0;border-radius:var(--ql-r-3,20px);overflow:hidden;background:var(--ql-surface-2,#eeede8);color:color-mix(in srgb,var(--ql-text,#111110) 55%,transparent)}
.qlfa-hero .qlfa-art{position:absolute;inset:0;width:100%;height:100%}
.qlfa-idx{position:absolute;top:12px;left:12px;background:var(--ql-surface-1,#faf9f6);border-radius:var(--ql-r-pill,999px);padding:4px 10px;font-size:var(--ql-t-11,.6875rem);letter-spacing:.14em;color:var(--ql-text-2,#4a4944)}
.qlfa-body{flex:none;padding:16px 14px 12px;display:flex;flex-direction:column;gap:8px}
.qlfa-h3{margin:0;font-family:var(--ql-font-display,inherit);font-size:var(--ql-t-20,1.25rem);font-weight:600;line-height:1.15;letter-spacing:-.02em}
.qlfa-desc{margin:0;font-size:var(--ql-t-13,.8125rem);line-height:1.5;color:var(--ql-text-2,#4a4944);max-width:46ch}
.qlfa-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:4px}
.qlfa-stat{font-size:var(--ql-t-12,.75rem);color:var(--ql-text-2,#4a4944);background:var(--ql-surface-2,#eeede8);border-radius:var(--ql-r-pill,999px);padding:6px 12px}
.qlfa-cta{position:relative;z-index:2;display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 18px;border:0;border-radius:var(--ql-r-pill,999px);font:inherit;font-size:var(--ql-t-13,.8125rem);font-weight:500;text-decoration:none;cursor:pointer;color:var(--ql-on-accent,#faf9f6);background:var(--ql-accent,#111110);transition:transform var(--ql-m-press,150ms) ease,opacity var(--ql-m-fast,160ms)}
.qlfa-cta:hover{opacity:.88}.qlfa-cta:active{transform:scale(.96)}
.qlfa-cta:focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:2px}
@media(max-width:767px){.qlfa-hero{display:none}.qlfa-body{padding:12px 12px 8px;justify-content:center;flex:1}.qlfa-desc{font-size:var(--ql-t-12,.75rem)}.qlfa-title{font-size:var(--ql-t-28,1.75rem)}.qlfa-closed{flex-direction:row;align-items:center;gap:14px;padding:0 18px}.qlfa-closed .qlfa-art{display:none}.qlfa-num{font-size:var(--ql-t-20,1.25rem)}}
@media (prefers-reduced-motion:reduce){.qlfa-root *{animation:none!important;transition:none!important}}
`;
