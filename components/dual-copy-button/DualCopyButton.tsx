// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * DualCopyButton: a copy button that asks one simple question: copy the text only, or the text and its images.
 * Tap the copy icon and a small menu drops under it: "Text only" (with a preview of the text) and "Text and images"
 * (with a 2 x 2 of the images and how many come along). One tap copies; the icon turns into a tick and, for a moment,
 * a note says what was copied. Outside click, Tab or Esc closes the menu. Arrow keys move between the two rows.
 * "Text and images" puts rich HTML on the clipboard (the text, then the images), so pasting into a doc or an email
 * brings the pictures too; plain-text apps get the text.
 * With no `images` prop the component draws four invented chart pictures on a canvas, so it needs no files.
 * No dependencies. Styles: the CSS string below, scoped by the `qldc-` prefix.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export type CopyMode = "text" | "all";
export type CopyImage = { src: string; alt?: string };
export type CopyPayload = { mode: CopyMode; text: string; html: string; images: CopyImage[] };
export type DualCopyLabels = {
  copy: string;                         // the menu's small title, and the button's aria-label
  textOnly: string;
  textAndImages: string;
  imagesCount: (n: number) => string;   // under "Text and images"
  copiedText: string;                   // the note after copying text
  copiedAll: (n: number) => string;     // the note after copying text and images
  failed: string;                       // the note when the browser refuses
};
export type DualCopyButtonProps = {
  /** What gets copied. */
  text?: string;
  /** Optional rich version of the text (trusted HTML). Defaults to the text in a paragraph. */
  html?: string;
  /** Images that come along with "Text and images": URLs or data URIs. Leave out for the drawn demo charts. */
  images?: (string | CopyImage)[];
  /** The small grey time before the button; "" for none. */
  when?: string;
  labels?: Partial<DualCopyLabels>;
  /** The menu lines up with the button's right edge (end) or left edge (start). */
  align?: "end" | "start";
  /** How long the tick and note stay, ms. */
  noteMs?: number;
  /** Demo: opens, points at "Text and images", shows it copied, loops until someone touches it. */
  simulate?: boolean;
  /** Extra buttons placed after the copy button in the row. */
  children?: ReactNode;
  onOpen?: () => void;
  onClose?: () => void;
  onCopy?: (payload: CopyPayload) => void;
  onError?: (error: unknown, payload: CopyPayload) => void;
  className?: string;
  style?: CSSProperties;
};

const LABELS: DualCopyLabels = {
  copy: "Copy",
  textOnly: "Text only",
  textAndImages: "Text and images",
  imagesCount: (n) => `${n} image${n === 1 ? "" : "s"} come along`,
  copiedText: "Text copied",
  copiedAll: (n) => `Copied with ${n} image${n === 1 ? "" : "s"}`,
  failed: "Couldn't copy",
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as Record<string, string>)[c]);

