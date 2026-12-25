// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

export type BranchStatus = "idle" | "work" | "ask" | "done";
export type Branch = {
  id: string;
  name: string;
  /** One line: the rule this branch follows. */
  rule: string;
  /** Risk this branch may use, in R. */
  limit: number;
  /** Ask before taking the entry. */
  confirm?: boolean;
  /** The question shown with Skip / Take it. */
  question?: string;
  st?: BranchStatus;
  /** Progress 0..1 of the run. */
  prog?: number;
  /** null until answered. */
  taken?: boolean | null;
};
export type BranchSummary = { used: number; budget: number; branches: Branch[] };
export type AgentBranchTreeProps = {
  goal?: string;
  goalNote?: string;
  branches?: Branch[];
  /** Whole-day risk budget in R. Branch limits cannot add up to more. */
  budget?: number;
  /** Fired with the branches after every edit, add or remove. */
  onChange?: (branches: Branch[]) => void;
  onRun?: (branches: Branch[]) => void;
  onDecision?: (branch: Branch, take: boolean) => void;
  onDone?: (summary: BranchSummary) => void;
  /** Demo: start one run by itself after a moment. */
  autoRun?: boolean;
  /** Minimum height of the card, px. */
  minHeight?: number;
  className?: string;
  style?: CSSProperties;
};

const DEMO: Branch[] = [
  { id: "b1", name: "Range break", rule: "Long above the opening range high, after a retest", limit: 0.5 },
  { id: "b2", name: "Failed breakout", rule: "Fade a break that closes back inside the range", limit: 0.5, confirm: true, question: "Price closed back inside. Take the fade?" },
  { id: "b3", name: "News filter", rule: "Stay flat 5 minutes around red news", limit: 0.25 },
];
const MAX_BRANCHES = 5;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const fmtRisk = (n: number) => `${parseFloat(Math.max(0, n).toFixed(2))}R`;
const usedOf = (b: Branch) => { const p = b.prog ?? 0; return b.confirm ? (b.taken ? b.limit * clamp((p - 0.5) / 0.5) : 0) : b.limit * p; };
const LABEL: Record<BranchStatus, string> = { idle: "Waiting", work: "Watching", ask: "Needs you", done: "Done" };

function elbow(x1: number, y1: number, x2: number, y2: number) {
  const dy = y2 - y1;
  if (Math.abs(dy) < 1) return `M${x1} ${y1}H${x2}`;
  const r = Math.max(0, Math.min(16, Math.abs(dy) / 2, (x2 - x1) / 2)), s = dy > 0 ? 1 : -1, xm = (x1 + x2) / 2;
  return `M${x1} ${y1}H${xm - r}Q${xm} ${y1} ${xm} ${y1 + s * r}V${y2 - s * r}Q${xm} ${y2} ${xm + r} ${y2}H${x2}`;
}

function StatusIcon({ st, prog }: { st: BranchStatus; prog: number }) {
  if (st === "work") {
    const f = clamp(prog, 0.04, 1), a = f * 2 * Math.PI, x = 8 + 4.2 * Math.sin(a), y = 8 - 4.2 * Math.cos(a);
    return (
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.5" />
        {f >= 0.999 ? <circle cx="8" cy="8" r="4.2" fill="currentColor" /> : <path d={`M8 8V3.8A4.2 4.2 0 ${f > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}Z`} fill="currentColor" />}</svg>
    );
  }
  if (st === "ask") return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6.2" /><path d="M8 4.8v3.8M8 11.2v.01" /></svg>;
  if (st === "done") return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6.2" /><path d="M5.4 8.2l1.8 1.8 3.5-3.8" /></svg>;
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2.4" aria-hidden="true"><circle cx="8" cy="8" r="6.2" /></svg>;
}

type Geo = { w: number; h: number; nodes: Record<string, { x: number; y: number; w: number; h: number }> };

