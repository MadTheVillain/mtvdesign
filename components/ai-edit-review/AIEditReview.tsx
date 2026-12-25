// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

export type Edit = { id: string; from: string; to: string; title: string; why: string };
export type Segment = string | Edit;
export type EditStatus = "pending" | "accepted" | "rejected";

export type AIEditReviewProps = {
  title?: string;                       // note title
  tag?: string;                         // small chip next to the title
  paragraphs?: Segment[][];             // plain strings and suggested edits
  readingMs?: number;                   // how long the "Reading your note" phase lasts
  onAccept?: (edit: Edit) => void;      // fired once per edit that really changed
  onReject?: (edit: Edit) => void;
  onAcceptAll?: (edits: Edit[]) => void;
  onRejectAll?: (edits: Edit[]) => void;
  onUndo?: (edits: Edit[]) => void;
  onSave?: (text: string) => Promise<void>; // throw to show "Not saved"
  className?: string;
  style?: CSSProperties;
};

const isEdit = (s: Segment): s is Edit => typeof s !== "string";
const DEMO: Segment[][] = [
  ["Focus on ES and NQ. ", { id: "e1", from: "I will trade whatever looks good", to: "I will trade only the opening range break", title: "Narrow the scope", why: "One setup is easier to review at the end of the day." }, "."],
  ["Risk is ", { id: "e2", from: "around 1R", to: "1R", title: "Fix the risk", why: "A plan needs one number, not a range." }, " per trade. If I lose ", { id: "e3", from: "a few", to: "2R", title: "Name the daily stop", why: "A stop you can count is a stop you can keep." }, " I am done for the day."],
  ["After a loss I ", { id: "e4", from: "get back in fast", to: "wait ten minutes and read this plan again", title: "Slow down after a loss", why: "Your last review flagged quick re-entries." }, ". No entries in the last ", { id: "e5", from: "few minutes", to: "15 minutes", title: "Make the cutoff exact", why: "Closing hours are thin and fast." }, " before the close."],
  ["Review tonight: did I follow the plan?", { id: "e6", from: "", to: " Write one lesson.", title: "Add a lesson", why: "A review without a lesson is only a recap." }],
];

/** The note as it would be saved: accepted edits use the new words, all others keep the old ones. */
export function resultText(paragraphs: Segment[][], status: Record<string, EditStatus>): string {
  return paragraphs.map((p) => p.map((s) => (isEdit(s) ? (status[s.id] === "accepted" ? s.to : s.from) : s)).join("")).join("\n\n");
}