// Invented chart pictures, drawn on a canvas (fixed light palette so a pasted image reads on any page).
const PICS = [
  { alt: "ES 5m, entry", tag: "Entry", trend: 1.2 },
  { alt: "ES 5m, exit", tag: "+1.4R", trend: 1.6 },
  { alt: "NQ 1h, context", tag: "Context", trend: 0.5 },
  { alt: "ES 1m, retest", tag: "Retest", trend: 0.9 },
];
function drawChart(seed: number, label: string, tag: string, trend: number): string {
  const W = 480, H = 300, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d"); if (!g) return "";
  const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, "#faf9f6"); grad.addColorStop(1, "#eeede8");
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(17,17,16,.09)"; g.lineWidth = 1;
  for (let y = 70; y < H; y += 55) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
  let p = H * 0.72;
  const n = 26, step = (W - 40) / n;
  for (let i = 0; i < n; i++) {
    const o = p;
    p -= trend * 3 - Math.sin(i * 1.3 + seed) * 9 - Math.sin(i * 0.37 + seed * 2) * 6;
    p = Math.max(H * 0.28, Math.min(H * 0.86, p));
    const up = p < o, x = 20 + i * step + step / 2, wick = 5 + ((i * 7 + seed * 3) % 9);
    g.strokeStyle = g.fillStyle = up ? "#0b6e4d" : "#b3261e";
    g.beginPath(); g.moveTo(x, Math.min(o, p) - wick); g.lineTo(x, Math.max(o, p) + wick); g.stroke();
    g.fillRect(x - step * 0.3, Math.min(o, p), step * 0.6, Math.max(4, Math.abs(o - p)));
  }
  g.fillStyle = "#111110"; g.font = "600 17px system-ui, sans-serif"; g.fillText(label, 20, 34);
  g.font = "600 14px system-ui, sans-serif";
  const tw = g.measureText(tag).width + 22;
  g.fillStyle = tag.startsWith("+") ? "#e3f1ea" : "#e5e3dc";
  g.beginPath(); g.roundRect(W - tw - 18, 16, tw, 28, 14); g.fill();
  g.fillStyle = tag.startsWith("+") ? "#0b6e4d" : "#4a4944"; g.fillText(tag, W - tw - 7, 35);
  return c.toDataURL("image/png");
}

const IconCopy = () => (<svg className="qldc-i-copy" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>);
const IconTick = () => (<svg className="qldc-i-tick" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>);
const IconText = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 7V5h14v2M12 5v14M9 19h6" /></svg>);

const CSS = `
.qldc, .qldc *, .qldc *::before, .qldc *::after { box-sizing: border-box; }
.qldc { position: relative; display: inline-block; color: var(--ql-text, #111110); font-family: var(--ql-font, system-ui, sans-serif); -webkit-font-smoothing: antialiased; }
.qldc button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-align: left; }
.qldc-row { position: relative; display: flex; align-items: center; gap: 2px; min-height: 44px; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); }
.qldc-ib { position: relative; width: 44px; height: 44px; border-radius: var(--ql-r-pill, 999px); display: grid; place-items: center; color: var(--ql-text-2, #4a4944); transition: background var(--ql-m-fast, 160ms), color var(--ql-m-fast, 160ms), transform var(--ql-m-press, 150ms); }
.qldc-ib:hover, .qldc-ib[aria-expanded="true"] { background: var(--ql-surface-2, #eeede8); color: var(--ql-text, #111110); }
.qldc-ib:active { transform: scale(.94); }
.qldc :focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 2px; }
.qldc-copy.done { background: var(--ql-text, #111110); color: var(--ql-bg, #f3f2ee); }
.qldc-copy svg { transition: opacity var(--ql-m-fast, 160ms), transform var(--ql-m-move, 320ms) cubic-bezier(.3,1.3,.4,1); }
.qldc-i-tick { position: absolute; opacity: 0; transform: scale(.5); }
.qldc-copy.done .qldc-i-tick { opacity: 1; transform: none; }
.qldc-copy.done .qldc-i-copy { opacity: 0; transform: scale(.5); }
.qldc-when { display: grid; justify-items: end; margin-right: 6px; }
.qldc-when > span { grid-area: 1 / 1; white-space: nowrap; transition: opacity var(--ql-m-fast, 160ms), transform var(--ql-m-move, 320ms); }
.qldc-n { color: var(--ql-text, #111110); font-weight: 500; opacity: 0; transform: translateY(4px); }
.qldc-when.on .qldc-t { opacity: 0; transform: translateY(-4px); }
.qldc-when.on .qldc-n { opacity: 1; transform: none; }
.qldc-menu { position: absolute; top: 50px; right: 0; width: 288px; max-width: calc(100vw - 24px); padding: 6px; border-radius: var(--ql-r-3, 22px); background: var(--ql-surface-1, #faf9f6); z-index: 20; color: var(--ql-text, #111110);
  box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(0,0,0,.16)), var(--ql-lift, 0 1px 2px rgba(0,0,0,.06), 0 14px 36px rgba(0,0,0,.14));
  opacity: 0; visibility: hidden; transform: translateY(-6px) scale(.97); transform-origin: top right;
  transition: opacity var(--ql-m-fast, 160ms), transform var(--ql-m-move, 320ms) cubic-bezier(.3,1.2,.4,1), visibility 0s linear var(--ql-m-move, 320ms); }
.qldc-start .qldc-menu { right: auto; left: 0; transform-origin: top left; }
.qldc-menu.on { opacity: 1; visibility: visible; transform: none; transition-delay: 0s; }
.qldc-mt { margin: 0; padding: 8px 12px 6px; font-size: var(--ql-t-12, .75rem); font-weight: 500; color: var(--ql-text-3, #6d6b64); }
.qldc .qldc-it { width: 100%; min-height: 56px; display: flex; align-items: center; gap: 12px; padding: 8px 10px; border-radius: var(--ql-r-2, 16px); transition: background var(--ql-m-fast, 160ms); }
.qldc-it:hover, .qldc-it.hot, .qldc-it:focus-visible { background: var(--ql-surface-2, #eeede8); }
.qldc-lead, .qldc-mini { flex: none; width: 40px; height: 40px; border-radius: 12px; background: var(--ql-surface-3, #e5e3dc); display: grid; place-items: center; }
.qldc-mini { padding: 3px; grid-template-columns: 1fr 1fr; gap: 2px; place-items: stretch; }
.qldc-mini i { display: block; border-radius: 4px; overflow: hidden; background: var(--ql-surface-1, #faf9f6); }
.qldc-mini img { display: block; width: 100%; height: 100%; object-fit: cover; }
.qldc-tx { min-width: 0; }
.qldc-tx b { display: block; font-size: var(--ql-t-14, .875rem); font-weight: 600; line-height: 1.3; }
.qldc-tx small { display: block; margin-top: 2px; font-size: var(--ql-t-12, .75rem); line-height: 1.3; color: var(--ql-text-3, #6d6b64); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@media (prefers-reduced-motion: reduce) { .qldc-menu, .qldc-when > span, .qldc-copy svg, .qldc-ib, .qldc-it { transition: none; } }
`;

