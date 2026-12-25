import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

export type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  onSearch?: (value: string) => void;
  placeholder?: string;
  /** Keys shown as small hints. The focus key also focuses the field from anywhere. */
  hints?: { focus?: string; clear?: string };
  label?: string;
};

const css = `
.search-field-root { position: relative; display: flex; align-items: center; gap: 4px; box-sizing: border-box; width: 100%; min-height: 48px; padding: 0 6px 0 16px; border-radius: var(--ql-r-pill, 999px); background-color: var(--ql-surface-2, #eeede8); background-image: var(--ql-sheen, none); color: var(--ql-text, #111110); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); transition: box-shadow var(--ql-m-fast, 160ms) ease-out; }
.search-field-root:focus-within { box-shadow: 0 0 0 2px var(--ql-focus, #3b5bdb); }
.search-field-icon { width: 18px; height: 18px; flex: none; color: var(--ql-text-3, #6d6b64); margin-right: 6px; }
.search-field-input { flex: 1; min-width: 0; height: 46px; border: 0; outline: 0; background: none; color: inherit; font: 520 var(--ql-t-14, .875rem) / 1.2 var(--ql-font, ui-sans-serif, system-ui, sans-serif); padding: 0; appearance: none; }
.search-field-input::placeholder { color: var(--ql-text-3, #6d6b64); }
.search-field-input::-webkit-search-cancel-button { display: none; }
@media (max-width: 900px) { .search-field-input { font-size: 16px; } }
.search-field-kbd { display: inline-grid; place-items: center; min-width: 22px; height: 22px; padding: 0 6px; margin-right: 10px; border-radius: 6px; font: 600 var(--ql-t-11, .6875rem) / 1 var(--ql-font, sans-serif); color: var(--ql-text-2, #4a4944); background: var(--ql-surface-3, #e5e3dc); box-shadow: 0 0 0 1px var(--ql-hairline, rgba(17,17,16,.1)); pointer-events: none; }
.search-field-clear { position: relative; display: inline-grid; place-items: center; flex: none; width: 44px; height: 44px; border: 0; border-radius: var(--ql-r-pill, 999px); background: none; color: var(--ql-text-3, #6d6b64); cursor: pointer; transition: background-color var(--ql-m-fast, 160ms) ease-out, color var(--ql-m-fast, 160ms) ease-out, scale var(--ql-m-press, 150ms) ease-out; }
.search-field-clear:active { scale: 0.94; }
.search-field-clear:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: -2px; }
@media (hover: hover) { .search-field-clear:hover { background: var(--ql-surface-3, #e5e3dc); color: var(--ql-text, #111110); } }
.search-field-clear svg { width: 16px; height: 16px; }
.search-field-demo { width: min(520px, 100%); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); }
.search-field-list { list-style: none; margin: 10px 0 0; padding: 6px; border-radius: var(--ql-r-3, 16px); background-color: var(--ql-surface-1, #faf9f6); background-image: var(--ql-sheen, none); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); }
.search-field-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; padding: 0 12px; border-radius: var(--ql-r-2, 12px); font-size: var(--ql-t-14, .875rem); }
.search-field-item:hover { background: var(--ql-surface-2, #eeede8); }
.search-field-item span:last-child { font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); }
.search-field-empty { padding: 14px 12px; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); }
.search-field-item mark { background: none; color: inherit; font-weight: 650; text-decoration: underline; text-decoration-color: var(--ql-hairline-strong, rgba(17,17,16,.22)); text-underline-offset: 3px; }
@media (forced-colors: active) { .search-field-root:focus-within { outline: 2px solid Highlight; outline-offset: 2px; } }
@media (prefers-reduced-motion: reduce) { .search-field-root, .search-field-clear { transition: none; } .search-field-clear:active { scale: 1; } }
`;

function typingElsewhere(t: EventTarget | null, self: HTMLElement | null) {
  const el = t as HTMLElement | null;
  if (!el || el === self) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

export default function SearchField({ value, onChange, onSearch, placeholder = "Search", hints, label = "Search" }: SearchFieldProps) {
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();
  const [focused, setFocused] = useState(false);
  const focusKey = hints?.focus ?? "/";
  const clearKey = hints?.clear ?? "Esc";

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== focusKey || e.metaKey || e.ctrlKey || e.altKey) return;
      if (typingElsewhere(e.target, ref.current)) return;
      if (e.target === ref.current) return;
      e.preventDefault();
      ref.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusKey]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      if (value) { e.preventDefault(); onChange(""); } else ref.current?.blur();
    } else if (e.key === "Enter") {
      if (e.nativeEvent.isComposing) return;
      onSearch?.(value);
    }
  };

  const showFocusHint = !focused && !value;
  const showClearHint = focused && value;

  return (
    <div className="search-field-root" role="search">
      <style>{css}</style>
      <svg className="search-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
      <input
        id={id}
        ref={ref}
        className="search-field-input"
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        aria-keyshortcuts={focusKey}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      {showFocusHint ? <kbd className="search-field-kbd" aria-hidden="true">{focusKey}</kbd> : null}
      {showClearHint ? <kbd className="search-field-kbd" aria-hidden="true">{clearKey}</kbd> : null}
      {value ? (
        <button type="button" className="search-field-clear" aria-label="Clear search" onClick={() => { onChange(""); ref.current?.focus(); }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      ) : <span style={{ width: 10 }} aria-hidden="true" />}
    </div>
  );
}

const SUGGESTIONS: [string, string][] = [
  ["Opening range breakout", "Setup"],
  ["Overtrading after a loss", "Mistake"],
  ["Weekly review, week 12", "Review"],
  ["Size down on Fridays", "Rule"],
  ["Pre-market plan", "Routine"],
  ["Revenge trade checklist", "Mistake"],
  ["Risk per trade 0.5R", "Rule"],
];

export function Demo() {
  const [q, setQ] = useState("");
  const [last, setLast] = useState("");
  const term = q.trim().toLowerCase();
  const hits = term ? SUGGESTIONS.filter(([t]) => t.toLowerCase().includes(term)) : SUGGESTIONS.slice(0, 4);
  return (
    <div className="search-field-demo">
      <style>{css}</style>
      <SearchField value={q} onChange={setQ} onSearch={setLast} placeholder="Search notes, rules and reviews" />
      <ul className="search-field-list" aria-live="polite">
        {hits.length ? hits.map(([t, k]) => {
          const i = term ? t.toLowerCase().indexOf(term) : -1;
          return (
            <li className="search-field-item" key={t}>
              <span>{i < 0 ? t : <>{t.slice(0, i)}<mark>{t.slice(i, i + term.length)}</mark>{t.slice(i + term.length)}</>}</span>
              <span>{k}</span>
            </li>
          );
        }) : <li className="search-field-empty">Nothing matches "{q}".</li>}
      </ul>
      {last ? <p style={{ margin: "10px 6px 0", fontSize: "var(--ql-t-12, .75rem)", color: "var(--ql-text-3, #6d6b64)" }}>Searched for "{last}".</p> : null}
    </div>
  );
}
