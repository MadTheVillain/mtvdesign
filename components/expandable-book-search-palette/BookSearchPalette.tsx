// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

export type LibraryItem = { id: string; title: string; topic: string; minutes: number; kind?: string };
export type BookSearchPaletteProps = {
  title?: string;
  placeholder?: string;
  items?: LibraryItem[];
  /** Topic chips. "All" is always first. Defaults to the topics found in items. */
  topics?: string[];
  onSelect?: (item: LibraryItem) => void;
  /** Start expanded (used by the gallery demo). */
  defaultOpen?: boolean;
  emptyText?: string;
  className?: string;
  style?: CSSProperties;
};

const DEMO_ITEMS: LibraryItem[] = [
  { id: "l1", title: "The two loss rule", topic: "Risk", minutes: 6, kind: "Lesson" },
  { id: "l2", title: "Sizing in R, not dollars", topic: "Risk", minutes: 8, kind: "Lesson" },
  { id: "l3", title: "Reading the opening range", topic: "Setups", minutes: 9, kind: "Guide" },
  { id: "l4", title: "Failed breakouts", topic: "Setups", minutes: 7, kind: "Lesson" },
  { id: "l5", title: "After a red day", topic: "Mindset", minutes: 5, kind: "Lesson" },
  { id: "l6", title: "Fear of the second trade", topic: "Mindset", minutes: 6, kind: "Lesson" },
  { id: "l7", title: "A weekly review in 15 minutes", topic: "Review", minutes: 10, kind: "Guide" },
  { id: "l8", title: "Tagging your mistakes", topic: "Review", minutes: 4, kind: "Lesson" },
  { id: "l9", title: "Prop firm rules, plainly", topic: "Risk", minutes: 12, kind: "Guide" },
  { id: "l10", title: "Journaling before sleep", topic: "Mindset", minutes: 3, kind: "Lesson" },
];

// Generated cover art: a pattern over an ink gradient, picked from a hash of the id. No images.
function hash(s: string) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
function cover(id: string): CSSProperties {
  const h = hash(id), k = h % 4, ink = [88, 72, 58, 44][(h >> 3) % 4], deg = 120 + ((h >> 5) % 6) * 30;
  const line = "color-mix(in srgb, var(--ql-bg, #f3f2ee) 38%, transparent)";
  const pat = [
    `radial-gradient(circle, ${line} 1.5px, transparent 2px) 0 0 / 9px 9px`,
    `repeating-linear-gradient(${deg}deg, ${line} 0 2px, transparent 2px 8px)`,
    `repeating-radial-gradient(circle at 70% 30%, ${line} 0 2px, transparent 2px 9px)`,
    `linear-gradient(${line}, ${line}) 6px 8px / 60% 3px no-repeat, linear-gradient(${line}, ${line}) 6px 16px / 40% 3px no-repeat, linear-gradient(${line}, ${line}) 6px 24px / 52% 3px no-repeat`,
  ][k];
  return { background: `${pat}, linear-gradient(${deg}deg, color-mix(in srgb, var(--ql-text, #111110) ${ink}%, transparent), color-mix(in srgb, var(--ql-text, #111110) ${Math.max(20, ink - 26)}%, transparent))` };
}