export default function DualCopyButton({
  text = "Waited for the retest of VWAP, risked 1R, scaled out at 1.5R. Followed the plan. One mistake: moved my stop once.",
  html, images: imagesProp, when = "1 hour ago", labels, align = "end", noteMs = 1800, simulate = false, children,
  onOpen, onClose, onCopy, onError, className, style,
}: DualCopyButtonProps) {
  const L = { ...LABELS, ...labels };
  const [drawn, setDrawn] = useState<CopyImage[]>([]);
  // the demo pictures are drawn after mount, so a server render has no canvas work
  useEffect(() => {
    if (imagesProp) return;
    setDrawn(PICS.map((p, i) => ({ src: drawChart(i + 1, p.alt, p.tag, p.trend), alt: p.alt })));
  }, [imagesProp]);
  const images: CopyImage[] = (imagesProp ?? drawn).map((i) => (typeof i === "string" ? { src: i } : i)).filter((i) => i.src);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [note, setNote] = useState("");
  const [hot, setHot] = useState<CopyMode | null>(null);
  const rowRef = useRef<HTMLDivElement>(null), btnRef = useRef<HTMLButtonElement>(null), itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const timer = useRef<number>(0);
  const busy = useRef(false), alive = useRef(true);
  const live = useRef(simulate);   // the demo loop stops for good once someone uses it
  const cb = useRef({ onOpen, onClose, onCopy, onError }); cb.current = { onOpen, onClose, onCopy, onError };
  useEffect(() => { alive.current = true; return () => { alive.current = false; clearTimeout(timer.current); }; }, []);

  const show = useCallback((v: boolean, focusFirst = false) => {
    setOpen((was) => { if (was !== v) (v ? cb.current.onOpen : cb.current.onClose)?.(); return v; });
    if (v && focusFirst) window.setTimeout(() => itemRefs.current[0]?.focus(), 30);
  }, []);
  const flash = (msg: string) => {
    clearTimeout(timer.current); setNote(msg); setDone(true);
    timer.current = window.setTimeout(() => setDone(false), noteMs);
  };

  const payload = (mode: CopyMode): CopyPayload => {
    const body = html ?? `<p>${esc(text)}</p>`;
    const rich = mode === "all" ? body + images.map((i) => `<img src="${esc(i.src)}" alt="${esc(i.alt || "")}" width="320">`).join("") : body;
    return { mode, text, html: rich, images: mode === "all" ? images : [] };
  };
  const copy = async (mode: CopyMode, real = true) => {
    if (busy.current) return;
    const p = payload(mode), okMsg = mode === "text" ? L.copiedText : L.copiedAll(images.length);
    show(false);
    if (!real) { flash(okMsg); return; }
    busy.current = true;
    try {
      const nav = navigator;
      const CI = (window as unknown as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem;
      if (mode === "all" && images.length && nav.clipboard?.write && CI) {
        await nav.clipboard.write([new CI({ "text/html": new Blob([p.html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
      } else if (nav.clipboard?.writeText) {
        await nav.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;pointer-events:none";
        document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove();
        if (!ok) throw new Error("copy refused");
      }
      if (alive.current) { flash(okMsg); cb.current.onCopy?.(p); }
    } catch (e) {
      if (alive.current) { flash(L.failed); cb.current.onError?.(e, p); }
    } finally { busy.current = false; }
  };

  // outside click and Esc close the menu
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (rowRef.current && !rowRef.current.contains(e.target as Node)) show(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { show(false); btnRef.current?.focus(); } };
    document.addEventListener("pointerdown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open, show]);

  const menuKey = (e: React.KeyboardEvent) => {
    const els = itemRefs.current.filter(Boolean) as HTMLButtonElement[], i = els.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") { e.preventDefault(); els[(i + 1) % els.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus(); }
    else if (e.key === "Tab") show(false);
  };

  // simulate: open, point at "Text and images", copied, rest, again (stops once someone touches it)
  useEffect(() => {
    live.current = simulate;
    if (!simulate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let t: number[] = [];
    const run = () => {
      if (!live.current) return;
      t = [
        window.setTimeout(() => live.current && show(true), 900),
        window.setTimeout(() => live.current && setHot("all"), 1700),
        window.setTimeout(() => { if (!live.current) return; setHot(null); copy("all", false); }, 2700),
        window.setTimeout(run, 6200),
      ];
    };
    run();
    return () => t.forEach(clearTimeout);
  }, [simulate]); // eslint-disable-line react-hooks/exhaustive-deps
  const stopDemo = () => { if (live.current) { live.current = false; setHot(null); } };

  return (
    <div className={`qldc${align === "start" ? " qldc-start" : ""}${className ? " " + className : ""}`} style={style} onPointerDownCapture={stopDemo}>
      <style>{CSS}</style>
      <div className="qldc-row" ref={rowRef}>
        <span className={`qldc-when${done ? " on" : ""}`} aria-live="polite">
          {when && <span className="qldc-t">{when}</span>}
          <span className="qldc-n">{done ? note : ""}</span>
        </span>
        <button ref={btnRef} type="button" className={`qldc-ib qldc-copy${done ? " done" : ""}`} aria-label={L.copy} aria-haspopup="menu" aria-expanded={open}
          onClick={() => { stopDemo(); show(!open, !open); }}>
          <IconCopy /><IconTick />
        </button>
        {children}
        <div className={`qldc-menu${open ? " on" : ""}`} role="menu" aria-label={L.copy} onKeyDown={menuKey}>
          <p className="qldc-mt">{L.copy}</p>
          <button ref={(el) => { itemRefs.current[0] = el; }} type="button" role="menuitem" tabIndex={open ? 0 : -1} className={`qldc-it${hot === "text" ? " hot" : ""}`} onClick={() => { stopDemo(); copy("text"); }}>
            <span className="qldc-lead"><IconText /></span>
            <span className="qldc-tx"><b>{L.textOnly}</b><small>{text}</small></span>
          </button>
          <button ref={(el) => { itemRefs.current[1] = el; }} type="button" role="menuitem" tabIndex={open ? 0 : -1} className={`qldc-it${hot === "all" ? " hot" : ""}`} onClick={() => { stopDemo(); copy("all"); }}>
            <span className="qldc-mini" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i}>{images[i] && <img src={images[i].src} alt="" />}</i>)}</span>
            <span className="qldc-tx"><b>{L.textAndImages}</b><small>{L.imagesCount(images.length)}</small></span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function Demo() {
  const [pics, setPics] = useState<string[]>([]);
  useEffect(() => { setPics(PICS.map((p, i) => drawChart(i + 1, p.alt, p.tag, p.trend))); }, []);
  const chip: CSSProperties = { fontSize: "var(--ql-t-12, .75rem)", fontWeight: 600, padding: "6px 12px", borderRadius: "var(--ql-r-pill, 999px)", background: "var(--ql-surface-2, #eeede8)", color: "var(--ql-text-2, #4a4944)" };
  const ghost = (label: string, d: string) => (
    <button type="button" className="qldc-ib" aria-label={label}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
    </button>
  );
  return (
    <div style={{ minHeight: "100vh", boxSizing: "border-box", display: "flex", justifyContent: "center", alignItems: "center", padding: "24px 16px 160px", fontFamily: "var(--ql-font, system-ui, sans-serif)", color: "var(--ql-text, #111110)" }}>
      <article style={{ width: "min(560px, 100%)", padding: 24, borderRadius: "var(--ql-r-4, 28px)", background: "var(--ql-surface-1, #faf9f6)", boxShadow: "0 0 0 1px var(--ql-hairline, rgba(0,0,0,.1)), var(--ql-lift, 0 12px 32px rgba(0,0,0,.08))" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: "var(--ql-t-12, .75rem)", color: "var(--ql-text-3, #6d6b64)", fontWeight: 500 }}>Trade note, Demo account</div>
            <h2 style={{ margin: "4px 0 0", fontFamily: "var(--ql-font-display, var(--ql-font, system-ui, sans-serif))", fontSize: "var(--ql-t-28, 1.75rem)", fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.1 }}>ES long, opening drive</h2>
          </div>
          <span style={{ ...chip, background: "var(--ql-up-wash, #e3f1ea)", color: "var(--ql-up, #0b6e4d)" }}>+1.4R</span>
        </header>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} style={{ aspectRatio: "16 / 10", borderRadius: "var(--ql-r-2, 16px)", overflow: "hidden", background: "var(--ql-surface-3, #e5e3dc)", boxShadow: "inset 0 0 0 1px var(--ql-hairline, rgba(0,0,0,.1))" }}>
              {pics[i] && <img src={pics[i]} alt={PICS[i].alt} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />}
            </div>
          ))}
        </div>
        <p style={{ margin: "16px 0 8px", fontSize: "var(--ql-t-16, 1rem)", lineHeight: 1.5, color: "var(--ql-text-2, #4a4944)" }}>
          Waited for the retest of VWAP, risked 1R, scaled out at 1.5R. Followed the plan. One mistake: moved my stop once.
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}><span style={chip}>Followed plan</span><span style={chip}>Moved stop</span></div>
        <div style={{ display: "flex", justifyContent: "flex-end", borderTop: "1px solid var(--ql-hairline, rgba(0,0,0,.1))", paddingTop: 8 }}>
          <DualCopyButton simulate>
            {ghost("Pin", "M12 17v5M8 3h8l-1 6 3 4H6l3-4z")}
            {ghost("Edit", "M4 20h4L19 9l-4-4L4 16zM13 7l4 4")}
          </DualCopyButton>
        </div>
      </article>
    </div>
  );
}
