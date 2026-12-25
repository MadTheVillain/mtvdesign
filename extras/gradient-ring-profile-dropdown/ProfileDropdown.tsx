"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * ProfileDropdown (ring avatar profile menu): an action bar with a round sun/moon theme toggle and a ring avatar.
 * Hover (or tap, or press Enter) on the avatar to open a 250px menu with staggered slide-in items, a PRO badge on
 * one item and a hairline divider before the last group (React 18/19 + TypeScript, no dependencies).
 *
 * Colors come from the --ql-* tokens. The theme toggle flips `data-theme` on this component's own root, so the
 * tokens (and the menu) switch with it. It starts from the nearest parent `data-theme`. `onThemeChange` reports it.
 * The avatar is drawn in code; pass `avatar` (any node) to use your own.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export type ProfileTheme = "light" | "dark";
export type ProfileMenuItem = { id: string; label: string; icon?: ReactNode; badge?: string; href?: string };

export type ProfileDropdownProps = {
  /** Your own avatar node (fills a circle). Default: a generated abstract avatar. */
  avatar?: ReactNode;
  /** Seed for the generated avatar. */
  seed?: number;
  avatarLabel?: string;
  /** Three CSS colors for the ring gradient. */
  ring?: [string, string, string];
  topItems?: ProfileMenuItem[];
  bottomItems?: ProfileMenuItem[];
  /** Show the sun/moon toggle. */
  themeToggle?: boolean;
  openOnHover?: boolean;
  /** Start with the menu open (useful for docs and previews). */
  defaultOpen?: boolean;
  menuWidth?: number;
  onSelect?: (item: ProfileMenuItem) => void;
  onThemeChange?: (t: ProfileTheme) => void;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  style?: CSSProperties;
};

