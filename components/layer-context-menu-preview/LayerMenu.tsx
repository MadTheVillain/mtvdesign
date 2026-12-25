// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * LayerMenu: a right-click menu for a chart layer or journal block on a canvas, with a live preview card
 * that shows what each action does before you pick it. Every action really changes the layer.
 * Styles live in the CSS string below, scoped by the `qlm-` prefix. No dependencies.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from "react";

export type LayerState = {
  rot: number; flip: 1 | -1; alignLeft: boolean; op: number; round: number; w: number; blur: number;
  hidden: boolean; locked: boolean; mask: boolean; outline: boolean; copies: number;
};
export type LayerAction = {
  id: string;            // built-in ids act on the layer; any other id only calls onAction
  label: string;
  description: string;   // the line on the preview card
  icon?: ReactNode;
  shortcut?: string;
  preview?: ReactNode;   // SVG content on a 136 x 62 grid for the preview card (built-in ids have one)
};
export type LayerTab = { label: string; items: LayerAction[] };
export type LayerMenuLabels = { hintStrong: string; hint: string; undo: string; reset: string; locked: string; exported: string; applied: string; removed: string; resized: string };
export type LayerMenuProps = {
  layerLabel?: string;   // text on the demo chart layer
  layerResult?: string;  // result tag on the demo chart layer
  tabs?: LayerTab[];
  defaultTab?: number;
  defaultOpen?: boolean;
  labels?: Partial<LayerMenuLabels>;
  previewSpeed?: number; // seconds per preview loop
  autoplay?: boolean;    // the highlight walks the list until someone uses it
  onAction?: (id: string, state: LayerState) => void;
  onChange?: (state: LayerState) => void;
  onExport?: (state: LayerState) => void;
  onTabChange?: (index: number) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onUndo?: (state: LayerState) => void;
  className?: string;
  style?: CSSProperties;
};