export default function BookSearchPalette({
  title = "Search the library", placeholder = "Lesson, guide or topic", items = DEMO_ITEMS, topics,
  onSelect, defaultOpen = false, emptyText = "Nothing matches that search.", className, style,
}: BookSearchPaletteProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("All");
  const [cursor, setCursor] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const uid = useId().replace(/:/g, "");
  const chips = useMemo(() => ["All", ...(topics ?? Array.from(new Set(items.map((i) => i.topic))))], [topics, items]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => (topic === "All" || i.topic === topic) && (!q || `${i.title} ${i.topic} ${i.kind ?? ""}`.toLowerCase().includes(q)));
  }, [items, query, topic]);
  const at = Math.min(cursor, Math.max(0, results.length - 1));

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const pick = (it: LibraryItem) => { onSelect?.(it); setOpen(false); setQuery(""); setTopic("All"); setCursor(0); };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      if (!results.length) return;
      const next = (at + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
      setCursor(next);
      document.getElementById(`${uid}-o${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && open && results[at]) { e.preventDefault(); pick(results[at]); }
    else if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); }
  };

  return (
    <div ref={root} className={`qlbsp-root${open ? " is-open" : ""}${className ? " " + className : ""}`} style={style}>
      <style>{CSS}</style>
      <h2 className="qlbsp-title">{title}</h2>
      <div className="qlbsp-search">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input ref={input} type="text" role="combobox" aria-expanded={open} aria-controls={`${uid}-list`} aria-autocomplete="list" aria-label={title}
          aria-activedescendant={open && results[at] ? `${uid}-o${at}` : undefined} placeholder={placeholder} value={query} autoComplete="off"
          onChange={(e) => { setQuery(e.target.value); setCursor(0); setOpen(true); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKey} />
        <button type="button" className="qlbsp-toggle" aria-label={open ? "Close results" : "Open results"} onClick={() => { setOpen(!open); if (!open) input.current?.focus(); }}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
        </button>
      </div>
      <div className="qlbsp-wrap">
        <div className="qlbsp-panel">
          <div className="qlbsp-chips" role="group" aria-label="Topic">
            {chips.map((c) => (
              <button key={c} type="button" className={`qlbsp-chip${c === topic ? " is-on" : ""}`} aria-pressed={c === topic} tabIndex={open ? 0 : -1} onClick={() => { setTopic(c); setCursor(0); }}>{c}</button>
            ))}
          </div>
          <div className="qlbsp-scroll">
            <div id={`${uid}-list`} role="listbox" aria-label="Results" className="qlbsp-grid">
              {results.map((it, i) => (
                <div key={it.id} id={`${uid}-o${i}`} role="option" aria-selected={i === at} className={`qlbsp-opt${i === at ? " is-cur" : ""}`}
                  onPointerMove={() => i !== cursor && setCursor(i)} onClick={() => pick(it)}>
                  <span className="qlbsp-cover" style={cover(it.id)} aria-hidden="true" />
                  <span className="qlbsp-txt">
                    <span className="qlbsp-name">{it.title}</span>
                    <span className="qlbsp-meta">{it.kind ? `${it.kind} · ` : ""}{it.topic} · {it.minutes} min</span>
                  </span>
                </div>
              ))}
            </div>
            {results.length === 0 ? <div className="qlbsp-empty" role="status">{emptyText}</div> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

const CSS = `
.qlbsp-root { width: 680px; max-width: 100%; display: flex; flex-direction: column; gap: 12px; font-family: var(--ql-font, system-ui, sans-serif); color: var(--ql-text, #111110); animation: qlbsp-in 480ms cubic-bezier(0.16, 1, 0.3, 1) both; }
.qlbsp-root *, .qlbsp-root *::before, .qlbsp-root *::after { box-sizing: border-box; }
@keyframes qlbsp-in { from { transform: scale(0.96); opacity: 0; } to { transform: none; opacity: 1; } }
.qlbsp-title { margin: 0 0 2px 6px; font: 500 var(--ql-t-20, 1.25rem)/1.2 var(--ql-font-display, var(--ql-font, system-ui)); letter-spacing: -0.02em; }
.qlbsp-search { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 6px 8px 6px 20px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-1, #faf9f6); color: var(--ql-text-3, #6d6b64); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,0.08)), var(--ql-lift, 0 6px 20px rgba(17,17,16,0.06)); transition: box-shadow var(--ql-m-move, 320ms) ease; }
.qlbsp-search:focus-within { box-shadow: 0 0 0 2px var(--ql-focus, #111110), var(--ql-lift, 0 6px 20px rgba(17,17,16,0.06)); }
.qlbsp-search svg { flex: none; }
.qlbsp-search input { flex: 1; min-width: 0; height: 44px; border: 0; outline: 0; background: transparent; color: var(--ql-text, #111110); font: 400 var(--ql-t-16, 1rem)/1 var(--ql-font, system-ui, sans-serif); letter-spacing: -0.01em; }
.qlbsp-search input::placeholder { color: var(--ql-text-3, #6d6b64); }
.qlbsp-toggle { flex: none; width: 44px; height: 44px; border: 0; border-radius: var(--ql-r-pill, 999px); background: transparent; color: inherit; display: grid; place-items: center; cursor: pointer; }
.qlbsp-toggle svg { transition: transform var(--ql-m-move, 320ms) cubic-bezier(0.16, 1, 0.3, 1); }
.is-open .qlbsp-toggle svg { transform: rotate(180deg); }
@media (hover: hover) { .qlbsp-toggle:hover { background: color-mix(in srgb, var(--ql-text, #111110) 8%, transparent); color: var(--ql-text, #111110); } }
.qlbsp-toggle:focus-visible, .qlbsp-chip:focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 2px; }
.qlbsp-wrap { display: grid; grid-template-rows: 0fr; opacity: 0; visibility: hidden; transform: translateY(-10px); transition: grid-template-rows 560ms cubic-bezier(0.16, 1, 0.3, 1), opacity 360ms ease, transform 560ms cubic-bezier(0.16, 1, 0.3, 1), visibility 0s linear 560ms; }
.is-open .qlbsp-wrap { grid-template-rows: 1fr; opacity: 1; visibility: visible; transform: none; transition-delay: 0s; }
.qlbsp-panel { min-height: 0; overflow: hidden; border-radius: var(--ql-r-4, 28px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,0.08)), var(--ql-lift, 0 10px 40px rgba(17,17,16,0.08)); display: flex; flex-direction: column; }
.qlbsp-chips { display: flex; gap: 8px; padding: 18px 20px 6px; overflow-x: auto; scrollbar-width: none; }
.qlbsp-chip { flex: none; height: 44px; padding: 0 18px; border: 0; border-radius: var(--ql-r-pill, 999px); background: color-mix(in srgb, var(--ql-text, #111110) 6%, transparent); color: var(--ql-text-2, #4a4944); font: 500 var(--ql-t-13, 0.8125rem)/1 var(--ql-font, system-ui, sans-serif); cursor: pointer; transition: background var(--ql-m-fast, 160ms) ease, color var(--ql-m-fast, 160ms) ease; }
.qlbsp-chip.is-on { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
@media (hover: hover) { .qlbsp-chip:not(.is-on):hover { background: color-mix(in srgb, var(--ql-text, #111110) 12%, transparent); } }
.qlbsp-scroll { padding: 10px 14px 16px; max-height: 360px; overflow-y: auto; scrollbar-width: thin; }
.qlbsp-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 8px; }
.qlbsp-opt { display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 8px 10px; border-radius: var(--ql-r-2, 16px); cursor: pointer; }
.qlbsp-opt.is-cur { background: color-mix(in srgb, var(--ql-text, #111110) 7%, transparent); }
.qlbsp-cover { flex: none; width: 40px; height: 52px; border-radius: 6px 10px 10px 6px; box-shadow: inset 3px 0 0 color-mix(in srgb, var(--ql-bg, #f3f2ee) 22%, transparent), 0 2px 6px color-mix(in srgb, var(--ql-text, #111110) 18%, transparent); }
.qlbsp-txt { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.qlbsp-name { font: 500 var(--ql-t-14, 0.875rem)/1.25 var(--ql-font, system-ui, sans-serif); letter-spacing: -0.01em; }
.qlbsp-meta { font-size: var(--ql-t-12, 0.75rem); color: var(--ql-text-3, #6d6b64); }
.qlbsp-empty { padding: 28px 12px; text-align: center; color: var(--ql-text-3, #6d6b64); font-size: var(--ql-t-14, 0.875rem); }
@media (max-width: 560px) { .qlbsp-grid { grid-template-columns: minmax(0, 1fr); } .qlbsp-title { font-size: var(--ql-t-16, 1rem); } }
@media (prefers-reduced-motion: reduce) { .qlbsp-root { animation: none; } .qlbsp-wrap, .qlbsp-toggle svg, .qlbsp-search { transition: none; } }
`;

export function Demo() {
  const [last, setLast] = useState<string | null>(null);
  return (
    <div style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", placeItems: "center", padding: 24, fontFamily: "var(--ql-font, system-ui, sans-serif)" }}>
      <div style={{ width: "min(680px, 100%)", minWidth: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 20 }}>
        <BookSearchPalette defaultOpen onSelect={(it) => setLast(it.title)} />
        <div role="status" style={{ minHeight: 20, textAlign: "center", fontSize: "var(--ql-t-13, 0.8125rem)", color: "var(--ql-text-3, #6d6b64)" }}>
          {last ? `Opened: ${last}` : "Pick a lesson to open it."}
        </div>
      </div>
    </div>
  );
}
