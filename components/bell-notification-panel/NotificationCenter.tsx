// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

export type Notice = {
  id: string;
  /** Who or what sent it, e.g. "ES alert". */
  source: string;
  /** Two or three letters in the round badge. Default: initials of the source. */
  badge?: string;
  /** What happened, e.g. "target hit on". */
  action: string;
  /** What it is about, e.g. "Opening range break". */
  target: string;
  preview?: string;
  /** Shown as it is, e.g. "2 min". */
  time: string;
  /** Rows are grouped by this, e.g. "Today". */
  group?: string;
  /** Which tab it belongs to: "alert", "rule", "review" or your own. */
  kind?: string;
  unread?: boolean;
  /** Colors the round badge: up (green) or down (red). Neutral when empty. */
  tone?: "up" | "down";
  /** The answer the row offers. */
  answer?: "choice" | "note" | "open";
};
export type Tab = { id: string; label: string; kinds?: string[] };
export type AnswerKind = "acknowledge" | "snooze" | "note" | "open";

export type NotificationCenterProps = {
  items?: Notice[];
  tabs?: Tab[];
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onTabChange?: (tab: string) => void;
  /** A row was marked done (the check). */
  onDone?: (id: string) => void;
  /** "Mark all as done": the ids in the open tab. */
  onDoneAll?: (ids: string[]) => void;
  /** An unread row was clicked and is read now. */
  onRead?: (id: string) => void;
  /** Acknowledge, snooze, add a note or open. May return a promise; a throw shows "Did not go through". */
  onAnswer?: (id: string, kind: AnswerKind, text?: string) => void | Promise<unknown>;
  /** Mark a row done by itself after it was acknowledged, snoozed or noted. */
  doneAfterAnswer?: boolean;
  width?: number;
  maxHeight?: number;
  text?: Partial<typeof TEXT>;
  className?: string;
  style?: React.CSSProperties;
};

const TEXT = {
  title: "Notifications", doneAll: "Mark all as done", done: "Mark as done",
  acknowledge: "Acknowledge", acknowledging: "Saving", acknowledged: "Acknowledged",
  snooze: "Snooze", snoozed: "Snoozed 1 h",
  note: "Add a note", noteFor: (s: string) => `Note for ${s}`, send: "Save", noted: (t: string) => `Note saved: ${t}`,
  open: "Open", opening: "Opening", opened: "Opened", failed: "Did not go through",
  emptyTitle: "You're all caught up", emptyText: "Alerts, rule warnings and review reminders show up here.",
  bell: (n: number) => (n ? `Notifications, ${n} new` : "Notifications"),
};

export const TABS: Tab[] = [
  { id: "all", label: "All" },
  { id: "alert", label: "Alerts", kinds: ["alert"] },
  { id: "rule", label: "Rules", kinds: ["rule"] },
  { id: "review", label: "Reviews", kinds: ["review"] },
];

// demo content, invented
export const ITEMS: Notice[] = [
  { id: "1", source: "ES alert", badge: "ES", kind: "alert", tone: "up", action: "target hit on", target: "Opening range break", preview: "Closed at +1.5R. Demo data.", time: "2 min", group: "Today", answer: "open", unread: true },
  { id: "2", source: "Daily loss rule", badge: "DL", kind: "rule", tone: "down", action: "is at 80% of", target: "Max loss for today", preview: "Two more stops and you are done for the day.", time: "18 min", group: "Today", answer: "choice", unread: true },
  { id: "3", source: "NQ alert", badge: "NQ", kind: "alert", tone: "down", action: "stopped out of", target: "Failed breakout", preview: "Closed at -1R. Add a note while it is fresh.", time: "1 h", group: "Today", answer: "note", unread: true },
  { id: "4", source: "Trade limit rule", badge: "TL", kind: "rule", action: "reached", target: "Max 3 trades", preview: "You took trade 3 of 3. Stand aside for now.", time: "3 h", group: "Today", answer: "choice" },
  { id: "5", source: "Weekly review", badge: "WR", kind: "review", action: "is due:", target: "Friday close", preview: "Five trades are still untagged.", time: "Yesterday", group: "Earlier", answer: "open" },
  { id: "6", source: "Plan reminder", badge: "PR", kind: "review", action: "reminder:", target: "Tomorrow's day plan", preview: "Write the plan before you log off.", time: "Yesterday", group: "Earlier" },
];