export default function AgentBranchTree({
  goal = "Tuesday plan", goalNote = "Demo session, ES and NQ", branches: initial = DEMO, budget = 2,
  onChange, onRun, onDecision, onDone, autoRun = false, minHeight = 600, className, style,
}: AgentBranchTreeProps) {
  const [bs, setBs] = useState<Branch[]>(() => initial.map((b) => ({ st: "idle", prog: 0, taken: null, ...b })));
  const [lead, setLead] = useState<"idle" | "work" | "done">("idle");
  const [running, setRunning] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [geo, setGeo] = useState<Geo | null>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const mains = useRef<Record<string, HTMLButtonElement | null>>({});
  const popRef = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const toastT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const rid = useRef(0);
  const reduced = useRef(false);
  const cb = useRef({ onChange, onRun, onDecision, onDone });
  cb.current = { onChange, onRun, onDecision, onDone };
  const strip = (list: Branch[]) => list.map(({ id, name, rule, limit, confirm, question }) => ({ id, name, rule, limit, confirm, question }));

  const say = (t: string) => { setToast(t); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(""), 2400); };
  const later = (f: () => void, ms: number) => { const my = rid.current; timers.current.push(setTimeout(() => { if (my === rid.current) f(); }, ms)); };
  const clearAll = () => { rid.current++; timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => { reduced.current = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches; return () => { clearAll(); clearTimeout(toastT.current); }; }, []);

  const bsRef = useRef(bs);
  bsRef.current = bs;
  const edit = (fn: (l: Branch[]) => Branch[]) => { const n = fn(bsRef.current); bsRef.current = n; setBs(n); cb.current.onChange?.(strip(n)); };
  const swId = useId();
  const patch = (id: string, p: Partial<Branch>) => edit((l) => l.map((b) => (b.id === id ? { ...b, ...p } : b)));

  // The run: rules check first, then every branch watches; one may stop and ask; then all merge into the review.
  const start = () => {
    clearAll();
    setOpen(null);
    setRunning(true);
    setLead("work");
    setBs((l) => l.map((b) => ({ ...b, st: "idle", prog: 0, taken: null })));
    cb.current.onRun?.(strip(bs));
    later(() => {
      setLead("done");
      bs.forEach((b, i) => later(() => setBs((l) => l.map((x) => (x.id === b.id ? { ...x, st: "work" } : x))), i * 260));
    }, reduced.current ? 100 : 900);
  };
  const stop = () => {
    clearAll();
    setRunning(false);
    setLead((v) => (v === "done" && bs.every((b) => b.st === "done") ? v : "idle"));
    setBs((l) => l.map((b) => (b.st === "done" ? b : { ...b, st: "idle", prog: 0, taken: null })));
    say("Stopped");
  };
  const startRef = useRef(start);
  startRef.current = start;

  useEffect(() => {
    if (!autoRun) return;
    const t = setTimeout(() => startRef.current(), 1000);
    return () => clearTimeout(t);
  }, [autoRun]);

  // One clock moves every watching branch forward.
  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => {
      setBs((l) => l.map((b, i) => {
        if (b.st !== "work") return b;
        const p = reduced.current ? 1 : Math.min(1, (b.prog ?? 0) + 0.034 * (1 - i * 0.07));
        if (b.confirm && b.taken == null && p >= 0.5) return { ...b, prog: 0.5, st: "ask" };
        return p >= 1 ? { ...b, prog: 1, st: "done" } : { ...b, prog: p };
      }));
    }, 60);
    return () => clearInterval(iv);
  }, [running]);

  useEffect(() => {
    if (!running || !bs.length || !bs.every((b) => b.st === "done")) return;
    setRunning(false);
    const used = bs.reduce((s, b) => s + usedOf(b), 0);
    say(`All branches merged. ${fmtRisk(used)} of ${fmtRisk(budget)} used`);
    cb.current.onDone?.({ used, budget, branches: bs });
  }, [bs, running, budget]);

  const answer = (b: Branch, take: boolean) => {
    if (b.st !== "ask") return;
    setBs((l) => l.map((x) => (x.id === b.id && x.st === "ask" ? { ...x, taken: take, st: "work" } : x)));
    cb.current.onDecision?.(b, take);
    say(take ? `${b.name}: entry taken` : `${b.name}: skipped`);
  };

  const addBranch = () => {
    if (bs.length >= MAX_BRANCHES) return say(`${MAX_BRANCHES} branches is the most here`);
    if (bs.reduce((s, b) => s + b.limit, 0) + 0.25 > budget) return say("No risk budget left for another branch");
    const id = "b" + Date.now().toString(36);
    edit((l) => [...l, { id, name: "New setup", rule: "Write the rule in one line", limit: 0.25, st: "idle", prog: 0, taken: null }]);
    setOpen(id);
    say("Branch added");
  };
  const removeBranch = (b: Branch) => {
    if (bs.length < 2) return say("A plan needs at least one branch");
    edit((l) => l.filter((x) => x.id !== b.id));
    setOpen(null);
    say(`${b.name} removed`);
  };
  const closePop = (restore?: boolean) => { const id = open; setOpen(null); if (restore && id) requestAnimationFrame(() => mains.current[id]?.focus()); };

  // Measure every node so the connectors can be drawn between them.
  const measure = (): Geo | null => {
    const c = canvas.current;
    if (!c) return null;
    const cr = c.getBoundingClientRect(), nodes: Geo["nodes"] = {};
    for (const [k, el] of Object.entries(refs.current)) if (el) { const r = el.getBoundingClientRect(); nodes[k] = { x: r.left - cr.left, y: r.top - cr.top, w: r.width, h: r.height }; }
    return { w: cr.width, h: cr.height, nodes };
  };
  const [tick, setTick] = useState(0);
  useLayoutEffect(() => {
    const g = measure();
    if (g) setGeo((p) => (p && JSON.stringify(p) === JSON.stringify(g) ? p : g));
  });
  useEffect(() => {
    const c = canvas.current;
    if (!c || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setTick((t) => t + 1));
    ro.observe(c);
    return () => ro.disconnect();
  }, []);
  void tick;

  useEffect(() => {
    if (!open) return;
    popRef.current?.querySelector<HTMLInputElement>("input")?.focus();
    const away = (e: PointerEvent) => { const t = e.target as HTMLElement; if (!t.closest(".qlab-pop") && !t.closest(".qlab-node")) setOpen(null); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const narrow = (geo?.w ?? 1000) < 660;
  const N = geo?.nodes;
  const cy = (k: string) => (N?.[k] ? N[k].y + N[k].h / 2 : 0);
  const used = bs.reduce((s, b) => s + usedOf(b), 0);
  const doneCount = bs.filter((b) => b.st === "done").length;
  const allDone = bs.length > 0 && doneCount === bs.length;
  const sel = bs.find((b) => b.id === open);

  const paths: { d: string; cls: string; flow?: boolean; key: string }[] = [];
  const gates: { x: number; y: number; key: string }[] = [];
  if (N && N.goal && N.rules && N.review) {
    if (!narrow) {
      paths.push({ key: "g", d: `M${N.goal.x + N.goal.w} ${cy("goal")}H${N.rules.x}`, cls: lead !== "idle" ? "done" : "" });
      bs.forEach((b) => {
        const c = N[b.id];
        if (!c) return;
        const cls = b.st === "done" ? "done" : b.st === "ask" ? "ask" : b.st === "work" ? "work" : "";
        const out = elbow(N.rules.x + N.rules.w, cy("rules"), c.x, cy(b.id));
        paths.push({ key: b.id + "o", d: out, cls }, { key: b.id + "f", d: out, cls: "", flow: b.st === "work" });
        paths.push({ key: b.id + "i", d: elbow(c.x + c.w, cy(b.id), N.review.x, cy("review")), cls: b.st === "done" ? "done" : "" });
        if (b.st === "ask") gates.push({ key: b.id, x: c.x + c.w + 18, y: cy(b.id) });
      });
    } else {
      const tx = 14, order = ["goal", "rules", ...bs.map((b) => b.id), "review"].filter((k) => N[k]);
      order.forEach((k, i) => {
        const b = bs.find((x) => x.id === k), cls = k === "review" ? (allDone ? "done" : "") : k === "rules" || k === "goal" ? (lead !== "idle" ? "done" : "") : b?.st === "done" ? "done" : b?.st === "ask" ? "ask" : b?.st === "work" ? "work" : "";
        if (i > 0) paths.push({ key: k + "t", d: `M${tx} ${cy(order[i - 1])}V${cy(k) - 8}`, cls });
        paths.push({ key: k + "s", d: `M${tx} ${cy(k) - 8}Q${tx} ${cy(k)} ${tx + 8} ${cy(k)}H${N[k].x}`, cls }, ...(b && b.st === "work" ? [{ key: k + "f", d: `M${tx} ${cy(k) - 8}Q${tx} ${cy(k)} ${tx + 8} ${cy(k)}H${N[k].x}`, cls: "", flow: true }] : []));
      });
    }
  }

  const popStyle: CSSProperties = (() => {
    if (!geo || !open || !geo.nodes[open]) return {};
    if (narrow) return { left: 12, right: 12, bottom: 12, width: "auto" };
    const c = geo.nodes[open], W = 300;
    let x = c.x + c.w + 18;
    if (x + W > geo.w - 8) x = c.x - W - 18;
    return { left: Math.max(8, x), top: clamp(c.y - 10, 8, Math.max(8, geo.h - 372)), width: W };
  })();
  const ref = (k: string) => (el: HTMLElement | null) => { refs.current[k] = el; };

  return (
    <div className={"qlab-root" + (open ? " has-open" : "") + (className ? " " + className : "")} style={{ ...style, minHeight }}>
      <style>{CSS}</style>
      <div className="qlab-top">
        <div className="qlab-ttl"><b>{goal}</b><span>{bs.length} branches, risk in R</span></div>
        <div className="qlab-budget" aria-label={`Risk used ${fmtRisk(used)} of ${fmtRisk(budget)}`}>
          <span><em>{fmtRisk(used)}</em> of {fmtRisk(budget)}</span>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="10" pathLength="100" className="bg" /><circle cx="12" cy="12" r="10" pathLength="100" className="fg" strokeDasharray={`${clamp(used / budget) * 100} 100`} /></svg>
        </div>
        <button type="button" className={"qlab-run" + (running ? " is-stop" : "")} onClick={running ? stop : start}>{running ? <><i className="qlab-spin" />Stop</> : "Run session"}</button>
      </div>

      <div className="qlab-canvas" ref={canvas}>
        <svg className="qlab-paths" width={geo?.w ?? 0} height={geo?.h ?? 0} aria-hidden="true">
          {paths.map((p) => <path key={p.key} d={p.d} pathLength={p.flow ? 1000 : undefined} className={p.flow ? "fl" : "p " + p.cls} />)}
          {gates.map((g) => <circle key={g.key} cx={g.x} cy={g.y} r="5" className="gate" />)}
        </svg>

        <div className="qlab-hub" ref={ref("goal")}><span className="qlab-hic"><i /></span><span><b>{goal}</b><small>{goalNote}</small></span></div>
        <div className={"qlab-hub" + (lead === "work" ? " is-work" : "")} ref={ref("rules")}>
          <span className="qlab-hic"><StatusIcon st={lead === "work" ? "work" : lead === "done" ? "done" : "idle"} prog={0.6} /></span>
          <span><b>Rules check</b><small>{lead === "work" ? "Checking" : lead === "done" ? "Passed" : "Max 2 losses"}</small></span>
        </div>

        <div className={"qlab-col" + (open ? " is-focus" : "")}>
          {bs.map((b) => {
            const st = b.st ?? "idle", skipped = !!b.confirm && b.taken === false && st === "done", u = usedOf(b);
            return (
              <div key={b.id} className={`qlab-node is-${st}${open === b.id ? " is-sel" : ""}`} ref={ref(b.id)}>
                <button type="button" className="qlab-main" ref={(el) => { mains.current[b.id] = el; }} aria-haspopup="dialog" aria-expanded={open === b.id}
                  aria-label={`${b.name}, ${skipped ? "Skipped" : LABEL[st]}. Edit branch`} onClick={() => setOpen(open === b.id ? null : b.id)}>
                  <span className="qlab-r1">
                    <span className="qlab-shape" aria-hidden="true" data-k={b.id.length % 3} />
                    <span className="qlab-who"><b>{b.name || "Untitled"}</b><small>{b.confirm ? "Asks before entry" : "Runs on its own"}</small></span>
                    <span className={`qlab-chip is-${st}`}><StatusIcon st={st} prog={b.prog ?? 0} />{skipped ? "Skipped" : LABEL[st]}</span>
                  </span>
                  <span className="qlab-rule">{b.rule}</span>
                  <span className="qlab-r3"><span><b>{fmtRisk(u)}</b> of {fmtRisk(b.limit)}</span><span className="qlab-bar"><i style={{ width: `${b.limit ? clamp(u / b.limit) * 100 : 0}%` }} /></span></span>
                </button>
                {st === "ask" ? (
                  <div className="qlab-q" role="group" aria-label={`${b.name} needs a decision`}>
                    <span className="qlab-qt">{b.question ?? "Take this entry?"}</span>
                    <button type="button" className="qlab-btn" onClick={() => answer(b, false)}>Skip</button>
                    <button type="button" className="qlab-btn is-main" onClick={() => answer(b, true)}>Take it</button>
                  </div>
                ) : null}
              </div>
            );
          })}
          <button type="button" className="qlab-add" onClick={addBranch}><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>Add branch</button>
        </div>

        <div className={"qlab-hub" + (allDone ? " is-on" : "")} ref={ref("review")}>
          <span className="qlab-hic"><StatusIcon st={allDone ? "done" : "idle"} prog={0} /></span>
          <span><b>Review</b><small>{allDone ? "Closed" : `${doneCount} of ${bs.length} in`}</small></span>
        </div>

        {sel ? (
          <div className="qlab-pop" ref={popRef} role="dialog" aria-label={`Edit ${sel.name || "branch"}`} style={popStyle} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); closePop(true); } }}>
            <div className="qlab-ph">
              <input value={sel.name} aria-label="Branch name" maxLength={28} onChange={(e) => patch(sel.id, { name: e.target.value })} />
              <button type="button" className="qlab-x" aria-label="Close" onClick={() => closePop(true)}><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>
            </div>
            <input className="qlab-pr" value={sel.rule} aria-label="Rule" maxLength={90} onChange={(e) => patch(sel.id, { rule: e.target.value })} />
            {(() => {
              const others = bs.reduce((s, b) => s + (b.id === sel.id ? 0 : b.limit), 0), max = Math.max(sel.limit, Math.min(1, budget - others));
              return (
                <label className="qlab-lim"><span>Risk limit <em>{fmtRisk(sel.limit)}</em></span>
                  <input type="range" min={0.25} max={max} step={0.25} value={sel.limit} aria-valuetext={fmtRisk(sel.limit)} onChange={(e) => patch(sel.id, { limit: +e.target.value })} />
                  <small>{fmtRisk(Math.max(0, budget - others - sel.limit))} of {fmtRisk(budget)} left for other branches</small>
                </label>
              );
            })()}
            <div className="qlab-sw">
              <span id={swId}>Ask me before entry</span>
              <button type="button" role="switch" aria-checked={!!sel.confirm} aria-labelledby={swId} onClick={() => patch(sel.id, { confirm: !sel.confirm })} />
            </div>
            <div className="qlab-pf"><span>Edits apply to the next run</span><button type="button" className="qlab-rm" onClick={() => removeBranch(sel)}>Remove</button></div>
          </div>
        ) : null}
      </div>
      <div className="qlab-toast" role="status" aria-live="polite">{toast}</div>
    </div>
  );
}