const BASE_W = 230, RATIO = 156 / 230, TICK = 6, ROW = 44, ADJ_H = 128, START_ROUND = 14;
const ICONS: Record<string, string> = {
  resize: '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>',
  rotate: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  flip: '<path d="M12 3v18"/><path d="M8 7 3 17h5z"/><path d="m16 7 5 10h-5z" fill="currentColor" stroke="none"/>',
  dup: '<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16H8"/>',
  align: '<path d="M3 3v18"/><rect x="7" y="6" width="13" height="4" rx="1.5"/><rect x="7" y="14" width="8" height="4" rx="1.5"/>',
  opacity: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/>',
  round: '<path d="M4 20V11a7 7 0 0 1 7-7h9"/>',
  hide: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  mask: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="5" fill="currentColor" stroke="none"/>',
  blur: '<circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="7" stroke-dasharray="2 3"/><circle cx="12" cy="12" r="10.5" stroke-dasharray="1.5 4" opacity=".6"/>',
  outline: '<rect x="4" y="4" width="16" height="16" rx="3"/><rect x="8" y="8" width="8" height="8" rx="1.5" fill="currentColor" stroke="none"/>',
  export: '<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
};
// preview scenes (static strings): .s = ink outline with a tint, .d = dashed guide, .k = solid ink
const BOX = '<rect class="s" x="48" y="15" width="40" height="32" rx="3"/>';
const SCENES: Record<string, string> = {
  resize: '<rect class="d" x="48" y="17" width="30" height="24" rx="3"/><rect class="s k-rs" x="48" y="17" width="30" height="24" rx="3"/><rect class="k k-rsh" x="75" y="38" width="6" height="6" rx="1"/>',
  rotate: `<g class="a k-rot">${BOX}<circle class="s" cx="68" cy="10" r="2.5"/></g>`,
  flip: '<path class="d" d="M68 6v50"/><g class="a k-flip"><path class="s" d="M50 46 L66 16 L66 46Z" stroke-linejoin="round"/></g>',
  dup: `<g transform="translate(-6,-4)">${BOX}</g><g class="a k-dup"><g transform="translate(-6,-4)">${BOX}</g></g>`,
  align: '<path class="k-line" d="M34 6v50"/><rect class="s k-al" style="--o:30px" x="36" y="12" width="56" height="10" rx="3"/><rect class="s k-al" style="--o:12px;animation-delay:.08s" x="36" y="26" width="36" height="10" rx="3"/><rect class="s k-al" style="--o:44px;animation-delay:.16s" x="36" y="40" width="46" height="10" rx="3"/>',
  opacity: '<rect class="s k-op" x="48" y="15" width="40" height="32" rx="3"/>',
  round: '<rect class="s k-rnd" x="48" y="13" width="40" height="36" rx="1"/>',
  hide: `<g class="k-hide">${BOX}</g>`,
  lock: `${BOX}<g transform="translate(60,20)"><rect class="k" x="2" y="10" width="14" height="11" rx="2.5"/><path class="k-shk" d="M5 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="var(--ql-text,#111110)" stroke-width="2"/></g>`,
  blur: '<g class="k-blur"><rect class="s" x="48" y="15" width="40" height="32" rx="3"/><path class="s" d="M54 40l8-8 6 5 10-12 4 4"/></g>',
  outline: '<rect class="k-ol" x="50" y="17" width="36" height="28" rx="3" fill="var(--ql-text,#111110)" fill-opacity=".14"/>',
  mask: '<rect class="d" x="44" y="11" width="48" height="40" rx="3"/><circle class="s k-mask" cx="68" cy="31" r="4"/>',
  export: '<rect class="s" x="48" y="21" width="40" height="28" rx="3"/><g class="k-exp"><path class="s" d="M68 34V10M62 15l6-6 6 6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>',
};
export const DEFAULT_TABS: LayerTab[] = [
  { label: "Basics", items: [
    { id: "resize", label: "Resize", shortcut: "K", description: "Scale it from 25% to 160%, or drag a corner." },
    { id: "rotate", label: "Rotate", shortcut: "⇧R", description: "Tilt the layer: drag the ruler, tap a preset or use the handle above it." },
    { id: "flip", label: "Flip", shortcut: "⇧H", description: "Mirror the layer left to right." },
    { id: "dup", label: "Duplicate", shortcut: "⌘D", description: "Place an exact copy right next to it." },
    { id: "align", label: "Align left", shortcut: "⌥A", description: "Snap the layer to the left edge of the board." },
    { id: "opacity", label: "Opacity", shortcut: "5", description: "Fade it anywhere from 0 to 100%." },
    { id: "round", label: "Round corners", description: "Set the corner radius, 0 to 40px." },
    { id: "hide", label: "Hide", shortcut: "⇧⌘H", description: "Keep the layer, just take it off the board." },
    { id: "lock", label: "Lock", shortcut: "⇧⌘L", description: "Freeze it so nothing moves it by accident." },
  ] },
  { label: "Pro", items: [
    { id: "blur", label: "Blur", description: "Soften figures before you share, 0 to 20px." },
    { id: "outline", label: "Outline", description: "Draw a clean stroke around the edge." },
    { id: "mask", label: "Mask", shortcut: "⌘M", description: "Show the layer only inside a circle." },
    { id: "export", label: "Export", shortcut: "⇧⌘E", description: "Save the layer as a PNG at 2x." },
  ] },
];
const START: LayerState = { rot: 0, flip: 1, alignLeft: false, op: 1, round: START_ROUND, w: BASE_W, blur: 0, hidden: false, locked: false, mask: false, outline: false, copies: 0 };
type Adj = { min: number; max: number; unit: string; def: number; presets: number[]; get: (s: LayerState) => number; put: (s: LayerState, v: number) => LayerState };
const ADJ: Record<string, Adj> = {
  rotate: { min: -180, max: 180, unit: "°", def: 0, presets: [-90, -45, 0, 45, 90], get: (s) => s.rot, put: (s, v) => ({ ...s, rot: v }) },
  resize: { min: 25, max: 160, unit: "%", def: 100, presets: [50, 75, 100, 125, 150], get: (s) => Math.round((s.w / BASE_W) * 100), put: (s, v) => ({ ...s, w: Math.round((BASE_W * v) / 100) }) },
  opacity: { min: 0, max: 100, unit: "%", def: 100, presets: [0, 25, 50, 75, 100], get: (s) => Math.round(s.op * 100), put: (s, v) => ({ ...s, op: v / 100 }) },
  round: { min: 0, max: 40, unit: "px", def: START_ROUND, presets: [0, 6, 14, 24, 40], get: (s) => s.round, put: (s, v) => ({ ...s, round: v }) },
  blur: { min: 0, max: 20, unit: "px", def: 0, presets: [0, 2, 4, 8, 16], get: (s) => s.blur, put: (s, v) => ({ ...s, blur: v }) },
};
const TOGGLE: Record<string, (s: LayerState) => LayerState> = {
  flip: (s) => ({ ...s, flip: s.flip === 1 ? -1 : 1 }), dup: (s) => ({ ...s, copies: s.copies ? 0 : 1 }), align: (s) => ({ ...s, alignLeft: !s.alignLeft }),
  hide: (s) => ({ ...s, hidden: !s.hidden }), lock: (s) => ({ ...s, locked: !s.locked }), mask: (s) => ({ ...s, mask: !s.mask }), outline: (s) => ({ ...s, outline: !s.outline }),
};
const isOn = (id: string, s: LayerState): boolean => !!({
  resize: s.w !== BASE_W, rotate: s.rot !== 0, flip: s.flip < 0, dup: s.copies > 0, align: s.alignLeft, opacity: s.op !== 1,
  round: s.round !== START_ROUND, hide: s.hidden, lock: s.locked, mask: s.mask, blur: s.blur > 0, outline: s.outline,
} as Record<string, boolean>)[id];
const LABELS: LayerMenuLabels = { hintStrong: "Right-click", hint: "the chart layer", undo: "Undo", reset: "Reset", locked: "Layer is locked", exported: "Saved layer.png", applied: "applied", removed: "removed", resized: "Resized to" };
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;

// demo chart art: invented candles, drawn once
const CANDLES = Array.from({ length: 20 }, (_, i) => {
  const m = 112 - i * 2.8 + Math.sin(i / 2.2) * 9, o = m + Math.sin(i * 2.3) * 6, c = m + Math.cos(i * 1.7) * 7;
  return { x: 22 + i * 9.4, top: Math.min(o, c), h: Math.max(3, Math.abs(o - c)), hi: Math.min(o, c) - 4 - (i % 4), lo: Math.max(o, c) + 4 + (i % 3), up: c < o };
});
function ChartArt({ label, result }: { label: string; result: string }) {
  return (
    <svg viewBox="0 0 230 156" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{ display: "block", fontFamily: "var(--ql-font, system-ui, sans-serif)" }}>
      <rect width="230" height="156" fill="var(--ql-surface-1, #faf9f6)" />
      {[40, 70, 100, 130].map((y) => <path key={y} d={`M0 ${y}H230`} stroke="var(--ql-hairline, rgba(0,0,0,.1))" />)}
      {CANDLES.map((c, i) => (
        <g key={i} fill={c.up ? "var(--ql-up, #0b6e4d)" : "var(--ql-down, #b3261e)"} stroke={c.up ? "var(--ql-up, #0b6e4d)" : "var(--ql-down, #b3261e)"}>
          <path d={`M${c.x + 3} ${c.hi}V${c.lo}`} /><rect x={c.x} y={c.top} width="6" height={c.h} rx="1" stroke="none" />
        </g>
      ))}
      <path d="M14 112C60 100 110 88 216 52" fill="none" stroke="var(--ql-text-3, #6d6b64)" strokeDasharray="4 3" />
      <text x="14" y="22" fontSize="11" fontWeight="600" fill="var(--ql-text, #111110)">{label}</text>
      <rect x="170" y="10" width="46" height="18" rx="9" fill="var(--ql-up-wash, #e3f1ea)" />
      <text x="193" y="23" fontSize="10.5" fontWeight="600" textAnchor="middle" fill="var(--ql-up, #0b6e4d)">{result}</text>
    </svg>
  );
}

