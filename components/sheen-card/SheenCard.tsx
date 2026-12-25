import type { ElementType, ReactNode } from "react";

export type SheenCardProps = {
  title?: string;
  meta?: string;
  children?: ReactNode;
  /** Rises a little on hover, and on keyboard focus when the card is focusable (it has onClick or role, or is a link). */
  lift?: boolean;
  /** Element to render, for example "section", "article" or "a". */
  as?: ElementType;
  [key: string]: unknown;
};

const css = `
.sheen-card-root { position: relative; display: block; box-sizing: border-box; padding: 20px; border-radius: var(--ql-r-4, 24px); background-color: var(--ql-surface-1, #faf9f6); background-image: var(--ql-sheen, none); color: var(--ql-text, #111110); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)), 0 18px 36px -26px rgba(17,17,16,.22); text-decoration: none; min-width: 0; }
[data-theme="dark"] .sheen-card-root { box-shadow: var(--ql-ring, 0 0 0 1px rgba(255,255,255,.07)), 0 18px 36px -22px rgba(0,0,0,.7); }
.sheen-card-root.is-lift { transition: transform var(--ql-m-move, 400ms) var(--ql-ease-move, cubic-bezier(.2,0,0,1)), box-shadow var(--ql-m-move, 400ms) var(--ql-ease-move, cubic-bezier(.2,0,0,1)); }
.sheen-card-root.is-lift:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
.sheen-card-root.is-lift:focus-visible { transform: translateY(-3px); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
@media (hover: hover) {
  .sheen-card-root.is-lift:hover { transform: translateY(-3px); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
}
.sheen-card-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 0 0 14px; padding-bottom: 14px; border-bottom: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); }
.sheen-card-title { margin: 0; font: 600 var(--ql-t-16, 1rem) / 1.25 var(--ql-font-display, var(--ql-font, sans-serif)); letter-spacing: -0.015em; color: var(--ql-text, #111110); min-width: 0; }
.sheen-card-meta { flex: none; font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; }
.sheen-card-body { font-size: var(--ql-t-14, .875rem); line-height: 1.5; color: var(--ql-text-2, #4a4944); }
.sheen-card-demo { display: grid; align-items: start; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; width: min(760px, 100%); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); }
.sheen-card-big { margin: 0 0 4px; font: 600 var(--ql-t-40, 2.5rem) / 1 var(--ql-font-display, var(--ql-font, sans-serif)); letter-spacing: -0.058em; font-variant-numeric: tabular-nums; color: var(--ql-text, #111110); }
.sheen-card-rows { list-style: none; margin: 0; padding: 0; }
.sheen-card-rows li { display: flex; justify-content: space-between; min-height: 44px; align-items: center; border-top: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); font-variant-numeric: tabular-nums; }
.sheen-card-rows li:first-child { border-top: 0; }
.sheen-card-up { color: var(--ql-up, #0b6e4d); font-weight: 550; }
.sheen-card-down { color: var(--ql-down, #b3261e); font-weight: 550; }
@media (max-width: 560px) { .sheen-card-demo { grid-template-columns: minmax(0, 1fr); } }
@media (prefers-reduced-motion: reduce) {
  .sheen-card-root.is-lift { transition: none; }
  .sheen-card-root.is-lift:hover, .sheen-card-root.is-lift:focus-visible { transform: none; }
}
`;

export default function SheenCard({ title, meta, children, lift = false, as, ...rest }: SheenCardProps) {
  const Tag = (as ?? "section") as ElementType;
  const hasHead = Boolean(title || meta);
  const { className, ...others } = rest as { className?: string; onClick?: unknown; role?: unknown; tabIndex?: number };
  // A tab stop only for a card that does something. Links and buttons are focusable already.
  const needsStop = Boolean(others.onClick || others.role) && Tag !== "a" && Tag !== "button" && others.tabIndex === undefined;
  return (
    <Tag className={["sheen-card-root", lift ? "is-lift" : "", className ?? ""].filter(Boolean).join(" ")} {...(needsStop ? { tabIndex: 0 } : {})} {...others}>
      <style>{css}</style>
      {hasHead ? (
        <header className="sheen-card-head">
          {title ? <h3 className="sheen-card-title">{title}</h3> : <span />}
          {meta ? <span className="sheen-card-meta">{meta}</span> : null}
        </header>
      ) : null}
      {children ? <div className="sheen-card-body">{children}</div> : null}
    </Tag>
  );
}

export function Demo() {
  return (
    <div className="sheen-card-demo">
      <style>{css}</style>
      <SheenCard title="This week" meta="Mon to Fri">
        <p className="sheen-card-big">+2.4R</p>
        <p style={{ margin: "0 0 12px" }}>Five sessions, four followed the plan.</p>
        <ul className="sheen-card-rows">
          <li><span>Opening drive</span><span className="sheen-card-up">+1.8R</span></li>
          <li><span>Midday fade</span><span className="sheen-card-down">-0.6R</span></li>
          <li><span>Close breakout</span><span className="sheen-card-up">+1.2R</span></li>
        </ul>
      </SheenCard>
      <SheenCard title="Review notes" meta="3 open" lift>
        <p style={{ margin: "0 0 10px" }}>Hover or focus this card. It rises a few pixels and the shadow deepens.</p>
        <p style={{ margin: 0, color: "var(--ql-text-3, #6d6b64)" }}>In dark mode a faint sheen lights the top edge.</p>
      </SheenCard>
    </div>
  );
}
