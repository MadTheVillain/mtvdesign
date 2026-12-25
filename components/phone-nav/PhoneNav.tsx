import { useState, type ReactNode } from "react";

export type PhoneNavIcon = "home" | "journal" | "chart" | "stats" | "profile" | "plus";

export type PhoneNavItem = {
  id: string;
  label: string;
  icon: PhoneNavIcon | ReactNode;
};

export type PhoneNavProps = {
  items: PhoneNavItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  onAdd?: () => void;
  addLabel?: string;
  ariaLabel?: string;
};

const css = `
.phone-nav-root { position: absolute; left: 12px; right: 12px; bottom: calc(10px + env(safe-area-inset-bottom, 0px)); z-index: 2; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); }
.phone-nav-bar { display: grid; grid-template-columns: repeat(var(--phone-nav-cols, 5), minmax(0, 1fr)); align-items: center; max-width: 520px; margin-inline: auto; padding: 6px; border-radius: 26px; background: color-mix(in srgb, var(--ql-surface-2, #eeede8) 88%, transparent); -webkit-backdrop-filter: blur(18px) saturate(1.4); backdrop-filter: blur(18px) saturate(1.4); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
.phone-nav-tab { display: grid; justify-items: center; align-content: center; gap: 2px; min-height: 48px; min-width: 44px; padding: 6px 0 4px; border: 0; border-radius: 20px; background: none; color: var(--ql-text-3, #6d6b64); font: 550 var(--ql-t-11, .6875rem) / 1.2 var(--ql-font, sans-serif); cursor: pointer; transition: background-color var(--ql-m-fast, 160ms) ease-out, color var(--ql-m-fast, 160ms) ease-out, scale var(--ql-m-press, 150ms) ease-out; }
.phone-nav-tab:active { scale: 0.97; }
.phone-nav-tab[aria-current="page"] { color: var(--ql-text, #111110); background: var(--ql-surface-3, #e5e3dc); }
.phone-nav-tab:focus-visible, .phone-nav-add:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
.phone-nav-icon { display: grid; place-items: center; width: 20px; height: 20px; }
.phone-nav-icon svg { width: 20px; height: 20px; }
.phone-nav-add { display: grid; place-items: center; justify-self: center; min-width: 48px; min-height: 48px; padding: 0; border: 0; background: none; cursor: pointer; }
.phone-nav-add i { display: grid; place-items: center; width: 48px; height: 44px; margin-top: -14px; border-radius: 18px; background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); box-shadow: 0 0 0 4px color-mix(in srgb, var(--ql-surface-2, #eeede8) 88%, transparent), 0 10px 18px -8px rgba(17, 17, 16, 0.5); transition: scale var(--ql-m-press, 150ms) ease-out; }
.phone-nav-add:active i { scale: 0.94; }
@media (hover: hover) { .phone-nav-tab:not([aria-current="page"]):hover { color: var(--ql-text, #111110); } }
@media (prefers-reduced-motion: reduce) { .phone-nav-tab, .phone-nav-add i { transition: none; } .phone-nav-tab:active, .phone-nav-add:active i { scale: 1; } }

.phone-nav-stage { display: grid; justify-items: center; align-items: center; min-height: 100%; padding: 24px 12px; box-sizing: border-box; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); }
.phone-nav-frame { position: relative; width: 100%; height: 700px; max-height: 100%; overflow: hidden; border-radius: 44px; background: var(--ql-bg, #f3f2ee); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); color: var(--ql-text, #111110); }
.phone-nav-page { position: absolute; inset: 0; display: grid; align-content: start; gap: 12px; padding: 56px 20px 0; opacity: 0.55; }
.phone-nav-page b { font: 700 var(--ql-t-28, 1.75rem) var(--ql-font-display, sans-serif); letter-spacing: -0.04em; }
.phone-nav-page div { height: 120px; border-radius: var(--ql-r-3, 16px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); }
.phone-nav-page div:nth-of-type(2) { height: 84px; }
.phone-nav-page div:nth-of-type(3) { height: 160px; }
.phone-nav-notch { position: absolute; top: 12px; left: 50%; width: 96px; height: 24px; margin-left: -48px; border-radius: 999px; background: var(--ql-surface-3, #e5e3dc); }
.phone-nav-label { margin: 10px 0 0; text-align: center; font: 500 var(--ql-t-13, .8125rem) var(--ql-font, sans-serif); color: var(--ql-text-3, #6d6b64); }
`;

const paths: Record<PhoneNavIcon, string> = {
  home: "M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z",
  journal: "M6 4h11a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6zM6 4v16M10 9h5M10 13h5",
  chart: "M4 19V5M4 19h16M8 15l3-4 3 2 5-6",
  stats: "M6 20v-7M12 20V5M18 20v-10",
  profile: "M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c1-3.5 4-5 7-5s6 1.5 7 5",
  plus: "M12 5v14M5 12h14",
};

function Icon({ icon, size = 20 }: { icon: PhoneNavIcon | ReactNode; size?: number }) {
  if (typeof icon === "string" && icon in paths) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={paths[icon as PhoneNavIcon]} />
      </svg>
    );
  }
  return <>{icon}</>;
}

export default function PhoneNav({ items, activeId, onSelect, onAdd, addLabel = "Log trade", ariaLabel = "Phone navigation" }: PhoneNavProps) {
  const half = Math.ceil(items.length / 2);
  const tab = (item: PhoneNavItem) => (
    <button
      key={item.id}
      type="button"
      className="phone-nav-tab"
      aria-current={item.id === activeId ? "page" : undefined}
      onClick={() => onSelect?.(item.id)}
    >
      <span className="phone-nav-icon"><Icon icon={item.icon} /></span>
      {item.label}
    </button>
  );
  return (
    <div className="phone-nav-root">
      <style>{css}</style>
      <nav className="phone-nav-bar" aria-label={ariaLabel} style={{ "--phone-nav-cols": items.length + 1 } as React.CSSProperties}>
        {items.slice(0, half).map(tab)}
        <button type="button" className="phone-nav-add" aria-label={addLabel} onClick={() => onAdd?.()}>
          <i><Icon icon="plus" size={18} /></i>
        </button>
        {items.slice(half).map(tab)}
      </nav>
    </div>
  );
}

const demoItems: PhoneNavItem[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "journal", label: "Journal", icon: "journal" },
  { id: "chart", label: "Charts", icon: "chart" },
  { id: "stats", label: "Stats", icon: "stats" },
];

export function Demo() {
  const [active, setActive] = useState("home");
  const [added, setAdded] = useState(0);
  return (
    <div className="phone-nav-stage">
      <style>{css}</style>
      <div style={{ width: "min(390px, calc(100vw - 80px))" }}>
        <div className="phone-nav-frame">
          <div className="phone-nav-notch" />
          <div className="phone-nav-page" aria-hidden="true">
            <b>{active[0].toUpperCase() + active.slice(1)}</b>
            <div /><div /><div />
          </div>
          <PhoneNav items={demoItems} activeId={active} onSelect={setActive} onAdd={() => setAdded((n) => n + 1)} />
        </div>
        <p className="phone-nav-label" aria-live="polite">{added ? `Add pressed ${added} time${added === 1 ? "" : "s"}` : "Tap a tab or the plus"}</p>
      </div>
    </div>
  );
}