export default function LayerMenu({
  layerLabel = "ES 5m, setup A", layerResult = "+2.1R", tabs = DEFAULT_TABS, defaultTab = 0, defaultOpen = true, labels, previewSpeed = 2.2, autoplay = true,
  onAction, onChange, onExport, onTabChange, onOpen, onClose, onUndo, className, style,
}: LayerMenuProps) {
  const L = { ...LABELS, ...labels };
  const uid = "qlm" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const stageRef = useRef<HTMLDivElement>(null), menuRef = useRef<HTMLDivElement>(null), listRef = useRef<HTMLDivElement>(null);
  const hlRef = useRef<HTMLSpanElement>(null), peekRef = useRef<HTMLDivElement>(null), thumbRef = useRef<HTMLSpanElement>(null), layerRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(860);
  const narrow = W < 640;
  const [st, setSt] = useState<LayerState>(START);
  const stRef = useRef(st); stRef.current = st;
  const hist = useRef<LayerState[]>([]);
  const [tab, setTab] = useState(Math.min(defaultTab, tabs.length - 1));
  const [cur, setCur] = useState(0);
  const [open, setOpen] = useState(defaultOpen);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [adj, setAdj] = useState<{ i: number; id: string; open: boolean } | null>(null);
  const adjRef = useRef(adj); adjRef.current = adj;
  const adjSnap = useRef<LayerState | null>(null);
  const [toast, setToast] = useState({ msg: "", show: false });
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState(true);
  const [tapeDrag, setTapeDrag] = useState(false);
  const timers = useRef<number[]>([]);
  const toastT = useRef(0);
  const idle = useRef(0);
  const dragged = useRef(false);
  const items = tabs[tab]?.items || [];
  const later = (fn: () => void, ms: number) => { const t = window.setTimeout(fn, ms); timers.current.push(t); return t; };
  useEffect(() => () => { timers.current.forEach(clearTimeout); clearTimeout(toastT.current); }, []);

  useLayoutEffect(() => {
    const el = stageRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const say = useCallback((msg: string) => {
    setToast({ msg, show: true }); clearTimeout(toastT.current);
    toastT.current = window.setTimeout(() => setToast((t) => ({ ...t, show: false })), 3200);
  }, []);
  const commit = (next: LayerState, from: LayerState) => {
    if (JSON.stringify(next) === JSON.stringify(from)) return;
    hist.current.push(from); setSt(next); onChange?.(next);
  };
  // closing the ruler: a moved value is one Undo step; revert puts it back
  const closeAdj = (revert = false) => {
    const snap = adjSnap.current, a = adjRef.current; adjSnap.current = null;
    if (!snap || !a) return;
    const A = ADJ[a.id], now = stRef.current;
    if (revert) setSt(snap);
    else if (JSON.stringify(now) !== JSON.stringify(snap)) { hist.current.push(snap); onChange?.(now); say(`${items[a.i]?.label || a.id}: ${A.get(now)}${A.unit}`); }
    setAdj({ ...a, open: false });
    later(() => setAdj((b) => (b && !b.open && b.i === a.i ? null : b)), 280);
  };
  const setValue = (id: string, v: number) => {
    const A = ADJ[id]; v = Math.max(A.min, Math.min(A.max, Math.round(v)));
    setSt((s) => A.put(s, v));
  };
  const openMenu = (x?: number, y?: number, focus = true) => {
    if (x != null && y != null && stageRef.current) {
      const r = stageRef.current.getBoundingClientRect();
      setPos({ x: Math.max(8, Math.min(x - r.left + 4, r.width - 292)), y: Math.max(0, Math.min(y - r.top - 20, r.height - 440)) });
    }
    setToast((t) => ({ ...t, show: false }));
    if (!open) { setOpen(true); onOpen?.(); }
    if (focus) later(() => listRef.current?.focus({ preventScroll: true }), 30);
  };
  const closeMenu = (refocus = false) => { closeAdj(); if (open) { setOpen(false); onClose?.(); } if (refocus) layerRef.current?.focus({ preventScroll: true }); };
  const pickTab = (t: number) => { if (t === tab) return; closeAdj(); setAdj(null); setTab(t); setCur(0); onTabChange?.(t); if (listRef.current) listRef.current.scrollTop = 0; };
  const focusRow = (i: number) => { const n = (i + items.length) % items.length; if (adj && adj.i !== n) closeAdj(); setCur(n); };

  const apply = (i: number) => {
    const it = items[i]; if (!it) return;
    const s = stRef.current; setCur(i);
    if (s.locked && it.id !== "lock") { say(L.locked); return; }
    if (ADJ[it.id]) {
      if (adj && adj.i === i && adj.open) { closeAdj(); return; }
      closeAdj(); adjSnap.current = s; setAdj({ i, id: it.id, open: false });
      later(() => setAdj((a) => (a && a.i === i ? { ...a, open: true } : a)), 30);
      onAction?.(it.id, s); return;
    }
    if (it.id === "export") { onExport?.(s); onAction?.(it.id, s); closeMenu(true); say(L.exported); return; }
    const next = TOGGLE[it.id] ? TOGGLE[it.id](s) : s;
    commit(next, s); onAction?.(it.id, next); closeMenu(true);
    if (TOGGLE[it.id]) say(`${it.label} ${isOn(it.id, next) ? L.applied : L.removed}`);
  };
  const undo = () => {
    const prev = hist.current.pop(); if (!prev) return;
    adjSnap.current = null; setAdj(null); setSt(prev); onUndo?.(prev); onChange?.(prev); setToast((t) => ({ ...t, show: false }));
  };
  const touch = () => { idle.current = Date.now(); };

  // layout: highlight, scroll, preview card, scroll indicator (measured after each render)
  const listH = Math.min(items.length * ROW + (adj ? ADJ_H : 0), 8.2 * ROW);
  useLayoutEffect(() => {
    const list = listRef.current, hl = hlRef.current; if (!list || !hl) return;
    const row = list.querySelector<HTMLElement>(`[data-i="${cur}"]`); if (!row) return;
    hl.style.transform = `translateY(${row.offsetTop}px)`;
    const below = adj && adj.i === cur ? ADJ_H : 0;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + ROW + below > list.scrollTop + listH) list.scrollTop = row.offsetTop + ROW + below - listH;
    const sync = () => {
      const th = thumbRef.current; if (!th) return;
      const sh = list.scrollHeight; th.style.display = sh > listH + 1 ? "block" : "none";
      const t = Math.max(24, (listH * listH) / sh); th.style.height = t + "px"; th.style.top = (list.scrollTop / (sh - listH || 1)) * (listH - t) + "px";
      const peek = peekRef.current, menu = menuRef.current, stage = stageRef.current;
      if (peek && menu && stage) {
        const m = menu.getBoundingClientRect(), s = stage.getBoundingClientRect(), r = row.getBoundingClientRect(), ph = peek.offsetHeight;
        let y = r.top + r.height / 2 - 30 - s.top; y = Math.max(m.top - s.top, Math.min(y, m.bottom - s.top - ph));
        peek.style.left = (m.left - s.left - 156 >= 0 ? m.left - s.left - 156 : m.right - s.left + 10) + "px"; peek.style.transform = `translateY(${y}px)`;
      }
    };
    sync(); const t = window.setTimeout(sync, 300); list.onscroll = sync;
    return () => clearTimeout(t);
  });

  // click outside closes the menu; a click away from the layer drops its handles
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = e.target as Element;
      if (menuRef.current?.contains(t) || layerRef.current?.contains(t) || t.closest?.(".qlm-toast")) return;
      setSelected(false); if (open) closeMenu();
    };
    document.addEventListener("pointerdown", down); return () => document.removeEventListener("pointerdown", down);
  });

  // autoplay: the highlight walks the list and across the tabs, until someone uses it
  useEffect(() => {
    if (!autoplay || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => {
      if (Date.now() - idle.current < 6000 || adjSnap.current || dragging) return;
      if (!open) { setOpen(true); return; }
      setCur((c) => {
        if (c + 1 < items.length) return c + 1;
        const nt = (tab + 1) % tabs.length; setTab(nt); if (listRef.current) listRef.current.scrollTop = 0; return 0;
      });
    }, 1500);
    return () => clearInterval(t);
  }, [autoplay, open, items.length, tab, tabs.length, dragging]);

  const onListKey = (e: RKeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    touch();
    const live = adj && adj.open;
    if (e.key === "ArrowDown") { e.preventDefault(); focusRow(cur + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); focusRow(cur - 1); }
    else if (live && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); setValue(adj.id, ADJ[adj.id].get(stRef.current) + (e.key === "ArrowRight" ? 1 : -1) * (e.shiftKey ? 10 : 1)); }
    else if (live && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); closeAdj(e.key === "Escape"); }
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") pickTab(Math.max(0, Math.min(tabs.length - 1, tab + (e.key === "ArrowRight" ? 1 : -1))));
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); apply(cur); }
    else if (e.key === "Escape") closeMenu(true);
  };

  // canvas handles
  const startResize = (e: RPointerEvent, n: number) => {
    e.preventDefault(); e.stopPropagation(); touch(); dragged.current = true;
    const s0 = stRef.current; if (s0.locked) { say(L.locked); return; }
    closeMenu(); const x0 = e.clientX, w0 = s0.w, dir = n === 1 || n === 3 ? 1 : -1;
    setDragging(true);
    const mv = (ev: PointerEvent) => setSt((s) => ({ ...s, w: Math.round(Math.max(BASE_W * 0.25, Math.min(BASE_W * 1.6, w0 + (ev.clientX - x0) * dir))) }));
    const up = () => {
      window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); setDragging(false);
      const now = stRef.current; if (now.w !== w0) { hist.current.push(s0); onChange?.(now); say(`${L.resized} ${Math.round((now.w / BASE_W) * 100)}%`); }
      window.setTimeout(() => { dragged.current = false; }, 0);
    };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  const startRotate = (e: RPointerEvent) => {
    e.preventDefault(); e.stopPropagation(); touch(); dragged.current = true;
    const s0 = stRef.current; if (s0.locked) { say(L.locked); return; }
    closeAdj();
    const r = layerRef.current!.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    setDragging(true);
    const mv = (ev: PointerEvent) => {
      let a = Math.round((Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + 90);
      if (ev.shiftKey) a = Math.round(a / 15) * 15;
      a = ((a + 540) % 360) - 180; setSt((s) => ({ ...s, rot: a }));
    };
    const up = () => {
      window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); setDragging(false);
      const now = stRef.current; if (now.rot !== s0.rot) { hist.current.push(s0); onChange?.(now); say(`Rotate: ${now.rot}°`); }
      window.setTimeout(() => { dragged.current = false; }, 0);
    };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  const startTape = (e: RPointerEvent<HTMLDivElement>, id: string) => {
    e.preventDefault(); touch(); const el = e.currentTarget; el.setPointerCapture(e.pointerId); setTapeDrag(true);
    const x0 = e.clientX, v0 = ADJ[id].get(stRef.current);
    el.onpointermove = (ev) => setValue(id, v0 - Math.round((ev.clientX - x0) / TICK));
    el.onpointerup = () => { el.onpointermove = null; setTapeDrag(false); };
  };

  // geometry
  const baseX = narrow ? 16 : 40, top = narrow ? 104 : 150;
  const lx = st.alignLeft ? 8 : baseX, lw = st.w, lh = Math.round(st.w * RATIO);
  const stageH = narrow ? 780 : 560;
  const menuW = narrow ? Math.min(284, W - 32) : 284;
  const menuX = pos ? Math.min(pos.x, Math.max(8, W - menuW - 8)) : narrow ? 16 : Math.max(330, Math.min(470, W - 300)), menuY = pos ? pos.y : narrow ? 330 : 100;
  const clip = st.mask ? "circle(42% at 50% 50%)" : `inset(0 round ${st.round}px)`;
  const layerStyle = (k: number): CSSProperties => ({
    left: lx + k * 22, top: top + k * 16, width: lw, height: lh, opacity: st.hidden ? 0.12 : st.op,
    transform: `rotate(${st.rot}deg) scaleX(${st.flip})`, outline: st.outline ? "3px solid var(--ql-text, #111110)" : undefined, outlineOffset: 3,
  });
  const inner = <div className="qlm-art" style={{ clipPath: clip, borderRadius: st.round, filter: st.blur ? `blur(${st.blur}px)` : undefined }}><ChartArt label={layerLabel} result={layerResult} /></div>;
  const it = items[cur];
  const scene = it ? SCENES[it.id] ?? "" : "";
  const vars = { "--qlm-speed": previewSpeed + "s", height: stageH } as CSSProperties;

  return (
    <div className={`qlm${className ? " " + className : ""}`} style={{ ...vars, ...style }} onPointerDown={touch} onWheel={touch}>
      <style>{CSS}</style>
      <div className="qlm-stage" ref={stageRef} style={{ height: stageH }}>
        <div className="qlm-hint" style={{ left: baseX }}><b>{L.hintStrong}</b> {L.hint}</div>
        {Array.from({ length: st.copies }, (_, k) => k + 1).map((k) => <div key={k} className="qlm-layer copy" style={layerStyle(k)} aria-hidden="true">{inner}</div>)}
        <div ref={layerRef} role="button" tabIndex={0} aria-haspopup="menu" aria-expanded={open} aria-label={`${layerLabel}, chart layer. Press Enter for actions.`}
          className={`qlm-layer qlm-main${selected || open ? " on" : ""}${dragging ? " drag" : ""}${st.mask ? " clipped" : ""}`} style={layerStyle(0)}
          onPointerDown={() => setSelected(true)}
          onFocus={() => setSelected(true)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " " || (e.key === "F10" && e.shiftKey) || e.key === "ContextMenu") { e.preventDefault(); touch(); open ? closeMenu() : openMenu(); } else if (e.key === "Escape") closeMenu(); }}
          onContextMenu={(e) => { e.preventDefault(); touch(); openMenu(e.clientX, e.clientY); }}
          onClick={(e) => { if (dragged.current) return; touch(); open ? closeMenu() : openMenu(e.clientX, e.clientY); }}>
          {inner}
          <div className="qlm-sel">
            <b className="qlm-rh" onPointerDown={startRotate} />
            {[0, 1, 2, 3].map((n) => <i key={n} className={`h${n}`} onPointerDown={(e) => startResize(e, n)} />)}
          </div>
          {st.locked && <span className="qlm-lock"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg></span>}
        </div>

        {!narrow && it && (
          <div ref={peekRef} className={`qlm-peek${open ? "" : " shut"}`} aria-hidden="true">
            <h6><Icon d='<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>' />{it.label}</h6>
            <div className="qlm-pv"><svg key={tab + "-" + cur} viewBox="0 0 136 62" className="qlm-fade" data-u={uid}>
              {it.preview ?? <g dangerouslySetInnerHTML={{ __html: scene }} />}
            </svg></div>
            <p>{it.description}</p>
          </div>
        )}

        <div ref={menuRef} className={`qlm-menu${open ? "" : " shut"}`} style={{ left: menuX, top: menuY, width: menuW }}>
          <div className="qlm-tabs" role="tablist">
            <span className="qlm-pill" style={{ width: `calc(${100 / tabs.length}% - ${6 / tabs.length}px)`, transform: `translateX(${tab * 100}%)` }} />
            {tabs.map((t, i) => <button key={t.label} type="button" role="tab" aria-selected={i === tab} tabIndex={open ? 0 : -1} className={i === tab ? "on" : ""} onClick={() => pickTab(i)}>{t.label}</button>)}
          </div>
          <div className="qlm-listwrap" style={{ height: listH }}>
            <div className="qlm-list" ref={listRef} role="menu" tabIndex={open ? 0 : -1} aria-label="Layer actions" aria-activedescendant={`${uid}-${cur}`} onKeyDown={onListKey}>
              <span className="qlm-hl" ref={hlRef} />
              {items.map((x, i) => {
                const A = ADJ[x.id], on = isOn(x.id, st);
                return [
                  <div key={x.id} id={`${uid}-${i}`} data-i={i} role="menuitem" aria-disabled={st.locked && x.id !== "lock" ? true : undefined} className={`qlm-item${i === cur ? " on" : ""}${on ? (A ? " valued" : " applied") : ""}`}
                    onMouseEnter={() => { touch(); focusRow(i); }} onClick={() => { touch(); apply(i); }}>
                    {x.icon ?? <Icon d={ICONS[x.id] || '<circle cx="12" cy="12" r="8"/>'} />}
                    <span>{x.label}</span>
                    <kbd>{x.shortcut || ""}</kbd>
                    {A && <span className="v">{A.get(st)}{A.unit}</span>}
                    <span className="tick"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
                  </div>,
                  adj && adj.i === i && A ? (
                    <div key={x.id + "-adj"} className={`qlm-adj${adj.open ? " open" : ""}`}>
                      <div className="qlm-adj-top"><span className="val">{A.get(st)}{A.unit}</span><button type="button" onClick={() => setValue(x.id, A.def)}>{L.reset}</button></div>
                      <div className="qlm-ruler" onPointerDown={(e) => startTape(e, x.id)} onWheel={(e) => setValue(x.id, A.get(stRef.current) + Math.sign(e.deltaY || e.deltaX))}>
                        <div className={`tape${tapeDrag ? " drag" : ""}`} style={{ width: (A.max - A.min) * TICK + 2, transform: `translateX(${-(A.get(st) - A.min) * TICK}px)` }} /><i />
                      </div>
                      <div className="qlm-pre">{A.presets.map((p) => <button key={p} type="button" className={A.get(st) === p ? "on" : ""} onClick={(e) => { e.currentTarget.blur(); setValue(x.id, p); }}>{p}{A.unit}</button>)}</div>
                    </div>
                  ) : null,
                ];
              })}
            </div>
            <span className="qlm-thumb" ref={thumbRef} />
          </div>
        </div>

        <div className={`qlm-toast${toast.show ? "" : " shut"}`} style={{ left: baseX }} role="status">
          <span>{toast.msg}</span><button type="button" tabIndex={toast.show ? 0 : -1} onClick={undo}>{L.undo}</button>
        </div>
      </div>
    </div>
  );
}