const ic = (d: ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg>;
export const PROFILE_TOP: ProfileMenuItem[] = [
  { id: "profile", label: "Profile", icon: ic(<><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>) },
  { id: "community", label: "Community", icon: ic(<><path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4c0-1.1.9-2 2-2h8a2 2 0 0 1 2 2z" /><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1" /></>) },
  { id: "subscription", label: "Subscription", badge: "PRO", icon: ic(<><rect x="1" y="4" width="22" height="16" rx="2" ry="2" /><line x1="1" y1="10" x2="23" y2="10" /></>) },
  { id: "settings", label: "Settings", icon: ic(<><rect x="2" y="7" width="20" height="10" rx="5" ry="5" /><circle cx="8" cy="12" r="2" /></>) },
];
export const PROFILE_BOTTOM: ProfileMenuItem[] = [
  { id: "help", label: "Help center", icon: ic(<><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></>) },
  { id: "signout", label: "Sign out", icon: ic(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>) },
];

/** A small abstract avatar: a soft gradient field with a head and shoulders. */
function GeneratedAvatar({ seed, uid }: { seed: number; uid: string }) {
  const a = (seed * 47) % 360;
  const x = 30 + ((seed * 13) % 40);
  return (
    <svg className="gring-art" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id={`gring-bg-${uid}`} gradientTransform={`rotate(${a} .5 .5)`}>
          <stop offset="0" stopColor="var(--ql-surface-3, #e5e3dc)" />
          <stop offset="1" stopColor="var(--ql-text-3, #6d6b64)" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#gring-bg-${uid})`} />
      <circle cx={x} cy="30" r="22" fill="var(--ql-text, #111110)" opacity=".1" />
      <circle cx="50" cy="40" r="15" fill="var(--ql-text, #111110)" />
      <path d="M16 100 C16 70 32 60 50 60 C68 60 84 70 84 100Z" fill="var(--ql-text, #111110)" />
    </svg>
  );
}

export default function ProfileDropdown({
  avatar, seed = 3, avatarLabel = "Open profile menu",
  ring = ["var(--ql-text, #111110)", "var(--ql-text-3, #6d6b64)", "var(--ql-hairline-strong, rgba(17,17,16,.22))"],
  topItems = PROFILE_TOP, bottomItems = PROFILE_BOTTOM, themeToggle = true,
  openOnHover = true, defaultOpen = false, menuWidth = 250,
  onSelect, onThemeChange, onOpenChange, className, style,
}: ProfileDropdownProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [base, setBase] = useState<ProfileTheme>("light");
  const [override, setOverride] = useState<ProfileTheme | null>(null);
  const [open, setOpenS] = useState(defaultOpen);
  const rootRef = useRef<HTMLDivElement>(null), wrapRef = useRef<HTMLDivElement>(null), ringRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef(open); openRef.current = open;
  const ptr = useRef("");
  const theme = override ?? base;

  // start from the nearest parent data-theme
  useLayoutEffect(() => {
    const t = rootRef.current?.parentElement?.closest("[data-theme]")?.getAttribute("data-theme");
    setBase(t === "dark" ? "dark" : t === "light" ? "light" : (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  }, []);

  const setOpen = (o: boolean) => { if (o === openRef.current) return; openRef.current = o; setOpenS(o); onOpenChange?.(o); };
  const toggleTheme = () => {
    const n: ProfileTheme = theme === "dark" ? "light" : "dark";
    setOverride(n);
    onThemeChange?.(n);
  };
  const pick = (it: ProfileMenuItem, e: React.MouseEvent) => {
    if (!it.href) e.preventDefault();
    onSelect?.(it);
    setOpen(false);
  };

  // close on outside click / Escape
  useEffect(() => {
    const d = (e: PointerEvent) => { if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && openRef.current) { setOpen(false); ringRef.current?.focus(); } };
    document.addEventListener("pointerdown", d); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("pointerdown", d); document.removeEventListener("keydown", k); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const items = () => Array.from(wrapRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
  const onRingKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); requestAnimationFrame(() => items()[0]?.focus()); }
  };
  const onMenuKey = (e: React.KeyboardEvent) => {
    const list = items(), i = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
  };

  const vars = { "--gring-r1": ring[0], "--gring-r2": ring[1], "--gring-r3": ring[2], "--gring-w": menuWidth + "px" } as CSSProperties;
  const item = (it: ProfileMenuItem, i: number) => (
    <a key={it.id} href={it.href ?? "#"} className="gring-item" style={{ animationDelay: `calc(var(--ql-m-fast, 160ms) * ${(i + 1) * 0.19})` }} onClick={(e) => pick(it, e)} role="menuitem">
      {it.icon}{it.label}
      {it.badge && <span className="gring-pro"><svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></svg>{it.badge}</span>}
    </a>
  );

  return (
    <div ref={rootRef} className={"gring" + (className ? " " + className : "")} data-theme={override ?? undefined} style={{ ...vars, ...style }}>
      <style>{CSS}</style>
      <div className="gring-bar">
        {themeToggle && (
          <button type="button" className="gring-theme" aria-label="Toggle theme" aria-pressed={theme === "dark"} onClick={toggleTheme}>
            <svg className="gring-sun" data-on={theme === "dark"} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><line x1="12" y1="2" x2="12" y2="4" /><line x1="12" y1="20" x2="12" y2="22" /><line x1="4.93" y1="4.93" x2="6.34" y2="6.34" /><line x1="17.66" y1="17.66" x2="19.07" y2="19.07" /><line x1="2" y1="12" x2="4" y2="12" /><line x1="20" y1="12" x2="22" y2="12" /><line x1="4.93" y1="19.07" x2="6.34" y2="17.66" /><line x1="17.66" y1="6.34" x2="19.07" y2="4.93" /></svg>
            <svg className="gring-moon" data-on={theme !== "dark"} viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
          </button>
        )}
        <div ref={wrapRef} className={"gring-wrap" + (open ? " open" : "")}
          onPointerEnter={(e) => { if (openOnHover && e.pointerType === "mouse") setOpen(true); }}
          onPointerLeave={(e) => { if (openOnHover && e.pointerType === "mouse") setOpen(false); }}>
          <button ref={ringRef} type="button" className="gring-ring" aria-haspopup="menu" aria-expanded={open} aria-label={avatarLabel} onKeyDown={onRingKey}
            onPointerDown={(e) => { ptr.current = e.pointerType; }} onClick={() => setOpen(openOnHover && ptr.current === "mouse" ? true : !openRef.current)}>
            <span className="gring-inner">{avatar ?? <GeneratedAvatar seed={seed} uid={uid} />}</span>
          </button>
          <div className="gring-menu" role="menu" onKeyDown={onMenuKey}>
            <div className="gring-group">{topItems.map((it, i) => item(it, i))}</div>
            {bottomItems.length > 0 && <div className="gring-div" />}
            <div className="gring-group">{bottomItems.map((it, i) => item(it, topItems.length + i))}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Demo() {
  const card = (w: string, h: number) => <div style={{ width: w, height: h, borderRadius: "var(--ql-r-3, 16px)", background: "var(--ql-surface-1, #faf9f6)", boxShadow: "var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09))" }} />;
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 40, boxSizing: "border-box" }}>
      <div style={{ width: "100%", maxWidth: 1040, height: 560, borderRadius: "var(--ql-r-4, 24px)", background: "var(--ql-surface-2, #eeede8)", boxShadow: "var(--ql-lift, 0 24px 50px -16px rgba(17,17,16,.28))", padding: 32, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontFamily: "var(--ql-font-display, Inter, sans-serif)", fontSize: "var(--ql-t-20, 1.25rem)", fontWeight: 700, letterSpacing: "-0.03em", color: "var(--ql-text, #111110)" }}>quantlab</span>
          <ProfileDropdown defaultOpen />
        </div>
        <div style={{ display: "flex", gap: 20 }}>{card("34%", 150)}{card("33%", 150)}{card("33%", 150)}</div>
        <div style={{ display: "flex", gap: 20 }}>{card("62%", 190)}{card("38%", 190)}</div>
      </div>
    </div>
  );
}

const CSS = `
.gring { box-sizing: border-box; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; display: inline-block; color: var(--ql-text, #111110); }
.gring *, .gring *::before, .gring *::after { box-sizing: border-box; }
.gring button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.gring .gring-bar { display: flex; align-items: center; gap: 16px; }
.gring .gring-theme { display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; background: var(--ql-surface-3, #e5e3dc); border-radius: var(--ql-r-pill, 999px); position: relative; overflow: hidden; transition: background var(--ql-m-fast, 160ms) ease, transform var(--ql-m-press, 150ms); }
.gring .gring-theme:hover { background: var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.gring .gring-theme:active { transform: scale(.94); }
.gring .gring-theme:focus-visible, .gring .gring-ring:focus-visible, .gring .gring-item:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.gring .gring-theme svg { position: absolute; width: 18px; height: 18px; stroke: var(--ql-text, #111110); stroke-width: 1.8; fill: none; stroke-linecap: round; stroke-linejoin: round; transition: transform var(--ql-m-move, 400ms) cubic-bezier(.34,1.56,.64,1), opacity var(--ql-m-move, 400ms) ease; }
.gring .gring-sun[data-on="true"], .gring .gring-moon[data-on="true"] { opacity: 1; transform: rotate(0); }
.gring .gring-sun[data-on="false"] { opacity: 0; transform: rotate(-90deg) scale(.6); }
.gring .gring-moon[data-on="false"] { opacity: 0; transform: rotate(90deg) scale(.6); }
.gring .gring-wrap { position: relative; }
.gring .gring-ring { width: 48px; height: 48px; border-radius: 50%; background: linear-gradient(135deg, var(--gring-r1), var(--gring-r2), var(--gring-r3)); display: flex; align-items: center; justify-content: center; padding: 2.5px; transition: transform var(--ql-m-move, 400ms) cubic-bezier(.34,1.56,.64,1); }
.gring .gring-wrap.open .gring-ring { transform: scale(1.05); }
.gring .gring-inner { width: 100%; height: 100%; background: var(--ql-surface-1, #faf9f6); border-radius: 50%; padding: 2.5px; display: flex; overflow: hidden; }
.gring .gring-inner > * { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block; }
.gring .gring-menu { position: absolute; top: calc(100% + 14px); right: 0; width: var(--gring-w); z-index: 20; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-3, 16px); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); padding: 8px; opacity: 0; visibility: hidden; transform: scale(.96) translateY(-10px); transform-origin: top right; pointer-events: none;
  transition: opacity var(--ql-m-move, 400ms) cubic-bezier(.22,1,.36,1), visibility var(--ql-m-move, 400ms) cubic-bezier(.22,1,.36,1), transform var(--ql-m-move, 400ms) cubic-bezier(.22,1,.36,1); }
.gring .gring-wrap.open .gring-menu { opacity: 1; visibility: visible; transform: scale(1) translateY(0); pointer-events: auto; }
.gring .gring-wrap.open .gring-menu::before { content: ""; position: absolute; left: 0; right: 0; top: -14px; height: 14px; }
.gring .gring-item { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 10px 14px; border-radius: var(--ql-r-2, 12px); text-decoration: none; color: var(--ql-text, #111110); font-size: var(--ql-t-14, .875rem); font-weight: 500; cursor: pointer; transition: background var(--ql-m-fast, 160ms), transform var(--ql-m-press, 150ms); }
.gring .gring-item:hover { background: var(--ql-surface-2, #eeede8); }
.gring .gring-item:active { transform: scale(.98); }
.gring .gring-item svg { width: 18px; height: 18px; flex: none; stroke: var(--ql-text-3, #6d6b64); stroke-width: 1.5; fill: none; stroke-linecap: round; stroke-linejoin: round; transition: stroke var(--ql-m-fast, 160ms); }
.gring .gring-item:hover svg { stroke: var(--ql-text, #111110); }
.gring .gring-wrap.open .gring-item { opacity: 0; animation: gring-in var(--ql-m-move, 400ms) cubic-bezier(.22,1,.36,1) forwards; }
@keyframes gring-in { from { opacity: 0; transform: translateX(-6px); } to { opacity: 1; transform: translateX(0); } }
.gring .gring-pro { margin-left: auto; display: flex; align-items: center; gap: 4px; background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); padding: 4px 8px; border-radius: var(--ql-r-pill, 999px); font-size: var(--ql-t-11, .6875rem); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.gring .gring-pro svg { width: 10px; height: 10px; stroke: none; fill: var(--ql-on-accent, #faf9f6); }
.gring .gring-div { height: 1px; background: var(--ql-hairline, rgba(17,17,16,.1)); margin: 8px 14px; }
@media (max-width: 480px) { .gring .gring-menu { width: min(var(--gring-w), calc(100vw - 40px)); } }
@media (prefers-reduced-motion: reduce) {
  .gring .gring-wrap.open .gring-item { animation: none !important; opacity: 1 !important; }
  .gring .gring-theme svg, .gring .gring-menu, .gring .gring-ring { transition: opacity var(--ql-m-fast, 160ms) ease !important; transform: none !important; }
  .gring .gring-menu { transform: none !important; }
}
`;