export default function AIEditReview({
  title = "Tuesday plan", tag = "Day plan", paragraphs = DEMO, readingMs = 1100,
  onAccept, onReject, onAcceptAll, onRejectAll, onUndo, onSave, className, style,
}: AIEditReviewProps = {}) {
  const edits = paragraphs.flat().filter(isEdit);
  const [status, setStatus] = useState<Record<string, EditStatus>>({});
  const statusRef = useRef<Record<string, EditStatus>>({});
  const undoStack = useRef<string[][]>([]);
  const [sel, setSel] = useState<string | null>(edits[0]?.id ?? null);
  const [reading, setReading] = useState(readingMs > 0);
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [note, setNote] = useState("");
  const saveSeq = useRef(0);
  const alive = useRef(true);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    if (readingMs <= 0 || (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)) { setReading(false); return; }
    const t = setTimeout(() => setReading(false), readingMs);
    return () => clearTimeout(t);
  }, [readingMs]);

  const st = (id: string): EditStatus => status[id] ?? "pending";
  const pending = edits.filter((e) => st(e.id) === "pending");
  const text = resultText(paragraphs, status);

  // Only a pending edit can change. A second tap, a late tap or Accept All after Accept does nothing.
  const decide = useCallback((ids: string[], next: "accepted" | "rejected", bulk = false) => {
    const changed = edits.filter((e) => ids.includes(e.id) && (statusRef.current[e.id] ?? "pending") === "pending");
    if (!changed.length) return;
    const nextMap = { ...statusRef.current };
    changed.forEach((e) => { nextMap[e.id] = next; });
    statusRef.current = nextMap; setStatus(nextMap);
    undoStack.current.push(changed.map((e) => e.id));
    saveSeq.current++; setSave("idle");
    setNote(`${next === "accepted" ? "Accepted" : "Rejected"} ${bulk ? changed.length + " edits" : changed[0].title}. ${edits.filter((e) => (nextMap[e.id] ?? "pending") === "pending").length} left.`);
    if (bulk) (next === "accepted" ? onAcceptAll : onRejectAll)?.(changed);
    else (next === "accepted" ? onAccept : onReject)?.(changed[0]);
    if (!bulk) {
      const i = edits.findIndex((e) => e.id === changed[0].id);
      const after = [...edits.slice(i + 1), ...edits.slice(0, i)].find((e) => (nextMap[e.id] ?? "pending") === "pending");
      if (after) setSel(after.id);
    }
  }, [edits, onAccept, onReject, onAcceptAll, onRejectAll]);

  const undo = () => {
    const ids = undoStack.current.pop(); if (!ids) return;
    const nextMap = { ...statusRef.current }; ids.forEach((id) => { nextMap[id] = "pending"; });
    statusRef.current = nextMap; setStatus(nextMap); setSel(ids[0]);
    saveSeq.current++; setSave("idle"); setNote(`Undone. ${ids.length} back to pending.`);
    onUndo?.(edits.filter((e) => ids.includes(e.id)));
  };

  const move = (d: number) => {
    if (!edits.length) return;
    const i = Math.max(0, edits.findIndex((e) => e.id === sel));
    setSel(edits[(i + d + edits.length) % edits.length].id);
  };

  const doSave = async () => {
    if (save === "saving") return;
    const mine = ++saveSeq.current; setSave("saving");
    try { await (onSave ? onSave(text) : new Promise<void>((r) => setTimeout(r, 700))); if (alive.current && mine === saveSeq.current) setSave("saved"); }
    catch { if (alive.current && mine === saveSeq.current) setSave("error"); }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key; const cur = edits.find((x) => x.id === sel);
    if (k === "ArrowRight" || k === "j") { e.preventDefault(); move(1); }
    else if (k === "ArrowLeft" || k === "k") { e.preventDefault(); move(-1); }
    else if (cur && k === "a") decide([cur.id], "accepted");
    else if (cur && k === "r") decide([cur.id], "rejected");
  };

  const cur = edits.find((e) => e.id === sel) ?? null;
  const curSt = cur ? st(cur.id) : "pending";
  const idx = cur ? edits.indexOf(cur) + 1 : 0;
  const words = (s: string) => s.split(/(\s+)/).map((w, i) => (/^\s+$/.test(w) ? w : <span key={i} className="qlaer-w" style={{ "--d": `${i * 20}ms` } as CSSProperties}>{w}</span>));

  const mark = (e: Edit) => {
    const s = st(e.id), on = sel === e.id;
    if (s === "accepted") return <button type="button" key={e.id} className="qlaer-mk qlaer-acc" aria-label={`Accepted: ${e.title}. Select`} onClick={() => setSel(e.id)}>{words(e.to)}</button>;
    if (s === "rejected") return <button type="button" key={e.id} className="qlaer-mk qlaer-rej" aria-label={`Rejected: ${e.title}. Select`} onClick={() => setSel(e.id)}>{e.from || "\u200b"}</button>;
    return (
      <button type="button" key={e.id} aria-pressed={on} aria-label={`Suggestion: ${e.title}. Select`} className={"qlaer-mk qlaer-pen" + (on ? " qlaer-on" : "") + (reading ? " qlaer-read" : "")} onClick={() => setSel(e.id)}>
        {on ? <><del>{e.from}</del><ins>{e.to}</ins></> : e.from || <span className="qlaer-caret">+</span>}
      </button>
    );
  };

  return (
    <div ref={root} className={"qlaer-root" + (className ? " " + className : "")} style={style} onKeyDown={onKey}>
      <style>{CSS}</style>
      <div className="qlaer-head"><b>{title}</b><span className="qlaer-tag">{tag}</span></div>
      <div className="qlaer-body">
        {paragraphs.map((p, i) => <p key={i}>{p.map((s, j) => (isEdit(s) ? mark(s) : <span key={j}>{s}</span>))}</p>)}
      </div>

      {cur && (
        <div className="qlaer-card" role="group" aria-label="Review this edit">
          <div className="qlaer-ct">{cur.title}<span>Edit {idx} of {edits.length}</span></div>
          <div className="qlaer-diff"><del>{cur.from || "(nothing)"}</del><i aria-hidden="true">to</i><ins>{cur.to || "(nothing)"}</ins></div>
          <p className="qlaer-why">{cur.why}</p>
          <div className="qlaer-act">
            {curSt === "pending" ? <>
              <button type="button" className="qlaer-btn" onClick={() => decide([cur.id], "rejected")}>Reject</button>
              <button type="button" className="qlaer-btn qlaer-pri" onClick={() => decide([cur.id], "accepted")}>Accept</button>
            </> : <span className="qlaer-done">{curSt === "accepted" ? "Accepted" : "Rejected"}</span>}
          </div>
        </div>
      )}

      <details className="qlaer-final"><summary>Final text ({text.split(/\s+/).filter(Boolean).length} words)</summary><pre>{text}</pre></details>

      <div className="qlaer-bar">
        <span className="qlaer-stat">{reading ? <><i className="qlaer-spin" />Reading your note</> : pending.length ? `${pending.length} of ${edits.length} pending` : "All reviewed"}</span>
        <button type="button" className="qlaer-ic" aria-label="Previous edit" onClick={() => move(-1)}>&lt;</button>
        <button type="button" className="qlaer-ic" aria-label="Next edit" onClick={() => move(1)}>&gt;</button>
        <button type="button" className="qlaer-btn qlaer-quiet" disabled={!pending.length} onClick={() => decide(pending.map((e) => e.id), "rejected", true)}>Reject all</button>
        <button type="button" className="qlaer-btn" disabled={!pending.length} onClick={() => decide(pending.map((e) => e.id), "accepted", true)}>Accept all</button>
        <button type="button" className="qlaer-btn qlaer-quiet" disabled={!undoStack.current.length} onClick={undo}>Undo</button>
        <button type="button" className="qlaer-btn qlaer-pri qlaer-save" disabled={save === "saving"} onClick={doSave}>{save === "saving" ? "Saving" : save === "saved" ? "Saved" : save === "error" ? "Not saved, retry" : "Save note"}</button>
      </div>
      <div className="qlaer-sr" role="status" aria-live="polite">{note}</div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box" }}>
      <AIEditReview />
    </div>
  );
}