const CSS = `
.qlab-root { position: relative; width: 100%; font-family: var(--ql-font, system-ui, sans-serif); color: var(--ql-text, #111110); background: var(--ql-surface-2, #eeede8); border-radius: var(--ql-r-4, 28px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,0.06)); overflow: hidden; display: flex; flex-direction: column; -webkit-font-smoothing: antialiased; }
.qlab-root *, .qlab-root *::before, .qlab-root *::after { box-sizing: border-box; }
:where(.qlab-root) button { font: inherit; color: inherit; cursor: pointer; }
.qlab-root button:focus-visible, .qlab-root input:focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 2px; }
.qlab-top { display: flex; align-items: center; gap: 16px; padding: 20px 22px 6px 26px; flex-wrap: wrap; }
.qlab-ttl { min-width: 0; margin-right: auto; display: flex; flex-direction: column; gap: 2px; }
.qlab-ttl b { font: 500 var(--ql-t-20, 1.25rem)/1.2 var(--ql-font-display, var(--ql-font, system-ui)); letter-spacing: -0.02em; }
.qlab-ttl span { font-size: var(--ql-t-13, 0.8125rem); color: var(--ql-text-3, #6d6b64); }
.qlab-budget { display: flex; align-items: center; gap: 10px; font-size: var(--ql-t-13, 0.8125rem); color: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; }
.qlab-budget em { font-style: normal; font-weight: 500; color: var(--ql-text, #111110); font-size: var(--ql-t-14, 0.875rem); }
.qlab-budget svg { transform: rotate(-90deg); }
.qlab-budget circle { fill: none; stroke-width: 3.2; }
.qlab-budget .bg { stroke: color-mix(in srgb, var(--ql-text, #111110) 12%, transparent); }
.qlab-budget .fg { stroke: var(--ql-text, #111110); transition: stroke-dasharray var(--ql-m-move, 320ms) ease; }
.qlab-run { min-height: 44px; padding: 0 22px; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font-weight: 500; font-size: var(--ql-t-14, 0.875rem); display: inline-flex; align-items: center; gap: 8px; transition: transform var(--ql-m-press, 150ms) ease; }
.qlab-run:active { transform: scale(0.97); }
.qlab-run.is-stop { background: color-mix(in srgb, var(--ql-text, #111110) 10%, transparent); color: var(--ql-text, #111110); }
.qlab-spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--ql-text, #111110) 25%, transparent); border-top-color: var(--ql-text, #111110); animation: qlab-sp 800ms linear infinite; }
@keyframes qlab-sp { to { transform: rotate(360deg); } }
.qlab-canvas { position: relative; flex: 1; padding: 28px 26px 44px; display: grid; grid-template-columns: auto auto minmax(0, 330px) auto; justify-content: center; align-items: center; column-gap: 54px; }
.qlab-paths { position: absolute; left: 0; top: 0; pointer-events: none; overflow: visible; }
.qlab-paths .p { fill: none; stroke: var(--ql-hairline-strong, rgba(17,17,16,0.2)); stroke-width: 1.5; stroke-linecap: round; transition: stroke var(--ql-m-move, 320ms) ease; }
.qlab-paths .p.done { stroke: var(--ql-text, #111110); }
.qlab-paths .p.work { stroke: color-mix(in srgb, var(--ql-text, #111110) 35%, transparent); }
.qlab-paths .p.ask { stroke: var(--ql-text, #111110); stroke-dasharray: 4 4; }
.qlab-paths .fl { fill: none; stroke: var(--ql-text, #111110); stroke-width: 2; stroke-linecap: round; stroke-dasharray: 140 860; stroke-dashoffset: 1000; animation: qlab-fl 1600ms cubic-bezier(0.45, 0, 0.55, 1) infinite; }
@keyframes qlab-fl { to { stroke-dashoffset: 0; } }
.qlab-paths .gate { fill: var(--ql-surface-2, #eeede8); stroke: var(--ql-text, #111110); stroke-width: 2; }
.qlab-hub { position: relative; z-index: 1; display: flex; align-items: center; gap: 10px; padding: 10px 16px 10px 10px; border-radius: var(--ql-r-2, 16px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,0.06)), var(--ql-lift, 0 4px 14px rgba(17,17,16,0.06)); white-space: nowrap; }
.qlab-hub b { display: block; font-weight: 500; font-size: var(--ql-t-14, 0.875rem); }
.qlab-hub small { display: block; font-size: var(--ql-t-12, 0.75rem); color: var(--ql-text-3, #6d6b64); }
.qlab-hic { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; color: var(--ql-text-3, #6d6b64); box-shadow: inset 0 0 0 1px var(--ql-hairline, rgba(17,17,16,0.1)); flex: none; }
.qlab-hic svg { width: 16px; height: 16px; }
.qlab-hic i { width: 12px; height: 12px; border-radius: 50%; background: var(--ql-text, #111110); }
.qlab-hub.is-on .qlab-hic { color: var(--ql-up, #0b6e4d); }
.qlab-hub.is-on small { color: var(--ql-up, #0b6e4d); }
.qlab-hub.is-work .qlab-hic { color: var(--ql-text, #111110); }
.qlab-col { display: flex; flex-direction: column; gap: 12px; min-width: 0; transition: opacity var(--ql-m-move, 320ms) ease; }
.qlab-node { position: relative; z-index: 1; border-radius: var(--ql-r-3, 22px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,0.06)), var(--ql-lift, 0 4px 14px rgba(17,17,16,0.06)); animation: qlab-in 420ms cubic-bezier(0.2, 0.9, 0.25, 1) both; transition: opacity var(--ql-m-move, 320ms) ease, box-shadow var(--ql-m-fast, 160ms) ease; }
@keyframes qlab-in { from { opacity: 0; } }
.qlab-node.is-sel { box-shadow: 0 0 0 1.5px var(--ql-text, #111110), var(--ql-lift, 0 4px 14px rgba(17,17,16,0.06)); }
.qlab-node.is-ask { box-shadow: 0 0 0 1.5px var(--ql-text, #111110), var(--ql-lift, 0 4px 14px rgba(17,17,16,0.06)); }
.qlab-col.is-focus .qlab-node:not(.is-sel):not(.is-ask) { opacity: 0.45; }
.qlab-main { display: block; width: 100%; text-align: left; padding: 14px 16px; border: 0; background: none; border-radius: inherit; transition: transform var(--ql-m-press, 150ms) ease; }
.qlab-main:active { transform: scale(0.99); }
.qlab-r1 { display: flex; align-items: center; gap: 12px; }
.qlab-shape { position: relative; flex: none; width: 34px; height: 34px; border-radius: 10px; box-shadow: inset 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,0.2)); }
.qlab-shape::after { content: ""; position: absolute; inset: 9px; border-radius: 3px; background: var(--ql-text, #111110); }
.qlab-shape[data-k="1"], .qlab-shape[data-k="1"]::after { border-radius: 50%; }
.qlab-shape[data-k="2"]::after { border-radius: 2px 8px 2px 8px; }
.qlab-who { flex: 1; min-width: 0; }
.qlab-who b { display: block; font-weight: 500; font-size: var(--ql-t-14, 0.875rem); letter-spacing: -0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qlab-who small { display: block; font-size: var(--ql-t-12, 0.75rem); color: var(--ql-text-3, #6d6b64); }
.qlab-chip { display: inline-flex; align-items: center; gap: 4px; align-self: flex-start; height: 22px; padding: 0 9px 0 6px; border-radius: var(--ql-r-pill, 999px); background: color-mix(in srgb, var(--ql-text, #111110) 7%, transparent); color: var(--ql-text-2, #4a4944); font-size: var(--ql-t-11, 0.6875rem); font-weight: 500; white-space: nowrap; }
.qlab-chip svg { width: 12px; height: 12px; }
.qlab-chip.is-ask { background: var(--ql-text, #111110); color: var(--ql-bg, #f3f2ee); }
.qlab-chip.is-done { color: var(--ql-up, #0b6e4d); background: var(--ql-up-wash, rgba(11,110,77,0.1)); }
.qlab-rule { display: block; margin-top: 10px; font-size: var(--ql-t-13, 0.8125rem); line-height: 1.4; color: var(--ql-text-2, #4a4944); }
.qlab-r3 { display: flex; align-items: center; gap: 10px; margin-top: 10px; font-size: var(--ql-t-12, 0.75rem); color: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; white-space: nowrap; }
.qlab-r3 b { font-weight: 500; color: var(--ql-text, #111110); }
.qlab-bar { flex: 1; height: 4px; border-radius: 4px; background: color-mix(in srgb, var(--ql-text, #111110) 10%, transparent); overflow: hidden; }
.qlab-bar i { display: block; height: 100%; background: var(--ql-text, #111110); transition: width 120ms linear; }
.qlab-q { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; margin: 0 16px; padding: 12px 0 14px; border-top: 1px solid var(--ql-hairline, rgba(17,17,16,0.1)); animation: qlab-in 300ms ease both; }
.qlab-qt { flex: 1 0 100%; font-size: var(--ql-t-13, 0.8125rem); color: var(--ql-text, #111110); }
.qlab-btn { min-height: 44px; padding: 0 18px; border: 0; border-radius: var(--ql-r-pill, 999px); background: color-mix(in srgb, var(--ql-text, #111110) 9%, transparent); font-weight: 500; font-size: var(--ql-t-13, 0.8125rem); transition: transform var(--ql-m-press, 150ms) ease; }
.qlab-btn.is-main { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.qlab-btn:active { transform: scale(0.97); }
.qlab-add { min-height: 44px; border: 0; border-radius: var(--ql-r-2, 16px); background: none; color: var(--ql-text-3, #6d6b64); font-size: var(--ql-t-13, 0.8125rem); display: flex; align-items: center; justify-content: center; gap: 6px; transition: color var(--ql-m-fast, 160ms) ease, background var(--ql-m-fast, 160ms) ease; }
@media (hover: hover) { .qlab-add:hover { color: var(--ql-text, #111110); background: color-mix(in srgb, var(--ql-text, #111110) 6%, transparent); } }
.qlab-pop { position: absolute; z-index: 5; width: 300px; max-width: calc(100% - 16px); padding: 14px; border-radius: var(--ql-r-3, 22px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,0.08)), 0 18px 44px color-mix(in srgb, var(--ql-text, #111110) 18%, transparent); animation: qlab-pop 280ms cubic-bezier(0.2, 0.9, 0.25, 1) both; }
@keyframes qlab-pop { from { opacity: 0; transform: translateY(-6px) scale(0.98); } }
.qlab-ph { display: flex; align-items: center; gap: 8px; }
.qlab-ph input { flex: 1; min-width: 0; height: 44px; padding: 0 10px; border: 0; border-radius: 12px; background: transparent; color: inherit; font: 500 var(--ql-t-16, 1rem)/1 var(--ql-font, system-ui, sans-serif); letter-spacing: -0.01em; }
.qlab-ph input:hover, .qlab-pr:hover { background: color-mix(in srgb, var(--ql-text, #111110) 5%, transparent); }
.qlab-x { width: 44px; height: 44px; border: 0; border-radius: 50%; background: none; display: grid; place-items: center; color: var(--ql-text-3, #6d6b64); }
.qlab-pr { width: 100%; height: 44px; padding: 0 10px; border: 0; border-radius: 12px; background: transparent; color: var(--ql-text-2, #4a4944); font: 400 var(--ql-t-13, 0.8125rem)/1 var(--ql-font, system-ui, sans-serif); }
.qlab-lim { display: block; margin: 8px 10px 0; font-size: var(--ql-t-13, 0.8125rem); color: var(--ql-text-3, #6d6b64); }
.qlab-lim span { display: flex; justify-content: space-between; }
.qlab-lim em { font-style: normal; font-weight: 500; color: var(--ql-text, #111110); font-variant-numeric: tabular-nums; }
.qlab-lim input { width: 100%; height: 32px; margin: 4px 0 0; accent-color: var(--ql-text, #111110); }
.qlab-lim small { font-size: var(--ql-t-12, 0.75rem); }
.qlab-sw { display: flex; align-items: center; justify-content: space-between; min-height: 44px; margin: 6px 10px 0; font-size: var(--ql-t-13, 0.8125rem); }
.qlab-sw button { position: relative; width: 44px; height: 26px; border: 0; border-radius: 13px; background: color-mix(in srgb, var(--ql-text, #111110) 18%, transparent); transition: background var(--ql-m-fast, 160ms) ease; }
.qlab-sw button::after { content: ""; position: absolute; left: 3px; top: 3px; width: 20px; height: 20px; border-radius: 50%; background: var(--ql-surface-1, #faf9f6); box-shadow: 0 1px 2px rgba(0,0,0,0.25); transition: transform var(--ql-m-move, 320ms) cubic-bezier(0.34, 1.56, 0.64, 1); }
.qlab-sw button[aria-checked="true"] { background: var(--ql-text, #111110); }
.qlab-sw button[aria-checked="true"]::after { transform: translateX(18px); }
.qlab-pf { display: flex; align-items: center; justify-content: space-between; margin: 6px 10px 0; font-size: var(--ql-t-12, 0.75rem); color: var(--ql-text-3, #6d6b64); }
.qlab-rm { min-height: 44px; padding: 0 10px; border: 0; background: none; border-radius: 10px; color: var(--ql-down, #b3261e); font-size: var(--ql-t-13, 0.8125rem); }
.qlab-toast { position: absolute; left: 26px; bottom: 14px; font-size: var(--ql-t-13, 0.8125rem); color: var(--ql-text-3, #6d6b64); pointer-events: none; min-height: 18px; }
@media (max-width: 760px) { .qlab-top { padding: 16px 16px 4px 18px; } .qlab-budget { display: none; } }
.qlab-root { container-type: inline-size; }
@container (max-width: 659px) {
  .qlab-canvas { grid-template-columns: minmax(0, 1fr); padding: 20px 14px 48px 34px; row-gap: 12px; justify-content: stretch; }
  .qlab-hub { white-space: normal; }
}
@media (prefers-reduced-motion: reduce) {
  .qlab-root *, .qlab-root *::before, .qlab-root *::after { animation: none !important; transition: none !important; }
  .qlab-paths .fl { display: none; }
}
`;

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", placeItems: "center", padding: 24 }}>
      <div style={{ width: "min(1040px, 100%)", minWidth: 0 }}>
        <AgentBranchTree autoRun minHeight={620} />
      </div>
    </div>
  );
}