type Ans = { s: "busy" | "ok" | "fail"; kind: AnswerKind; text?: string };
type Ghost = { key: number; x: number; y: number; to?: string; label: string; icon: string; badge?: string };

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (v: string) => v.replace(/["\\]/g, "\\$&");
const initials = (s: string) => s.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();

const Tick = () => <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-7" /></svg>;
const Up = () => <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13.5v-11M3.5 7L8 2.5 12.5 7" /></svg>;
const Spin = () => (
  <svg className="qlnc-spin" viewBox="0 0 24 24" aria-hidden="true">
    {Array.from({ length: 8 }, (_, i) => <path key={i} d="M12 3v4.5" strokeWidth="2.6" transform={`rotate(${i * 45} 12 12)`} style={{ animationDelay: `${(i - 8) / 10}s` }} />)}
  </svg>
);
const Badge = ({ n, className = "qlnc-av" }: { n: { source: string; badge?: string; tone?: "up" | "down" }; className?: string }) => (
  <span className={`${className}${n.tone ? ` qlnc-${n.tone}` : ""}`} aria-hidden="true">{"badge" in n && n.badge ? n.badge : initials(n.source)}</span>
);

export default function NotificationCenter({
  items = ITEMS, tabs = TABS, defaultOpen = false, onOpenChange, onTabChange, onDone, onDoneAll, onRead, onAnswer,
  doneAfterAnswer = true, width = 400, maxHeight, text, className = "", style,
}: NotificationCenterProps) {
  const T = useMemo(() => ({ ...TEXT, ...text }), [text]);
  const [gone, setGone] = useState<string[]>([]);
  const [read, setRead] = useState<string[]>([]);
  const [out, setOut] = useState<string[]>([]);
  const [open, setOpenS] = useState(defaultOpen);
  const [tab, setTabS] = useState(tabs[0]?.id ?? "all");
  const [ans, setAns] = useState<Record<string, Ans>>({});
  const [noting, setNoting] = useState<Record<string, string>>({});
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [hit, setHit] = useState(0);
  const [ul, setUl] = useState({ x: 0, w: 0 });
  const root = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const gk = useRef(0);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const list = items.filter((n) => !gone.includes(n.id));
  const isUn = (n: Notice) => !!n.unread && !read.includes(n.id);
  const inTab = (n: Notice, id = tab) => { const t = tabs.find((x) => x.id === id); return !t?.kinds || t.kinds.includes(n.kind ?? ""); };
  const vis = list.filter((n) => inTab(n));
  const newCount = list.filter(isUn).length;
  const latest = useRef({ list, vis });
  useIso(() => { latest.current = { list, vis }; });

  const setOpen = (v: boolean) => { setOpenS(v); onOpenChange?.(v); };
  const setTab = (id: string) => { setTabS(id); onTabChange?.(id); };

  useIso(() => {
    const b = tabsRef.current?.querySelector<HTMLElement>(`[data-k="${esc(tab)}"]`);
    if (b) setUl({ x: b.offsetLeft + 10, w: b.offsetWidth - 20 });
  }, [tab, open, list.length]);

  // done: the row folds, a small copy of it flies into the bell, the bell rings and counts down
  const done = useCallback((id: string) => {
    const n = latest.current.list.find((x) => x.id === id);
    const row = wrap.current?.querySelector<HTMLElement>(`[data-id="${esc(id)}"] .qlnc-it`);
    const w = wrap.current, b = bell.current;
    if (!n || !w || !b) return;
    setOut((o) => (o.includes(id) ? o : [...o, id]));
    if (row && !reduced()) {
      const a = w.getBoundingClientRect(), s = row.getBoundingClientRect(), z = b.getBoundingClientRect(), k = ++gk.current;
      setGhosts((g) => [...g, { key: k, x: s.left - a.left + 16, y: s.top - a.top + 12, label: n.source.split(" ")[0], icon: n.source, badge: n.badge }]);
      requestAnimationFrame(() => requestAnimationFrame(() => setGhosts((g) => g.map((q) => (q.key === k
        ? { ...q, to: `translate(${z.left + z.width / 2 - s.left - 34}px,${z.top + 4 - s.top - 12}px) scale(.3)` } : q)))));
      setTimeout(() => { if (alive.current) setGhosts((g) => g.filter((q) => q.key !== k)); }, 580);
    }
    setTimeout(() => {
      if (!alive.current) return;
      setGone((g) => [...g, id]); setOut((o) => o.filter((x) => x !== id)); setHit((h) => h + 1);
    }, reduced() ? 0 : 520);
    onDone?.(id);
  }, [onDone]);

  const doneAll = () => {
    const ids = latest.current.vis.map((n) => n.id);
    ids.forEach((id, i) => setTimeout(() => alive.current && done(id), i * (reduced() ? 0 : 110)));
    onDoneAll?.(ids);
  };

  useEffect(() => {
    if (!hit || !bell.current) return;
    const b = bell.current;
    b.classList.remove("qlnc-hit"); void b.offsetWidth; b.classList.add("qlnc-hit");
  }, [hit]);

  const answer = async (n: Notice, kind: AnswerKind, value?: string) => {
    if (ans[n.id]?.s === "busy" || ans[n.id]?.s === "ok") return; // no double firing
    setAns((a) => ({ ...a, [n.id]: { s: "busy", kind, text: value } }));
    try { await Promise.all([onAnswer?.(n.id, kind, value), wait(600)]); }
    catch { if (alive.current) setAns((a) => ({ ...a, [n.id]: { s: "fail", kind, text: value } })); return; }
    if (!alive.current) return;
    setAns((a) => ({ ...a, [n.id]: { s: "ok", kind, text: value } }));
    if (kind === "note") setNoting((r) => { const c = { ...r }; delete c[n.id]; return c; });
    if (doneAfterAnswer && kind !== "open") setTimeout(() => alive.current && done(n.id), 800);
  };
  const markRead = (n: Notice) => { if (isUn(n)) { setRead((r) => [...r, n.id]); onRead?.(n.id); } };

  // close on Escape or a click outside
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target as HTMLElement)?.closest?.(".qlnc-note")) { setOpen(false); bell.current?.focus(); }
    };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const tabKeys = (e: React.KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === tab);
    const j = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : -1;
    if (j < 0) return;
    e.preventDefault(); setTab(tabs[j].id);
    tabsRef.current?.querySelector<HTMLElement>(`[data-k="${esc(tabs[j].id)}"]`)?.focus();
  };

  let group: string | undefined;
  const sized = { "--qlnc-w": `${width}px`, ...(maxHeight ? { "--qlnc-h": `${maxHeight}px` } : {}) } as React.CSSProperties;

  return (
    <div ref={root} className={`qlnc-root ${className}`} style={style}>
      <style>{CSS}</style>
      <div ref={wrap} className="qlnc-wrap" style={sized}>
        <button ref={bell} type="button" className="qlnc-bell" aria-haspopup="dialog" aria-expanded={open} aria-label={T.bell(newCount)} onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4.5 12.5V8a4.5 4.5 0 0 1 9 0v4.5l1.3 1.6H3.2z" /><path d="M7.4 15.6a1.7 1.7 0 0 0 3.2 0" /></svg>
          <span className={`qlnc-count${newCount ? "" : " qlnc-zero"}`}>{newCount || ""}</span>
        </button>
        <section className={`qlnc-panel${open ? " qlnc-on" : ""}`} role="dialog" aria-label={T.title} ref={(e) => { e?.toggleAttribute("inert", !open); }}>
          <div className="qlnc-head">
            <h2>{T.title}</h2>
            <button type="button" className="qlnc-all" disabled={!vis.length} onClick={doneAll}>{T.doneAll}</button>
          </div>
          <div ref={tabsRef} className="qlnc-tabs" role="tablist" onKeyDown={tabKeys}>
            {tabs.map((t) => {
              const c = list.filter((n) => inTab(n, t.id)).length;
              return (
                <button key={t.id} data-k={t.id} type="button" role="tab" className="qlnc-tab" aria-selected={tab === t.id} tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)}>
                  {t.label}<small>{c || ""}</small>
                </button>
              );
            })}
            <span className="qlnc-ul" style={{ width: ul.w, transform: `translateX(${ul.x}px)` }} />
          </div>
          <div className="qlnc-list">
            {vis.length ? vis.map((n) => {
              const head = n.group && n.group !== group ? (group = n.group) : null;
              const a = ans[n.id], r = noting[n.id];
              return (
                <React.Fragment key={n.id}>
                  {head ? <div className="qlnc-group">{head}</div> : null}
                  <div className={`qlnc-row${out.includes(n.id) ? " qlnc-out" : ""}`} data-id={n.id}><div>
                    <div className={`qlnc-it${isUn(n) ? " qlnc-un" : ""}`} onClick={(e) => { if (!(e.target as HTMLElement).closest("button,input")) markRead(n); }}>
                      <Badge n={n} />
                      <div className="qlnc-tx">
                        <p className="qlnc-ln"><b>{n.source}</b> {n.action} <span>{n.target}</span></p>
                        {n.preview ? <p className="qlnc-pv">{n.preview}</p> : null}
                        <p className="qlnc-tm">{n.time}</p>
                        {n.answer === "choice" ? (
                          <div className="qlnc-ac">
                            {a && a.s !== "fail" ? (
                              <button type="button" className="qlnc-bt qlnc-ok" disabled>
                                {a.s === "busy" ? <><Spin />{T.acknowledging}</> : <><Tick />{a.kind === "snooze" ? T.snoozed : T.acknowledged}</>}
                              </button>
                            ) : (
                              <>
                                <button type="button" className="qlnc-bt qlnc-pr" onClick={() => answer(n, "acknowledge")}>{T.acknowledge}</button>
                                <button type="button" className="qlnc-bt" onClick={() => answer(n, "snooze")}>{T.snooze}</button>
                              </>
                            )}
                          </div>
                        ) : null}
                        {n.answer === "open" ? (
                          <div className="qlnc-ac">
                            <button type="button" className={`qlnc-bt${a?.s === "ok" ? " qlnc-ok" : ""}`} disabled={a?.s === "busy" || a?.s === "ok"} onClick={() => answer(n, "open")}>
                              {a?.s === "busy" ? <><Spin />{T.opening}</> : a?.s === "ok" ? <><Tick />{T.opened}</> : T.open}
                            </button>
                          </div>
                        ) : null}
                        {n.answer === "note" ? (
                          a?.s === "ok" && a.kind === "note" ? <p className="qlnc-tm">{T.noted(a.text ?? "")}</p>
                          : r != null ? (
                            <form className="qlnc-note" onSubmit={(e) => { e.preventDefault(); if (r.trim() && a?.s !== "busy") answer(n, "note", r.trim()); }}>
                              <input autoFocus value={r} aria-label={T.noteFor(n.source)} placeholder={T.noteFor(n.source)} maxLength={120}
                                onChange={(e) => setNoting((x) => ({ ...x, [n.id]: e.target.value }))}
                                onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setNoting((x) => { const c = { ...x }; delete c[n.id]; return c; }); } }} />
                              <button aria-label={T.send} disabled={!r.trim() || a?.s === "busy"}>{a?.s === "busy" ? <Spin /> : <Up />}</button>
                            </form>
                          ) : <div className="qlnc-ac"><button type="button" className="qlnc-bt" onClick={() => setNoting((x) => ({ ...x, [n.id]: "" }))}>{T.note}</button></div>
                        ) : null}
                        {a?.s === "fail" ? <p className="qlnc-er" role="status">{T.failed}</p> : null}
                      </div>
                      <button type="button" className="qlnc-dn" aria-label={`${T.done}: ${n.source}`} onClick={() => done(n.id)}><Tick /></button>
                    </div>
                  </div></div>
                </React.Fragment>
              );
            }) : (
              <div className="qlnc-empty">
                <svg viewBox="0 0 44 44" aria-hidden="true"><path d="M12 31V21a10 10 0 0 1 20 0v10l3 3H9z" /><path d="M18.5 38a3.6 3.6 0 0 0 7 0" /><path d="M17 24.5l3.4 3.4 6.6-7" /></svg>
                <b>{T.emptyTitle}</b><p>{T.emptyText}</p>
              </div>
            )}
          </div>
        </section>
        {ghosts.map((g) => (
          <div key={g.key} className="qlnc-ghost" aria-hidden="true" style={{ left: g.x, top: g.y, transform: g.to, opacity: g.to ? 0 : 1 }}>
            <Badge n={{ source: g.icon, badge: g.badge }} className="qlnc-av qlnc-sm" />{g.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box" }}>
      <div className="qlnc-demo">
        <style>{DEMO_CSS}</style>
        <div className="qlnc-bar">
          <span className="qlnc-mark">quantlab</span>
          <span className="qlnc-crumb">Today, 3 trade limit</span>
          <NotificationCenter defaultOpen maxHeight={560} />
        </div>
        <div className="qlnc-sk" aria-hidden="true"><i /><i /><i /><i className="qlnc-wide" /><i className="qlnc-wide" /></div>
      </div>
    </div>
  );
}

const DEMO_CSS = `
.qlnc-demo{position:relative;width:min(960px,100%);height:min(640px,calc(100vh - 48px));border-radius:var(--ql-r-4,24px);background:var(--ql-surface-1,#faf9f6);box-shadow:var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28));font-family:var(--ql-font,Inter,system-ui,sans-serif);color:var(--ql-text,#111110)}
.qlnc-bar{display:flex;align-items:center;gap:14px;height:64px;padding:0 20px 0 28px;border-bottom:1px solid var(--ql-hairline,rgba(17,17,16,.1))}
.qlnc-mark{font-size:var(--ql-t-16,1rem);font-weight:600;letter-spacing:-0.02em}
.qlnc-crumb{margin-right:auto;font-size:var(--ql-t-13,.8125rem);color:var(--ql-text-3,#6d6b64)}
.qlnc-sk{padding:28px;display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.qlnc-sk i{display:block;height:100px;border-radius:var(--ql-r-3,16px);background:var(--ql-surface-2,#eeede8)}
.qlnc-sk i.qlnc-wide{grid-column:span 3;height:140px}
@media(max-width:640px){.qlnc-demo{height:auto;min-height:420px}.qlnc-sk{grid-template-columns:1fr 1fr}.qlnc-sk i.qlnc-wide{grid-column:span 2}.qlnc-crumb{display:none}.qlnc-bar{justify-content:space-between}}
`;

const CSS = `
.qlnc-root{font-family:var(--ql-font,Inter,system-ui,sans-serif);font-size:var(--ql-t-14,.875rem);line-height:1.45;color:var(--ql-text,#111110);text-align:left;display:inline-block}
.qlnc-root *,.qlnc-root *::before,.qlnc-root *::after{box-sizing:border-box}
.qlnc-root :where(h2,p,b,small,span,button,input,form,div,section,svg){margin:0;padding:0;border:0;min-width:0}
.qlnc-root :where(button,input){font:inherit;letter-spacing:inherit;color:inherit;background:none;appearance:none}
.qlnc-root :where(button){cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;text-align:left}
.qlnc-root :focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:2px}
.qlnc-wrap{position:relative;display:inline-block;vertical-align:middle}
.qlnc-bell{position:relative;display:grid;place-items:center;width:44px;height:44px;border-radius:var(--ql-r-2,12px);transition:background var(--ql-m-fast,160ms) linear}
.qlnc-bell svg{display:block;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;transform-origin:50% 3px}
.qlnc-bell[aria-expanded=true],.qlnc-bell:hover{background:var(--ql-surface-2,#eeede8)}
.qlnc-count{position:absolute;right:3px;top:3px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--ql-accent,#111110);color:var(--ql-on-accent,#faf9f6);font-size:var(--ql-t-11,.6875rem);font-weight:600;line-height:18px;text-align:center;font-variant-numeric:tabular-nums;transition:transform var(--ql-m-move,320ms) cubic-bezier(.34,1.56,.64,1),opacity var(--ql-m-fast,160ms)}
.qlnc-count.qlnc-zero{transform:scale(0);opacity:0}
.qlnc-hit svg{animation:qlncRing .55s cubic-bezier(.36,.07,.19,.97)}
.qlnc-hit .qlnc-count{animation:qlncPop .4s cubic-bezier(.34,1.56,.64,1)}
@keyframes qlncRing{20%{transform:rotate(14deg)}45%{transform:rotate(-10deg)}70%{transform:rotate(5deg)}}
@keyframes qlncPop{40%{transform:scale(1.25)}}
.qlnc-panel{position:absolute;z-index:20;right:0;top:calc(100% + 8px);width:min(var(--qlnc-w,400px),calc(100vw - 48px));max-height:var(--qlnc-h,520px);display:flex;flex-direction:column;overflow:hidden;background:var(--ql-surface-1,#faf9f6);border-radius:var(--ql-r-4,24px);box-shadow:var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28));transform-origin:calc(100% - 22px) -6px;opacity:0;transform:scale(.96) translateY(-6px);pointer-events:none;visibility:hidden;transition:opacity var(--ql-m-fast,160ms) linear,transform var(--ql-m-move,320ms) cubic-bezier(.32,.72,0,1),visibility 0s var(--ql-m-move,320ms)}
.qlnc-panel.qlnc-on{opacity:1;transform:none;pointer-events:auto;visibility:visible;transition:opacity var(--ql-m-fast,160ms) linear,transform var(--ql-m-move,320ms) cubic-bezier(.32,.72,0,1),visibility 0s}
.qlnc-head{flex:none;display:flex;align-items:center;padding:18px 16px 0 22px}
.qlnc-head h2{font-family:var(--ql-font-display,var(--ql-font,Inter,sans-serif));font-size:var(--ql-t-16,1rem);font-weight:600;letter-spacing:-0.02em}
.qlnc-all{margin-left:auto;min-height:32px;padding:0 10px;border-radius:var(--ql-r-pill,999px);font-size:var(--ql-t-13,.8125rem);color:var(--ql-text-2,#4a4944)}
.qlnc-all:disabled{color:var(--ql-text-3,#6d6b64);opacity:.6;cursor:default}
.qlnc-tabs{position:relative;flex:none;display:flex;gap:4px;padding:10px 16px 0;border-bottom:1px solid var(--ql-hairline,rgba(17,17,16,.1));overflow-x:auto;scrollbar-width:none}
.qlnc-tab{display:flex;align-items:center;gap:6px;flex:none;height:36px;padding:0 10px;font-size:var(--ql-t-13,.8125rem);color:var(--ql-text-3,#6d6b64);white-space:nowrap;transition:color var(--ql-m-fast,160ms) linear}
.qlnc-tab[aria-selected=true],.qlnc-tab:hover{color:var(--ql-text,#111110)}
.qlnc-tab small{font-size:var(--ql-t-12,.75rem);font-variant-numeric:tabular-nums;color:var(--ql-text-3,#6d6b64)}
.qlnc-ul{position:absolute;left:0;bottom:0;height:2px;border-radius:2px;background:var(--ql-text,#111110);transition:transform var(--ql-m-move,320ms) cubic-bezier(.2,.9,.25,1),width var(--ql-m-move,320ms) cubic-bezier(.2,.9,.25,1)}
.qlnc-list{flex:1;min-height:120px;overflow-y:auto;scrollbar-width:none;padding:4px 0 8px}
.qlnc-group{padding:12px 22px 4px;font-size:var(--ql-t-12,.75rem);color:var(--ql-text-3,#6d6b64)}
.qlnc-row{display:grid;grid-template-rows:1fr;transition:grid-template-rows var(--ql-m-move,320ms) cubic-bezier(.32,.72,0,1),opacity var(--ql-m-fast,160ms) linear}
.qlnc-row>div{overflow:hidden;min-height:0}
.qlnc-row.qlnc-out{grid-template-rows:0fr;opacity:0}
.qlnc-it{position:relative;display:flex;gap:12px;padding:11px 16px 11px 22px;transition:background var(--ql-m-fast,160ms) linear}
.qlnc-it:hover{background:var(--ql-surface-2,#eeede8)}
.qlnc-av{display:grid;place-items:center;flex:none;width:34px;height:34px;margin-top:1px;border-radius:50%;background:linear-gradient(135deg,color-mix(in srgb,var(--ql-text,#111110) 22%,var(--ql-surface-1,#faf9f6)),color-mix(in srgb,var(--ql-text,#111110) 10%,var(--ql-surface-1,#faf9f6)));color:var(--ql-text,#111110);font-size:var(--ql-t-11,.6875rem);font-weight:600;letter-spacing:.02em}
.qlnc-av.qlnc-up{background:var(--ql-up-wash,rgba(11,110,77,.1));color:var(--ql-up,#0b6e4d)}
.qlnc-av.qlnc-down{background:var(--ql-down-wash,rgba(179,38,30,.1));color:var(--ql-down,#b3261e)}
.qlnc-av.qlnc-sm{width:22px;height:22px;margin:0;font-size:9px}
.qlnc-tx{flex:1;padding-right:30px}
.qlnc-ln{color:var(--ql-text-2,#4a4944)}
.qlnc-ln b{font-weight:600;color:var(--ql-text,#111110)}
.qlnc-un .qlnc-ln{color:var(--ql-text,#111110)}
.qlnc-un .qlnc-ln span{font-weight:600}
.qlnc-pv{margin-top:3px;font-size:var(--ql-t-13,.8125rem);color:var(--ql-text-2,#4a4944);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.qlnc-tm{margin-top:4px;font-size:var(--ql-t-12,.75rem);color:var(--ql-text-3,#6d6b64);font-variant-numeric:tabular-nums}
.qlnc-er{margin-top:6px;font-size:var(--ql-t-12,.75rem);color:var(--ql-down,#b3261e)}
.qlnc-ac{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.qlnc-bt{display:inline-flex;align-items:center;gap:7px;min-height:32px;padding:0 14px;border-radius:var(--ql-r-pill,999px);background:var(--ql-surface-3,#e5e3dc);font-size:var(--ql-t-13,.8125rem);font-weight:500;transition:transform var(--ql-m-press,150ms) ease,background var(--ql-m-fast,160ms) linear}
.qlnc-bt:not(.qlnc-ok):hover{background:var(--ql-hairline-strong,rgba(17,17,16,.22))}
.qlnc-bt.qlnc-pr{background:var(--ql-accent,#111110);color:var(--ql-on-accent,#faf9f6)}
.qlnc-bt.qlnc-pr:hover{background:var(--ql-accent,#111110);opacity:.88}
.qlnc-bt.qlnc-ok{background:var(--ql-surface-2,#eeede8);color:var(--ql-text-2,#4a4944);cursor:default}
.qlnc-bt:not(.qlnc-ok):active{transform:scale(.96)}
.qlnc-bt svg,.qlnc-dn svg,.qlnc-note svg{display:block;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round}
.qlnc-bt svg{width:14px;height:14px;stroke-width:1.8}
.qlnc-spin path{animation:qlncSpin .8s linear infinite}
@keyframes qlncSpin{0%{opacity:1}100%{opacity:.15}}
.qlnc-dn{position:absolute;right:10px;top:8px;display:grid;place-items:center;width:32px;height:32px;border-radius:var(--ql-r-1,8px);color:var(--ql-text-2,#4a4944);opacity:0;transition:opacity var(--ql-m-fast,160ms) linear,background var(--ql-m-fast,160ms) linear}
.qlnc-dn svg{width:15px;height:15px;stroke-width:1.7}
.qlnc-it:hover .qlnc-dn,.qlnc-dn:focus-visible{opacity:1}
.qlnc-dn:hover{background:var(--ql-surface-3,#e5e3dc)}
.qlnc-note{display:flex;align-items:center;gap:6px;margin-top:9px;padding:3px 3px 3px 14px;border-radius:var(--ql-r-pill,999px);background:var(--ql-surface-3,#e5e3dc)}
.qlnc-note input{flex:1;height:30px;font-size:var(--ql-t-13,.8125rem)}
.qlnc-note input::placeholder{color:var(--ql-text-3,#6d6b64);opacity:1}
.qlnc-note input:focus-visible{outline:none}
.qlnc-note:focus-within{outline:2px solid var(--ql-focus,#111110);outline-offset:2px}
.qlnc-note button{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:50%;background:var(--ql-accent,#111110);color:var(--ql-on-accent,#faf9f6)}
.qlnc-note button:disabled{background:var(--ql-surface-2,#eeede8);color:var(--ql-text-3,#6d6b64);cursor:default}
.qlnc-note svg{width:13px;height:13px;stroke-width:1.9}
.qlnc-empty{display:flex;flex-direction:column;align-items:center;text-align:center;padding:48px 24px 56px;color:var(--ql-text-2,#4a4944);animation:qlncFade var(--ql-m-move,320ms) cubic-bezier(.32,.72,0,1)}
@keyframes qlncFade{from{opacity:0;transform:translateY(6px)}}
.qlnc-empty svg{width:44px;height:44px;margin-bottom:14px;fill:none;stroke:var(--ql-text-3,#6d6b64);stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}
.qlnc-empty b{font-size:var(--ql-t-14,.875rem);font-weight:600;color:var(--ql-text,#111110)}
.qlnc-empty p{margin-top:4px;font-size:var(--ql-t-13,.8125rem)}
.qlnc-ghost{position:absolute;z-index:30;display:flex;align-items:center;gap:7px;height:30px;padding:0 12px 0 4px;border-radius:var(--ql-r-pill,999px);background:var(--ql-surface-3,#e5e3dc);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09));font-size:var(--ql-t-12,.75rem);font-weight:500;white-space:nowrap;pointer-events:none;transition:transform .55s cubic-bezier(.5,0,.25,1),opacity .55s cubic-bezier(.6,0,1,1)}
@media(hover:none){.qlnc-dn{opacity:1}}
@media(pointer:coarse){.qlnc-bt{min-height:44px}.qlnc-tab{height:44px}.qlnc-all{min-height:44px}.qlnc-dn{width:44px;height:44px;right:4px;top:0}.qlnc-note input{height:44px}.qlnc-note button{width:40px;height:40px}}
@media(prefers-reduced-motion:reduce){.qlnc-root *{transition:none!important;animation:none!important}}
`;
