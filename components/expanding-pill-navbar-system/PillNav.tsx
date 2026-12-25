// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * PillNav: a compact top-centre capsule navbar that opens into a menu panel. No dependencies.
 * Closed: burger and "Menu" on the left, a round action button and a live HH:MM clock on the right.
 * Click the burger: the pill widens 280 to 360 and the panel grows out of it with links, an account group
 * and a weekly streak row. Click outside or press Escape to close.
 * Place it inside a positioned parent (it is absolute, top centre). fixed={true} pins it to the window instead.
 * Styles: the CSS string below, scoped by the `qlpn-` prefix.
 */
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";

export type PillNavLink = { id?: string; label: string; href?: string; icon?: ReactNode };
export type PillNavProps = {
  menuLabel?: string;
  closeLabel?: string;
  navTag?: string;
  accountTag?: string;
  links?: PillNavLink[];
  account?: PillNavLink[];
  /** Id (or label) of the current page. */
  active?: string;
  /** Round button on the closed bar. Set to "" to hide it. */
  actionLabel?: string;
  /** Days of the week as done / not done. Leave out or pass [] to hide the row. */
  week?: boolean[];
  weekLabel?: string;
  showClock?: boolean;
  defaultOpen?: boolean;
  /** Demo: opens and closes by itself until someone touches it. */
  autoplay?: boolean;
  /** Pin to the window instead of the parent. */
  fixed?: boolean;
  onToggle?: (open: boolean) => void;
  onNavigate?: (link: PillNavLink, group: "nav" | "account") => void;
  onAction?: () => void;
  className?: string;
  style?: CSSProperties;
};