const CSS = `
.qlaer-root{width:min(760px,100%);box-sizing:border-box;font-family:var(--ql-font,system-ui,sans-serif);color:var(--ql-text,#111110);background:var(--ql-surface-1,#faf9f6);border-radius:var(--ql-r-4,28px);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.08)),var(--ql-lift,0 1px 2px rgba(17,17,16,.06),0 18px 40px -18px rgba(17,17,16,.25));padding:8px 8px 8px}
.qlaer-root *{box-sizing:border-box}
.qlaer-head{display:flex;align-items:center;gap:10px;padding:16px 20px 4px;font-size:var(--ql-t-16,1rem)}
.qlaer-head b{font-family:var(--ql-font-display,inherit);font-weight:600;font-size:var(--ql-t-20,1.25rem);letter-spacing:-.02em}
.qlaer-tag{font-size:var(--ql-t-12,.75rem);color:var(--ql-text-2,#4a4944);background:var(--ql-surface-2,#eeede8);border-radius:var(--ql-r-pill,999px);padding:3px 10px}
.qlaer-body{padding:8px 20px 12px;font-size:var(--ql-t-16,1rem);line-height:1.75}
.qlaer-body p{margin:0 0 12px}
.qlaer-mk{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;position:relative;border-radius:4px}
.qlaer-mk::before{content:"";position:absolute;inset:-10px -2px}
.qlaer-pen{background:linear-gradient(var(--ql-text-3,#6d6b64),var(--ql-text-3,#6d6b64)) 0 100%/100% 1.5px no-repeat;transition:background-size var(--ql-m-move,320ms) ease,background-color var(--ql-m-fast,160ms)}
.qlaer-read{background-size:0 1.5px}
.qlaer-pen:hover{background-color:color-mix(in srgb,var(--ql-text,#111110) 7%,transparent)}
.qlaer-on{background-color:color-mix(in srgb,var(--ql-text,#111110) 6%,transparent);background-image:none}
.qlaer-on del{color:var(--ql-down,#b3261e);background:var(--ql-down-wash,rgba(179,38,30,.1));text-decoration:line-through;border-radius:4px;padding:0 2px}
.qlaer-on ins{color:var(--ql-up,#0b6e4d);background:var(--ql-up-wash,rgba(11,110,77,.1));text-decoration:none;border-radius:4px;padding:0 2px;margin-left:3px}
.qlaer-caret{display:inline-grid;place-items:center;width:1.2em;height:1.2em;border-radius:50%;background:var(--ql-surface-3,#e5e3dc);font-size:.8em;line-height:1}
.qlaer-w{display:inline-block;white-space:pre;animation:qlaer-in var(--ql-m-move,320ms) cubic-bezier(.22,1,.36,1) backwards;animation-delay:var(--d,0ms)}
.qlaer-rej{animation:qlaer-fade var(--ql-m-move,320ms) ease backwards}
@keyframes qlaer-in{from{opacity:0;filter:blur(5px);transform:translateY(3px)}}
@keyframes qlaer-fade{from{opacity:0;filter:blur(4px)}}
.qlaer-card{margin:4px 12px 8px;padding:16px 18px;background:var(--ql-surface-2,#eeede8);border-radius:var(--ql-r-3,20px);box-shadow:inset 0 0 0 1px var(--ql-hairline,rgba(17,17,16,.08))}
.qlaer-ct{display:flex;justify-content:space-between;gap:12px;font-weight:600;font-size:var(--ql-t-14,.875rem)}
.qlaer-ct span{font-weight:400;font-size:var(--ql-t-12,.75rem);color:var(--ql-text-3,#6d6b64)}
.qlaer-diff{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0 6px;font-size:var(--ql-t-14,.875rem)}
.qlaer-diff del{color:var(--ql-down,#b3261e);background:var(--ql-down-wash,rgba(179,38,30,.1));border-radius:6px;padding:2px 8px}
.qlaer-diff ins{color:var(--ql-up,#0b6e4d);background:var(--ql-up-wash,rgba(11,110,77,.1));border-radius:6px;padding:2px 8px;text-decoration:none}
.qlaer-diff i{font-style:normal;color:var(--ql-text-3,#6d6b64);font-size:var(--ql-t-12,.75rem)}
.qlaer-why{margin:0 0 12px;font-size:var(--ql-t-13,.8125rem);color:var(--ql-text-2,#4a4944);line-height:1.5}
.qlaer-act{display:flex;gap:8px;justify-content:flex-end;align-items:center;min-height:44px}
.qlaer-done{font-size:var(--ql-t-13,.8125rem);color:var(--ql-text-2,#4a4944);padding:0 8px}
.qlaer-final{margin:0 20px 8px;font-size:var(--ql-t-12,.75rem);color:var(--ql-text-3,#6d6b64)}
.qlaer-final summary{cursor:pointer;min-height:32px;display:flex;align-items:center}
.qlaer-final pre{margin:4px 0 8px;white-space:pre-wrap;font:inherit;font-size:var(--ql-t-13,.8125rem);line-height:1.6;color:var(--ql-text-2,#4a4944)}
.qlaer-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:10px 10px 8px;border-top:1px solid var(--ql-hairline,rgba(17,17,16,.08))}
.qlaer-stat{display:flex;align-items:center;gap:8px;flex:1 1 150px;padding-left:10px;font-size:var(--ql-t-13,.8125rem);color:var(--ql-text-2,#4a4944)}
.qlaer-spin{width:12px;height:12px;border-radius:50%;border:2px solid var(--ql-hairline-strong,rgba(17,17,16,.2));border-top-color:var(--ql-text,#111110);animation:qlaer-spin 800ms linear infinite}
@keyframes qlaer-spin{to{transform:rotate(360deg)}}
.qlaer-btn,.qlaer-ic{min-height:44px;font:inherit;font-size:var(--ql-t-13,.8125rem);font-weight:500;color:var(--ql-text,#111110);background:var(--ql-surface-3,#e5e3dc);border:0;border-radius:var(--ql-r-pill,999px);padding:0 16px;cursor:pointer;transition:transform var(--ql-m-press,150ms) ease,background var(--ql-m-fast,160ms) ease,opacity var(--ql-m-fast,160ms)}
.qlaer-ic{min-width:44px;padding:0;background:none}
.qlaer-quiet{background:none;color:var(--ql-text-2,#4a4944)}
.qlaer-pri{background:var(--ql-accent,#111110);color:var(--ql-on-accent,#faf9f6)}
.qlaer-btn:hover:not(:disabled),.qlaer-ic:hover{background:color-mix(in srgb,var(--ql-text,#111110) 12%,transparent)}
.qlaer-pri:hover:not(:disabled){background:var(--ql-accent,#111110);opacity:.88}
.qlaer-btn:active:not(:disabled),.qlaer-ic:active{transform:scale(.96)}
.qlaer-btn:disabled{opacity:.4;cursor:default}
.qlaer-root button:focus-visible,.qlaer-root summary:focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:2px}
.qlaer-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.qlaer-root{position:relative}
@media (max-width:520px){.qlaer-save{flex:1 1 100%}.qlaer-body{padding-inline:14px}.qlaer-head{padding-inline:14px}}
@media (prefers-reduced-motion:reduce){.qlaer-root *,.qlaer-root *::before{animation:none!important;transition:none!important}}
`;