const E = "cubic-bezier(.3,.7,.2,1)";
const CSS = `
.qlm, .qlm * { box-sizing: border-box; }
.qlm { position: relative; width: 100%; max-width: 940px; margin: 0 auto; border-radius: var(--ql-r-4, 28px); overflow: hidden; display: flex; justify-content: center; color: var(--ql-text, #111110); font-family: var(--ql-font, system-ui, sans-serif); text-align: left; line-height: 1.2;
  background: radial-gradient(color-mix(in srgb, var(--ql-text, #111110) 14%, transparent) 1px, transparent 1.4px) 0 0 / 22px 22px, var(--ql-surface-1, #faf9f6);
  box-shadow: 0 0 0 1px var(--ql-hairline, rgba(0,0,0,.1)), var(--ql-lift, 0 1px 2px rgba(0,0,0,.06), 0 12px 32px rgba(0,0,0,.08)); }
.qlm button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; letter-spacing: inherit; }
.qlm :focus-visible { outline: 2px solid var(--ql-focus, #111110); outline-offset: 2px; }
.qlm-stage { position: relative; width: 100%; max-width: 860px; }
.qlm-layer { position: absolute; cursor: context-menu; transition: transform .45s ${E}, left .45s ${E}, top .45s ${E}, width .45s ${E}, height .45s ${E}, opacity .3s; }
.qlm-layer.drag { transition: none; }
.qlm-layer.copy { pointer-events: none; }
.qlm-art { width: 100%; height: 100%; overflow: hidden; box-shadow: 0 0 0 1px var(--ql-hairline, rgba(0,0,0,.1)); transition: border-radius .3s, clip-path .45s, filter .3s; }
.qlm-layer { filter: drop-shadow(0 10px 18px color-mix(in srgb, var(--ql-text, #111110) 14%, transparent)); }
.qlm-sel { position: absolute; inset: -6px; border: 1.5px solid var(--ql-text, #111110); border-radius: 6px; pointer-events: none; opacity: 0; transition: opacity .2s; }
.qlm-main.on .qlm-sel { opacity: 1; }
.qlm-main.clipped .qlm-sel { opacity: 0; }
.qlm-main:not(.on) .qlm-sel *, .qlm-main.clipped .qlm-sel * { pointer-events: none; }
.qlm-sel i { position: absolute; width: 10px; height: 10px; background: var(--ql-surface-1, #faf9f6); border: 1.5px solid var(--ql-text, #111110); border-radius: 3px; pointer-events: auto; touch-action: none; }
.qlm-sel i::after, .qlm-rh::before { content: ""; position: absolute; inset: -17px; }
.qlm-sel .h0 { left: -6px; top: -6px; cursor: nwse-resize; } .qlm-sel .h1 { right: -6px; top: -6px; cursor: nesw-resize; }
.qlm-sel .h2 { left: -6px; bottom: -6px; cursor: nesw-resize; } .qlm-sel .h3 { right: -6px; bottom: -6px; cursor: nwse-resize; }
.qlm-rh { position: absolute; left: 50%; top: -36px; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; background: var(--ql-surface-1, #faf9f6); border: 1.5px solid var(--ql-text, #111110); pointer-events: auto; cursor: grab; touch-action: none; }
.qlm-rh::after { content: ""; position: absolute; left: 50%; top: 10px; width: 1.5px; height: 20px; margin-left: -.75px; background: var(--ql-text, #111110); }
.qlm-lock { position: absolute; right: 8px; top: 8px; width: 26px; height: 26px; border-radius: 8px; background: var(--ql-text, #111110); color: var(--ql-bg, #f3f2ee); display: flex; align-items: center; justify-content: center; }
.qlm-hint { position: absolute; top: 32px; font-size: var(--ql-t-14, .875rem); color: var(--ql-text-3, #6d6b64); font-weight: 500; }
.qlm-hint b { color: var(--ql-text, #111110); font-weight: 600; }

.qlm-menu { position: absolute; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-3, 22px); padding: 6px; transform-origin: top left; z-index: 5;
  box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(0,0,0,.16)), var(--ql-lift, 0 1px 2px rgba(0,0,0,.06), 0 12px 32px rgba(0,0,0,.12));
  transition: opacity var(--ql-m-fast, 160ms), transform var(--ql-m-move, 320ms) ${E}, left var(--ql-m-move, 320ms) ${E}, top var(--ql-m-move, 320ms) ${E}; }
.qlm-menu.shut { opacity: 0; transform: scale(.96); pointer-events: none; }
.qlm-tabs { position: relative; display: flex; background: var(--ql-surface-2, #eeede8); border-radius: var(--ql-r-pill, 999px); padding: 3px; }
.qlm-pill { position: absolute; top: 3px; bottom: 3px; left: 3px; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-pill, 999px); box-shadow: 0 0 0 1px var(--ql-hairline, rgba(0,0,0,.1)), 0 1px 3px rgba(0,0,0,.1); transition: transform var(--ql-m-move, 320ms) ${E}; }
.qlm-tabs button { position: relative; flex: 1; height: 44px; border-radius: var(--ql-r-pill, 999px); color: var(--ql-text-3, #6d6b64); font-size: var(--ql-t-14, .875rem); font-weight: 500; transition: color var(--ql-m-fast, 160ms); }
.qlm-tabs button.on { color: var(--ql-text, #111110); }
.qlm-listwrap { position: relative; margin-top: 6px; overflow: hidden; transition: height var(--ql-m-move, 320ms) ${E}; }
.qlm-list { position: relative; height: 100%; overflow-y: auto; scrollbar-width: none; padding-right: 12px; border-radius: 12px; }
.qlm-list::-webkit-scrollbar { display: none; }
.qlm-hl { position: absolute; left: 0; right: 12px; top: 0; height: ${ROW}px; background: var(--ql-surface-2, #eeede8); border-radius: 12px; transition: transform .22s ${E}; pointer-events: none; }
.qlm-item { position: relative; display: flex; align-items: center; gap: 12px; height: ${ROW}px; padding: 0 12px; border-radius: 12px; cursor: pointer; font-size: var(--ql-t-14, .875rem); font-weight: 500; color: var(--ql-text-2, #4a4944); user-select: none; transition: color .15s; }
.qlm-item > svg { width: 18px; height: 18px; flex: none; color: var(--ql-text-3, #6d6b64); }
.qlm-item.on { color: var(--ql-text, #111110); } .qlm-item.on > svg { color: var(--ql-text, #111110); }
.qlm-item[aria-disabled] { opacity: .45; }
.qlm-item kbd { margin-left: auto; font: 500 var(--ql-t-12, .75rem) var(--ql-font, system-ui, sans-serif); color: var(--ql-text-3, #6d6b64); }
.qlm-item .v { display: none; margin-left: auto; font-size: var(--ql-t-12, .75rem); font-weight: 600; font-variant-numeric: tabular-nums; }
.qlm-item .tick { margin-left: auto; width: 18px; height: 18px; border-radius: 50%; background: var(--ql-text, #111110); color: var(--ql-bg, #f3f2ee); display: none; align-items: center; justify-content: center; animation: qlm-pop .28s cubic-bezier(.3,1.6,.5,1); }
.qlm-item .tick svg { width: 11px; height: 11px; }
.qlm-item.applied .tick { display: flex; } .qlm-item.applied kbd, .qlm-item.valued kbd { display: none; }
.qlm-item.valued .v { display: block; }
@keyframes qlm-pop { from { transform: scale(.3); opacity: 0; } }
.qlm-thumb { position: absolute; right: 1px; top: 0; width: 4px; border-radius: 2px; background: var(--ql-hairline-strong, rgba(0,0,0,.2)); display: none; }

.qlm-adj { height: 0; overflow: hidden; transition: height var(--ql-m-move, 320ms) ${E}; padding: 0 12px; }
.qlm-adj.open { height: ${ADJ_H}px; }
.qlm-adj-top { display: flex; align-items: center; justify-content: space-between; height: 44px; }
.qlm-adj .val { font-size: var(--ql-t-20, 1.25rem); font-weight: 600; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.qlm-adj-top button { height: 44px; padding: 0 4px; color: var(--ql-text-3, #6d6b64); font-size: var(--ql-t-12, .75rem); font-weight: 500; }
.qlm-adj-top button:hover { color: var(--ql-text, #111110); }
.qlm-ruler { position: relative; height: 32px; overflow: hidden; cursor: ew-resize; touch-action: none; -webkit-mask-image: linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent); mask-image: linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent); }
.qlm-ruler .tape { position: absolute; top: 0; bottom: 0; left: 50%; transition: transform .25s ${E};
  background: repeating-linear-gradient(90deg, var(--ql-text-3, #6d6b64) 0 1px, transparent 1px ${TICK}px) left bottom / 100% 9px no-repeat, repeating-linear-gradient(90deg, var(--ql-text-2, #4a4944) 0 1.5px, transparent 1.5px ${TICK * 10}px) left bottom / 100% 18px no-repeat; }
.qlm-ruler .tape.drag { transition: none; }
.qlm-ruler i { position: absolute; left: 50%; bottom: 0; width: 2px; height: 26px; margin-left: -1px; background: var(--ql-text, #111110); border-radius: 1px; }
.qlm-pre { display: flex; }
.qlm-pre button { flex: 1; height: 44px; border-radius: 10px; color: var(--ql-text-3, #6d6b64); font-size: var(--ql-t-12, .75rem); font-weight: 500; font-variant-numeric: tabular-nums; }
.qlm-pre button:hover { color: var(--ql-text, #111110); }
.qlm-pre button.on { color: var(--ql-text, #111110); font-weight: 700; }

.qlm-peek { position: absolute; top: 0; width: 146px; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-2, 16px); padding: 10px 10px 12px; z-index: 4; box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(0,0,0,.16)), var(--ql-lift, 0 8px 24px rgba(0,0,0,.1)); transition: transform .26s ${E}, opacity var(--ql-m-fast, 160ms); }
.qlm-peek.shut { opacity: 0; }
.qlm-peek h6 { display: flex; align-items: center; gap: 5px; margin: 0; font-size: var(--ql-t-11, .6875rem); font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); height: 16px; }
.qlm-peek h6 svg { width: 11px; height: 11px; }
.qlm-pv { margin: 8px -10px 0; height: 66px; position: relative; overflow: hidden; background: radial-gradient(color-mix(in srgb, var(--ql-text, #111110) 22%, transparent) .8px, transparent 1.2px) 0 0 / 10px 10px, var(--ql-surface-2, #eeede8); }
.qlm-pv svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.qlm-peek p { margin: 8px 0 0; font-size: var(--ql-t-12, .75rem); line-height: 1.4; color: var(--ql-text-2, #4a4944); min-height: 50px; }
.qlm-fade { animation: qlm-fade .22s ease; }
@keyframes qlm-fade { from { opacity: 0; transform: translateY(3px); } }

.qlm-toast { position: absolute; bottom: 24px; display: flex; align-items: center; gap: 8px; background: var(--ql-text, #111110); color: var(--ql-bg, #f3f2ee); border-radius: var(--ql-r-pill, 999px); padding: 4px 4px 4px 18px; font-size: var(--ql-t-13, .8125rem); font-weight: 500; transition: opacity var(--ql-m-fast, 160ms), transform var(--ql-m-move, 320ms); z-index: 6; box-shadow: var(--ql-lift, 0 8px 24px rgba(0,0,0,.18)); }
.qlm-toast.shut { opacity: 0; transform: translateY(8px); pointer-events: none; }
.qlm-toast button { min-height: 44px; min-width: 44px; padding: 0 16px; border-radius: var(--ql-r-pill, 999px); background: color-mix(in srgb, var(--ql-bg, #f3f2ee) 18%, transparent); font-size: var(--ql-t-12, .75rem); font-weight: 600; }
.qlm-toast :focus-visible { outline-color: var(--ql-bg, #f3f2ee); }

.qlm-pv .a { transform-box: fill-box; transform-origin: center; }
.qlm-pv .s { fill: color-mix(in srgb, var(--ql-text, #111110) 12%, transparent); stroke: var(--ql-text, #111110); stroke-width: 1.5; }
.qlm-pv .d { fill: none; stroke: var(--ql-text-3, #6d6b64); stroke-dasharray: 3 2; }
.qlm-pv .k { fill: var(--ql-text, #111110); stroke: none; }
.qlm-pv .k-line { stroke: var(--ql-text, #111110); stroke-width: 1.5; }
.qlm-pv svg * { animation-duration: var(--qlm-speed); animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
@keyframes qlm-rs { 0%,15% { width: 30px; height: 24px; } 50%,70% { width: 44px; height: 34px; } 100% { width: 30px; height: 24px; } } .qlm-pv .k-rs { animation-name: qlm-rs; }
@keyframes qlm-rsh { 0%,15% { transform: translate(0,0); } 50%,70% { transform: translate(14px,10px); } 100% { transform: translate(0,0); } } .qlm-pv .k-rsh { animation-name: qlm-rsh; }
@keyframes qlm-rot { 0%,15% { transform: rotate(0); } 50%,70% { transform: rotate(28deg); } 100% { transform: rotate(0); } } .qlm-pv .k-rot { animation-name: qlm-rot; }
@keyframes qlm-flip { 0%,15% { transform: scaleX(1); } 50%,70% { transform: scaleX(-1); } 100% { transform: scaleX(1); } } .qlm-pv .k-flip { animation-name: qlm-flip; }
@keyframes qlm-dup { 0%,15% { transform: translate(0,0); opacity: 0; } 50%,75% { transform: translate(14px,8px); opacity: 1; } 100% { transform: translate(0,0); opacity: 0; } } .qlm-pv .k-dup { animation-name: qlm-dup; }
@keyframes qlm-al { 0%,15% { transform: translateX(var(--o)); } 50%,75% { transform: translateX(0); } 100% { transform: translateX(var(--o)); } } .qlm-pv .k-al { animation-name: qlm-al; }
@keyframes qlm-op { 0%,15% { opacity: 1; } 50%,70% { opacity: .2; } 100% { opacity: 1; } } .qlm-pv .k-op { animation-name: qlm-op; }
@keyframes qlm-rnd { 0%,15% { rx: 1px; } 50%,70% { rx: 16px; } 100% { rx: 1px; } } .qlm-pv .k-rnd { animation-name: qlm-rnd; }
@keyframes qlm-shk { 0%,20% { transform: translateY(-6px); } 45%,75% { transform: translateY(0); } 100% { transform: translateY(-6px); } } .qlm-pv .k-shk { animation-name: qlm-shk; }
@keyframes qlm-hide { 0%,20% { opacity: 1; } 45%,75% { opacity: .12; } 100% { opacity: 1; } } .qlm-pv .k-hide { animation-name: qlm-hide; }
@keyframes qlm-mask { 0%,15% { r: 4px; } 50%,70% { r: 24px; } 100% { r: 4px; } } .qlm-pv .k-mask { animation-name: qlm-mask; }
@keyframes qlm-blur { 0%,15% { filter: blur(0); } 50%,70% { filter: blur(3px); } 100% { filter: blur(0); } } .qlm-pv .k-blur { animation-name: qlm-blur; }
@keyframes qlm-ol { 0%,15% { stroke-width: 0; } 50%,70% { stroke-width: 5px; } 100% { stroke-width: 0; } } .qlm-pv .k-ol { animation-name: qlm-ol; stroke: var(--ql-text, #111110); }
@keyframes qlm-exp { 0%,10% { transform: translate(0,0); opacity: 0; } 25% { opacity: 1; } 60%,75% { transform: translate(0,-6px); opacity: 1; } 100% { transform: translate(0,-10px); opacity: 0; } } .qlm-pv .k-exp { animation-name: qlm-exp; }
@media (prefers-reduced-motion: reduce) {
  .qlm *, .qlm *::before, .qlm *::after { transition: none !important; animation: none !important; }
}
`;

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "32px 24px", boxSizing: "border-box" }}>
      <LayerMenu />
    </div>
  );
}