const ico = (d: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const LINKS: PillNavLink[] = [
  { id: "journal", label: "Journal", icon: ico(<><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M9 9h6M9 13h4" /></>) },
  { id: "stats", label: "Stats", icon: ico(<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>) },
  { id: "plan", label: "Plan", icon: ico(<><path d="m4 7 2 2 3-3M4 17l2 2 3-3M13 8h7M13 18h7" /></>) },
  { id: "learn", label: "Learn", icon: ico(<><path d="m2 9 10-5 10 5-10 5z" /><path d="M6 11.5V16c3 2.5 9 2.5 12 0v-4.5" /></>) },
  { id: "rules", label: "Rules", icon: ico(<><path d="M12 3 4 6v6c0 4.5 3.2 7.5 8 9 4.8-1.5 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></>) },
];
const ACCOUNT: PillNavLink[] = [{ label: "Settings" }, { label: "Help" }, { label: "Sign out" }];
const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const hhmm = () => { const d = new Date(); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };

const EASE = "cubic-bezier(.22,1,.36,1)";
const CSS = `
.qlpn, .qlpn *, .qlpn *::before, .qlpn *::after { box-sizing: border-box; }
.qlpn { position: absolute; top: 24px; left: 50%; transform: translateX(-50%); z-index: 50; width: 280px; max-width: calc(100% - 24px); padding: 6px; overflow: hidden; color: var(--ql-text, #111110);
  border-radius: 30px; background: var(--ql-surface-1, #faf9f6); font-family: var(--ql-font, system-ui, sans-serif); -webkit-font-smoothing: antialiased;
  box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(0,0,0,.16)), var(--ql-lift, 0 1px 2px rgba(0,0,0,.06), 0 12px 32px rgba(0,0,0,.12));
  transition: width var(--ql-m-move, 320ms) ${EASE}; }
.qlpn.qlpn-fixed { position: fixed; }
.qlpn.open { width: 360px; }
.qlpn button, .qlpn a { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-decoration: none; text-align: left; }
.qlpn :focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 2px; }
.qlpn-bar { display: flex; justify-content: space-between; align-items: center; padding: 4px 4px 4px 16px; border-radius: 24px; background: var(--ql-text, #111110); color: var(--ql-bg, #f3f2ee); }
.qlpn-bar :focus-visible { outline-color: var(--ql-bg, #f3f2ee); }
.qlpn-burger { display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: var(--ql-t-14, .875rem); font-weight: 500; }
.qlpn-lines { position: relative; width: 20px; height: 20px; transition: transform var(--ql-m-move, 320ms) ${EASE}; }
.qlpn-lines i { position: absolute; left: 1px; width: 18px; height: 1.5px; border-radius: 2px; background: currentColor; transition: top var(--ql-m-move, 320ms) ${EASE}, transform var(--ql-m-move, 320ms) ${EASE}; }
.qlpn-lines i:nth-child(1) { top: 6px; } .qlpn-lines i:nth-child(2) { top: 12px; }
.open .qlpn-lines { transform: rotate(90deg); }
.open .qlpn-lines i:nth-child(1) { top: 9px; transform: rotate(45deg); }
.open .qlpn-lines i:nth-child(2) { top: 9px; transform: rotate(-45deg); }
.qlpn-label { position: relative; overflow: hidden; height: 18px; width: 44px; }
.qlpn-label span { position: absolute; left: 0; top: 0; line-height: 18px; transition: transform var(--ql-m-move, 320ms) ${EASE}, opacity var(--ql-m-move, 320ms) ${EASE}; }
.qlpn-label span:nth-child(2) { transform: translateY(110%); opacity: 0; }
.open .qlpn-label span:nth-child(1) { transform: translateY(-110%); opacity: 0; }
.open .qlpn-label span:nth-child(2) { transform: none; opacity: 1; }
.qlpn-right { display: flex; align-items: center; gap: 2px; }
.qlpn-act { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ql-bg, #f3f2ee) 30%, transparent); transition: background var(--ql-m-fast, 160ms), transform var(--ql-m-press, 150ms); }
.qlpn-act:hover { background: color-mix(in srgb, var(--ql-bg, #f3f2ee) 14%, transparent); }
.qlpn-act:active { transform: scale(.94); }
.qlpn-time { height: 44px; display: flex; align-items: center; padding: 0 10px 0 8px; font-size: var(--ql-t-13, .8125rem); color: color-mix(in srgb, var(--ql-bg, #f3f2ee) 62%, transparent); font-variant-numeric: tabular-nums; }
.qlpn-panel { max-height: 0; overflow: hidden; transition: max-height var(--ql-m-move, 320ms) ${EASE}; }
.open .qlpn-panel { max-height: 700px; transition-duration: 560ms; }
.qlpn-inner { padding: 22px 12px 14px; display: flex; flex-direction: column; gap: 14px; opacity: 0; transform: translateY(6px); transition: opacity var(--ql-m-fast, 160ms), transform var(--ql-m-fast, 160ms); }
.open .qlpn-inner { opacity: 1; transform: none; transition: opacity 480ms ${EASE} .1s, transform 480ms ${EASE} .1s; }
.qlpn-tag { padding: 0 8px; margin-bottom: 4px; font-size: var(--ql-t-12, .75rem); font-weight: 500; color: var(--ql-text-3, #6d6b64); }
.qlpn-list { display: flex; flex-direction: column; }
.qlpn-link { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 8px; border-radius: 14px; font-size: var(--ql-t-16, 1rem); font-weight: 500; letter-spacing: -.01em; transition: background var(--ql-m-fast, 160ms), transform var(--ql-m-move, 320ms) ${EASE}; }
.qlpn-link svg { color: var(--ql-text-3, #6d6b64); flex: none; }
.qlpn-link:hover { background: var(--ql-surface-2, #eeede8); transform: translateX(3px); }
.qlpn-link[aria-current="page"] { background: var(--ql-surface-2, #eeede8); }
.qlpn-link[aria-current="page"]::after { content: ""; margin-left: auto; width: 7px; height: 7px; border-radius: 50%; background: var(--ql-text, #111110); }
.qlpn-acc .qlpn-link { font-size: var(--ql-t-14, .875rem); font-weight: 400; color: var(--ql-text-2, #4a4944); }
.qlpn-div { height: 1px; margin: 0 8px; background: var(--ql-hairline, rgba(0,0,0,.1)); }
.qlpn-week { margin: 0 8px; padding: 14px; border-radius: var(--ql-r-2, 16px); background: var(--ql-surface-2, #eeede8); }
.qlpn-week p { margin: 0 0 10px; font-size: var(--ql-t-13, .8125rem); font-weight: 500; }
.qlpn-dots { display: flex; justify-content: space-between; }
.qlpn-dots span { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-size: var(--ql-t-11, .6875rem); font-weight: 600; color: var(--ql-text-3, #6d6b64); box-shadow: inset 0 0 0 1px var(--ql-hairline-strong, rgba(0,0,0,.16)); }
.qlpn-dots span.on { background: var(--ql-text, #111110); color: var(--ql-bg, #f3f2ee); box-shadow: none; }
@media (max-width: 400px) { .qlpn.open { width: calc(100% - 24px); } .qlpn-dots span { width: 28px; height: 28px; } }
@media (prefers-reduced-motion: reduce) { .qlpn, .qlpn *, .qlpn *::before, .qlpn *::after { transition-duration: .01ms !important; transition-delay: 0s !important; } }
`;

export default function PillNav({
  menuLabel = "Menu", closeLabel = "Close", navTag = "Navigate", accountTag = "Account", links = LINKS, account = ACCOUNT,
  active, actionLabel = "New entry", week = [true, true, true, true, true, false, false], weekLabel = "5 day streak", showClock = true,
  defaultOpen = false, autoplay = false, fixed = false, onToggle, onNavigate, onAction, className, style,
}: PillNavProps) {
  const [open, setOpenS] = useState(defaultOpen);
  const [cur, setCur] = useState(active ?? links[0]?.id ?? links[0]?.label);
  const [time, setTime] = useState("");
  const touched = useRef(false);
  const shellRef = useRef<HTMLElement>(null), burgerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const cb = useRef(onToggle); cb.current = onToggle;
  useEffect(() => { if (active !== undefined) setCur(active); }, [active]);

  const setOpen = (v: boolean) => { setOpenS(v); cb.current?.(v); };

  useEffect(() => {
    setTime(hhmm());
    const id = window.setInterval(() => setTime(hhmm()), 15000);
    return () => clearInterval(id);
  }, []);

  // click outside and Escape close the panel
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (shellRef.current && !shellRef.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); burgerRef.current?.focus(); } };
    document.addEventListener("pointerdown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  // demo tour: open and close by itself until the first real touch
  useEffect(() => {
    if (!autoplay || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => { if (!touched.current) setOpenS((o) => !o); }, 4200);
    return () => clearInterval(id);
  }, [autoplay]);

  const item = (l: PillNavLink, group: "nav" | "account") => {
    const key = l.id ?? l.label, here = group === "nav" && cur === key;
    const common = { className: "qlpn-link", tabIndex: open ? 0 : -1, "aria-current": here ? ("page" as const) : undefined };
    const go = () => { if (group === "nav") setCur(key); onNavigate?.(l, group); };
    return l.href
      ? <a key={key} href={l.href} {...common} onClick={go}>{l.icon}{l.label}</a>
      : <button key={key} type="button" {...common} onClick={go}>{l.icon}{l.label}</button>;
  };

  return (
    <nav ref={shellRef} aria-label="Main" className={`qlpn${open ? " open" : ""}${fixed ? " qlpn-fixed" : ""}${className ? " " + className : ""}`} style={style}
      onPointerDownCapture={() => { touched.current = true; }} onKeyDownCapture={() => { touched.current = true; }}>
      <style>{CSS}</style>
      <div className="qlpn-bar">
        <button ref={burgerRef} type="button" className="qlpn-burger" aria-expanded={open} aria-controls={panelId} aria-label={open ? closeLabel : menuLabel} onClick={() => setOpen(!open)}>
          <span className="qlpn-lines" aria-hidden="true"><i /><i /></span>
          <span className="qlpn-label" aria-hidden="true"><span>{menuLabel}</span><span>{closeLabel}</span></span>
        </button>
        <div className="qlpn-right">
          {actionLabel && (
            <button type="button" className="qlpn-act" aria-label={actionLabel} onClick={() => onAction?.()}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            </button>
          )}
          {showClock && <span className="qlpn-time">{time || "\u00a0"}</span>}
        </div>
      </div>
      <div className="qlpn-panel" id={panelId} aria-hidden={!open}>
        <div className="qlpn-inner">
          <div><div className="qlpn-tag">{navTag}</div><div className="qlpn-list">{links.map((l) => item(l, "nav"))}</div></div>
          {week.length > 0 && (
            <div className="qlpn-week">
              <p>{weekLabel}</p>
              <div className="qlpn-dots" aria-hidden="true">{week.map((d, i) => <span key={i} className={d ? "on" : ""}>{DAYS[i % 7]}</span>)}</div>
            </div>
          )}
          <div className="qlpn-div" />
          <div className="qlpn-acc"><div className="qlpn-tag">{accountTag}</div><div className="qlpn-list">{account.map((l) => item(l, "account"))}</div></div>
        </div>
      </div>
    </nav>
  );
}

export function Demo() {
  const card: CSSProperties = { padding: 18, borderRadius: "var(--ql-r-3, 22px)", background: "var(--ql-surface-2, #eeede8)", display: "flex", flexDirection: "column", gap: 10 };
  const bar = (pct: number): CSSProperties => ({ height: 8, borderRadius: 4, background: `linear-gradient(90deg, var(--ql-text, #111110) ${pct}%, var(--ql-surface-3, #e5e3dc) ${pct}%)` });
  const small: CSSProperties = { fontSize: "var(--ql-t-13, .8125rem)", color: "var(--ql-text-3, #6d6b64)" };
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box", fontFamily: "var(--ql-font, system-ui, sans-serif)" }}>
      <div style={{ position: "relative", width: "min(1040px, 100%)", minHeight: 660, borderRadius: "var(--ql-r-4, 28px)", background: "var(--ql-surface-1, #faf9f6)", overflow: "hidden", color: "var(--ql-text, #111110)", boxShadow: "0 0 0 1px var(--ql-hairline, rgba(0,0,0,.1)), var(--ql-lift, 0 12px 32px rgba(0,0,0,.08))" }}>
        <PillNav autoplay defaultOpen />
        <div style={{ padding: "clamp(24px, 6vw, 72px)", paddingTop: 150, display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 28 }}>
          <div style={{ width: 260, maxWidth: "100%" }}>
            <div style={small}>Tuesday session, Demo account</div>
            <h1 style={{ margin: "8px 0 0", fontFamily: "var(--ql-font-display, var(--ql-font, system-ui, sans-serif))", fontSize: "var(--ql-t-40, 2.5rem)", fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.04 }}>Plan the day, then trade the plan.</h1>
          </div>
          <div style={{ width: 280, maxWidth: "100%", display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={card}><span style={small}>Plan</span><b style={{ fontSize: "var(--ql-t-20, 1.25rem)" }}>3 of 4 done</b><div style={bar(75)} /></div>
            <div style={card}><span style={small}>Daily rule</span><b style={{ fontSize: "var(--ql-t-20, 1.25rem)" }}>1.2R of 4R used</b><div style={bar(30)} /></div>
            <div style={card}><span style={small}>Streak</span><b style={{ fontSize: "var(--ql-t-20, 1.25rem)" }}>5 days</b><div style={bar(71)} /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
