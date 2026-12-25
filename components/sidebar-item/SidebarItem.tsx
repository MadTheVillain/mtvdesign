import { useState, type ReactNode } from "react";

export type SidebarIconName = "home" | "journal" | "chart" | "stats" | "calendar" | "plan" | "settings";

export type SidebarEntry = {
  id: string;
  label: string;
  icon: SidebarIconName | ReactNode;
  badge?: number | string;
  /** A small section label shown above this item. */
  section?: string;
};

export type SidebarItemProps = {
  items: SidebarEntry[];
  activeId: string;
  collapsed?: boolean;
  onSelect?: (id: string) => void;
  wordmark?: string;
};

const css = `
.sidebar-item-card { position: relative; display: flex; flex-direction: column; width: 285px; max-width: 100%; padding: 14px 16px 16px; border-radius: 28px; background: var(--ql-sheen, none), var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)), 0 24px 48px -28px rgba(17, 17, 16, 0.35); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); transition: width var(--ql-m-fast, 160ms) var(--ql-ease-out, ease-out); box-sizing: border-box; }
.sidebar-item-card[data-collapsed="true"] { width: 84px; padding-inline: 12px; }
.sidebar-item-brand { display: flex; align-items: center; min-height: 36px; padding: 0 0 10px 4px; font: 700 var(--ql-t-20, 1.25rem) var(--ql-font-display, sans-serif); letter-spacing: -0.04em; color: var(--ql-text, #111110); }
.sidebar-item-card[data-collapsed="true"] .sidebar-item-brand { justify-content: center; padding-left: 0; font-size: var(--ql-t-16, 1rem); }
.sidebar-item-nav { display: grid; gap: 2px; }
.sidebar-item-section { margin: 12px 0 4px 6px; font: 600 var(--ql-t-11, .6875rem) var(--ql-font, sans-serif); letter-spacing: 0.06em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); }
.sidebar-item-card[data-collapsed="true"] .sidebar-item-section { height: 1px; margin: 10px 8px; overflow: hidden; font-size: 0; background: var(--ql-hairline, rgba(17,17,16,.1)); }
.sidebar-item-row { position: relative; display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 0 8px 0 6px; border: 0; border-radius: 10px; background: none; text-align: left; color: var(--ql-text-2, #4a4944); font: 500 var(--ql-t-14, .875rem) var(--ql-font, sans-serif); letter-spacing: -0.005em; cursor: pointer; transition: color var(--ql-m-fast, 160ms) ease-out, background-color var(--ql-m-fast, 160ms) ease-out, scale var(--ql-m-press, 150ms) ease-out; }
.sidebar-item-row:active { scale: 0.98; }
.sidebar-item-row[aria-current="page"] { color: var(--ql-text, #111110); background: var(--ql-surface-3, #e5e3dc); box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.sidebar-item-row:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
@media (hover: hover) { .sidebar-item-row:not([aria-current="page"]):hover { color: var(--ql-text, #111110); background: var(--ql-surface-2, #eeede8); } }
.sidebar-item-icon { flex: none; display: grid; place-items: center; width: 20px; height: 20px; }
.sidebar-item-icon svg { width: 20px; height: 20px; }
.sidebar-item-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sidebar-item-badge { flex: none; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 10px; background: var(--ql-text, #111110); color: var(--ql-bg, #f3f2ee); font: 700 var(--ql-t-11, .6875rem) / 20px var(--ql-font, sans-serif); text-align: center; font-variant-numeric: tabular-nums; }
.sidebar-item-card[data-collapsed="true"] .sidebar-item-row { justify-content: center; padding: 0; }
.sidebar-item-card[data-collapsed="true"] .sidebar-item-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; flex: none; }
.sidebar-item-card[data-collapsed="true"] .sidebar-item-badge { position: absolute; top: 4px; right: 4px; min-width: 16px; height: 16px; padding: 0 4px; font-size: 10px; line-height: 16px; border-radius: 8px; }
.sidebar-item-stage { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start; justify-content: center; padding: 24px 12px; box-sizing: border-box; }
.sidebar-item-toggle { margin: 0 0 12px; min-height: 44px; padding: 0 18px; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font: 550 var(--ql-t-14, .875rem) var(--ql-font, sans-serif); cursor: pointer; transition: scale var(--ql-m-press, 150ms) ease-out; }
.sidebar-item-toggle:active { scale: 0.97; }
.sidebar-item-toggle:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .sidebar-item-card, .sidebar-item-row, .sidebar-item-toggle { transition: none; } .sidebar-item-row:active, .sidebar-item-toggle:active { scale: 1; } }
`;

const paths: Record<SidebarIconName, string> = {
  home: "M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z",
  journal: "M6 4h11a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6zM6 4v16M10 9h5M10 13h5",
  chart: "M4 19V5M4 19h16M8 15l3-4 3 2 5-6",
  stats: "M6 20v-7M12 20V5M18 20v-10",
  calendar: "M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM4 10h16M8 4v4M16 4v4",
  plan: "M5 6h2M5 12h2M5 18h2M10 6h9M10 12h9M10 18h6",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4",
};

function Icon({ icon }: { icon: SidebarIconName | ReactNode }) {
  if (typeof icon === "string" && icon in paths) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={paths[icon as SidebarIconName]} />
      </svg>
    );
  }
  return <>{icon}</>;
}

export default function SidebarItem({ items, activeId, collapsed = false, onSelect, wordmark = "quantlab" }: SidebarItemProps) {
  return (
    <aside className="sidebar-item-card" data-collapsed={collapsed ? "true" : "false"}>
      <style>{css}</style>
      <div className="sidebar-item-brand">{collapsed ? wordmark.slice(0, 1) : wordmark}</div>
      <nav className="sidebar-item-nav" aria-label="Main">
        {items.map((item) => (
          <div key={item.id} style={{ display: "contents" }}>
            {item.section ? <div className="sidebar-item-section" aria-hidden={collapsed ? "true" : undefined}>{item.section}</div> : null}
            <button
              type="button"
              className="sidebar-item-row"
              aria-current={item.id === activeId ? "page" : undefined}
              aria-label={collapsed ? (item.badge != null ? `${item.label}, ${item.badge}` : item.label) : undefined}
              title={collapsed ? item.label : undefined}
              onClick={() => onSelect?.(item.id)}
            >
              <span className="sidebar-item-icon"><Icon icon={item.icon} /></span>
              <span className="sidebar-item-label">{item.label}</span>
              {item.badge != null ? <span className="sidebar-item-badge" aria-hidden={collapsed ? "true" : undefined}>{item.badge}</span> : null}
            </button>
          </div>
        ))}
      </nav>
    </aside>
  );
}

const demoItems: SidebarEntry[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "journal", label: "Journal", icon: "journal", badge: 3 },
  { id: "calendar", label: "Calendar", icon: "calendar" },
  { id: "stats", label: "Stats", icon: "stats", section: "Review" },
  { id: "plan", label: "Plan", icon: "plan" },
  { id: "settings", label: "Settings", icon: "settings" },
];

export function Demo() {
  const [active, setActive] = useState("journal");
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="sidebar-item-stage">
      <style>{css}</style>
      <div>
        <button type="button" className="sidebar-item-toggle" aria-pressed={collapsed} onClick={() => setCollapsed((c) => !c)}>
          {collapsed ? "Expand" : "Collapse"}
        </button>
        <SidebarItem items={demoItems} activeId={active} collapsed={collapsed} onSelect={setActive} />
      </div>
    </div>
  );
}
