"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * ImageLightbox: a picture card that opens into a full-screen viewer (React 18/19, no deps).
 *  Hover the card: a soft glass pill fades in at its top-right with two round buttons, Share and Bookmark, each with a
 *  small tooltip. Share copies the link ("Link copied"); Bookmark fills in ("Saved").
 *  Click the card: the picture grows out of the card into the middle of the screen while the page behind goes soft
 *  (frosted blur). A top bar holds "Image" (copy link, open original, download) on the left and four options on
 *  the right: Zoom ("100%", 50 to 200%), Download, Share, Close. Scroll to zoom, drag to move a zoomed picture,
 *  double-click for 200% / back. With more than one image: arrows, "2 of 6" and a count badge on the card.
 *  Close with the X, Esc, or a click outside the picture: it shrinks back into the card.
 *  Keys: Esc, left and right arrows, + - and 0 (back to 100%).
 * Pictures are drawn in code from a number (`art`), so no image files are needed. Colors come from --ql-* tokens.
 * `autoplay`: a custom cursor hovers the card, points at Share, saves with Bookmark, opens the picture, zooms to 150%,
 *  closes, and loops, until someone clicks, taps or presses a key. Off by default.
 * The viewer is position: fixed over the whole window.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

// ---------------------------------------------------------------- types
export type LightboxImage = {
  /** Seed for the generated picture (any whole number). */
  art: number;
  alt?: string;
  /** Shown under the open picture. */
  title?: string;
  /** Small label next to the title. Becomes a link when `href` is set. */
  source?: string;
  /** Where Share, the source label and "Open original" point. Without it, Share copies the page address. */
  href?: string;
  /** Aspect ratio of the picture, as width and height (any scale). Default 4 by 5. */
  width?: number;
  height?: number;
};
export type LightboxLabels = {
  share: string; bookmark: string; saved: string; copied: string;
  image: string; copyLink: string; openOriginal: string;
  zoom: string; download: string; shareButton: string; close: string;
  prev: string; next: string; of: string; open: string;
  hint: string;         // small line under the card
};
export type ImageLightboxProps = {
  images?: LightboxImage[];
  /** Which image the card shows. */
  index?: number;
  /** Card width, px. */
  width?: number;
  /** The zoom menu, percent. 100 = fits the screen. */
  zoomSteps?: number[];
  /** The Share / Bookmark pill on hover. */
  showActions?: boolean;
  /** Keep the pill visible without hover. */
  pinned?: boolean;
  /** The count badge on the card when there are several pictures */
  showCount?: boolean;
  /** The small line under the card. */
  showHint?: boolean;
  /** Which images start saved. */
  bookmarked?: boolean[];
  /** Use the device's share sheet where there is one, else copy the link. */
  nativeShare?: boolean;
  labels?: Partial<LightboxLabels>;
  /** The cursor demo. */
  autoplay?: boolean;
  onOpen?: (index: number) => void;
  onClose?: () => void;
  onNavigate?: (index: number) => void;
  onZoom?: (percent: number) => void;
  onShare?: (image: LightboxImage, index: number) => void;
  onBookmark?: (image: LightboxImage, index: number, saved: boolean) => void;
  onDownload?: (image: LightboxImage, index: number) => void;
  onCopyLink?: (image: LightboxImage, index: number) => void;
  className?: string;
  style?: CSSProperties;
};

// ---------------------------------------------------------------- defaults (demo content)
const DEMO: LightboxImage[] = [
  { art: 6, alt: "Soft hills under a pale sun", title: "Quiet hills", source: "Field notes", width: 4, height: 5 },
  { art: 2, alt: "Stacked rings in grey", title: "Slow rings", source: "Field notes", width: 4, height: 5 },
  { art: 3, alt: "A grid of dots that grows", title: "Growing dots", source: "Field notes", width: 4, height: 5 },
  { art: 4, alt: "Tall bars of different heights", title: "Tall bars", source: "Field notes", width: 4, height: 5 },
];
const LABELS: LightboxLabels = {
  share: "Share image", bookmark: "Bookmark", saved: "Saved", copied: "Link copied",
  image: "Image", copyLink: "Copy link", openOriginal: "Open original",
  zoom: "Zoom", download: "Download", shareButton: "Share", close: "Close",
  prev: "Previous image", next: "Next image", of: "of", open: "Open image",
  hint: "Hover or click the image",
};
const STEPS = [50, 75, 100, 150, 200];
const BAR = 60, SIDE = 76, SIDE_S = 12, FOOT = 60;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function rnd(seed: number) {
  let s = (Math.abs(seed) * 9301 + 49297) % 233280;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

/** A generated picture in ink tones: six compositions chosen by seed. */
function Art({ seed }: { seed: number }) {
  const r = rnd(seed * 11 + 5), k = ((seed % 6) + 6) % 6, W = 400, H = 500;
  const els: ReactNode[] = [];
  if (k === 0) {
    els.push(<circle key="s" cx={250} cy={170} r={70} fill="currentColor" opacity={0.85} />);
    for (let l = 0; l < 4; l++) {
      let d = `M0 ${H} L0 ${260 + l * 55}`;
      const f = 0.01 + r() * 0.01, p = r() * 6, a = 34 - l * 5;
      for (let x = 0; x <= W; x += 10) d += ` L${x} ${(260 + l * 55 + Math.sin(x * f * 6 + p) * a).toFixed(1)}`;
      els.push(<path key={l} d={`${d} L${W} ${H} Z`} fill="currentColor" opacity={0.14 + l * 0.2} />);
    }
  } else if (k === 1) {
    for (let i = 0; i < 9; i++) els.push(<circle key={i} cx={200} cy={250} r={30 + i * 26} fill="none" stroke="currentColor" strokeWidth={2 + (i % 3) * 3} opacity={0.2 + i * 0.08} />);
  } else if (k === 2) {
    for (let y = 0; y < 10; y++) for (let x = 0; x < 8; x++) els.push(<circle key={`${x}-${y}`} cx={30 + x * 48} cy={40 + y * 46} r={3 + (x + y) * 1.3 * r()} fill="currentColor" opacity={0.25 + r() * 0.6} />);
  } else if (k === 3) {
    for (let i = 0; i < 13; i++) { const h = 80 + r() * 320; els.push(<rect key={i} x={18 + i * 29} y={H - h} width={20} height={h} rx={10} fill="currentColor" opacity={0.2 + r() * 0.65} />); }
  } else if (k === 4) {
    for (let i = 0; i < 12; i++) els.push(<path key={i} d={`M-10 ${40 + i * 40} Q 120 ${r() * H} 200 ${200 + r() * 100} T 410 ${r() * H}`} fill="none" stroke="currentColor" strokeWidth={2 + r() * 3} opacity={0.2 + r() * 0.6} />);
  } else {
    els.push(<path key="a" d={`M0 ${H} L150 140 L300 ${H} Z`} fill="currentColor" opacity={0.3} />);
    els.push(<path key="b" d={`M120 ${H} L270 200 L420 ${H} Z`} fill="currentColor" opacity={0.55} />);
    els.push(<circle key="c" cx={90} cy={110} r={40} fill="currentColor" opacity={0.8} />);
  }
  return (
    <svg className="phl-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {els}
    </svg>
  );
}

// ---------------------------------------------------------------- icons (functional only)
const I = {
  share: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>,
  mark: (on: boolean) => <svg viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z" /></svg>,
  down: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 10l5 5 5-5" /><path d="M5 21h14" /></svg>,
  close: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>,
  chev: <svg className="phl-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>,
  left: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>,
  right: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  stack: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="7" width="14" height="14" rx="2.5" /><path d="M7 3h11a3 3 0 0 1 3 3v11" /></svg>,
  check: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
};

type Phase = "closed" | "opening" | "open" | "closing";
type Menu = null | "zoom" | "image";

// ---------------------------------------------------------------- component
export default function ImageLightbox({
  images: pics = DEMO,
  index = 0,
  width = 300,
  zoomSteps = STEPS,
  showActions = true,
  pinned = false,
  showCount = true,
  showHint = true,
  bookmarked,
  nativeShare = false,
  labels: labelsIn,
  autoplay = false,
  onOpen, onClose, onNavigate, onZoom, onShare, onBookmark, onDownload, onCopyLink,
  className, style,
}: ImageLightboxProps) {
  const L = { ...LABELS, ...labelsIn };
  const list = pics.length ? pics : DEMO;
  const home = Math.max(0, Math.min(list.length - 1, index));
  const zMin = Math.min(...zoomSteps), zMax = Math.max(...zoomSteps);

  const [phase, setPhase] = useState<Phase>("closed");
  const [cur, setCur] = useState(home);
  const [zoom, setZoom] = useState(100);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [drag, setDrag] = useState(false);
  const [menu, setMenu] = useState<Menu>(null);
  const [saved, setSaved] = useState<boolean[]>(() => list.map((_, i) => !!bookmarked?.[i]));
  const [flash, setFlash] = useState<null | "card" | "bar" | "menu">(null);
  const [vp, setVp] = useState({ W: 0, H: 0 });
  // autoplay
  const [demo, setDemo] = useState(false);
  const [hov, setHov] = useState(false);
  const [tip, setTip] = useState<null | "share" | "mark" | "zoom">(null);
  const [cur$, setCursor] = useState<{ x: number; y: number; down: boolean } | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const cardImg = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const chromeRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const dragAt = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const flashT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = useRef({ phase, zoom, cur });
  live.current = { phase, zoom, cur };

  useEffect(() => { setCur(home); }, [home]);
  useEffect(() => () => { if (flashT.current) clearTimeout(flashT.current); }, []);

  const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const ratioOf = (i: number) => (list[i]?.width && list[i]?.height ? list[i].width! / list[i].height! : 4 / 5);
  const hrefOf = (img: LightboxImage) => img.href || (typeof window !== "undefined" ? window.location.href : "");

  // where the open picture sits (fits between the bar and the footer)
  const fit = (() => {
    const { W, H } = vp;
    if (!W) return { left: 0, top: 0, w: 0, h: 0, side: SIDE };
    const side = W < 640 ? SIDE_S : SIDE;
    const aw = Math.max(40, W - side * 2), ah = Math.max(40, H - BAR - FOOT);
    const r = ratioOf(cur);
    const w = Math.min(aw, ah * r), h = w / r;
    return { left: (W - w) / 2, top: BAR + (ah - h) / 2, w, h, side };
  })();
  const clampPan = useCallback((p: { x: number; y: number }, z: number) => {
    const mx = Math.max(0, (fit.w * z / 100 - fit.w) / 2), my = Math.max(0, (fit.h * z / 100 - fit.h) / 2);
    return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) };
  }, [fit.w, fit.h]);

  const doFlash = (k: "card" | "bar" | "menu") => {
    setFlash(k); if (flashT.current) clearTimeout(flashT.current);
    flashT.current = setTimeout(() => setFlash(null), 1600);
  };

  // ------------------------------------------------ actions
  const setZoomTo = useCallback((z: number) => {
    const v = Math.round(Math.max(zMin, Math.min(zMax, z)));
    setZoom(v); setPan((p) => clampPan(p, v)); onZoom?.(v);
  }, [zMin, zMax, clampPan, onZoom]);

  const open = (i = home) => {
    if (live.current.phase !== "closed") return;
    setVp({ W: window.innerWidth, H: window.innerHeight });
    setCur(i); setZoom(100); setPan({ x: 0, y: 0 }); setMenu(null);
    setPhase("opening"); onOpen?.(i);
  };
  const close = () => {
    if (live.current.phase !== "open") return;
    setMenu(null); setZoom(100); setPan({ x: 0, y: 0 });
    setPhase("closing");
  };
  const go = (d: number) => {
    if (list.length < 2) return;
    const n = (live.current.cur + d + list.length) % list.length;
    setCur(n); setZoom(100); setPan({ x: 0, y: 0 }); setMenu(null); onNavigate?.(n);
  };
  const share = async (i: number, where: "card" | "bar") => {
    const img = list[i];
    onShare?.(img, i);
    try {
      if (nativeShare && typeof navigator !== "undefined" && navigator.share) { await navigator.share({ title: img.title, url: hrefOf(img) }); return; }
      await navigator.clipboard?.writeText(hrefOf(img));
    } catch { /* user cancelled or no clipboard */ }
    doFlash(where);
  };
  const copyLink = async (i: number) => {
    const img = list[i]; onCopyLink?.(img, i);
    try { await navigator.clipboard?.writeText(hrefOf(img)); } catch { /* no clipboard */ }
    doFlash("menu"); setMenu(null);
  };
  const savedRef = useRef(saved); savedRef.current = saved;
  const toggleSave = (i: number) => {
    const n = [...savedRef.current]; n[i] = !n[i];
    setSaved(n); onBookmark?.(list[i], i, n[i]);
  };
  const download = (i: number) => {
    const img = list[i]; onDownload?.(img, i); setMenu(null);
    if (!onDownload && img.href) window.open(img.href, "_blank", "noopener");
  };

  // ------------------------------------------------ open / close animation (the picture flies out of the card and back)
  useLayoutEffect(() => {
    if (phase !== "opening" && phase !== "closing") return;
    const fly = flyRef.current, veil = veilRef.current, chrome = chromeRef.current;
    if (!fly || !veil || !chrome) { setPhase(phase === "opening" ? "open" : "closed"); return; }
    const from = cardImg.current?.getBoundingClientRect();
    const to = fly.getBoundingClientRect();
    const sameCard = live.current.cur === home && from && from.width > 0;
    const t = reduced() ? 1 : phase === "opening" ? 460 : 380;
    const ease = "cubic-bezier(.2,.8,.2,1)";
    const flip = sameCard && from
      ? `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`
      : "translate(0, 12px) scale(.96)";
    const cardRadius = cardImg.current ? getComputedStyle(cardImg.current).borderRadius : "16px";
    const flyK = sameCard ? [{ transform: flip, borderRadius: cardRadius }, { transform: "none", borderRadius: cardRadius }]
      : [{ transform: flip, opacity: 0 }, { transform: "none", opacity: 1 }];
    const dir = phase === "opening" ? "normal" : "reverse";
    const a = fly.animate(flyK as Keyframe[], { duration: t, easing: ease, direction: dir as PlaybackDirection, fill: "both" });
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: t * 0.8, easing: "ease-out", direction: dir as PlaybackDirection, fill: "both" });
    chrome.animate([{ opacity: 0 }, { opacity: 1 }], { duration: t * 0.6, delay: phase === "opening" ? t * 0.35 : 0, easing: "ease-out", direction: dir as PlaybackDirection, fill: "both" });
    const end = phase;
    a.onfinish = () => {
      if (end === "opening") { setPhase("open"); closeBtn.current?.focus({ preventScroll: true }); }
      else { setPhase("closed"); onClose?.(); cardRef.current?.focus({ preventScroll: true }); }
    };
    return () => { a.onfinish = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // keys, window size, page scroll lock while open
  useEffect(() => {
    if (phase === "closed") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { if (menu) setMenu(null); else close(); }
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "+" || e.key === "=") setZoomTo(live.current.zoom * 1.25);
      else if (e.key === "-") setZoomTo(live.current.zoom / 1.25);
      else if (e.key === "0") { setZoomTo(100); setPan({ x: 0, y: 0 }); }
    };
    const onSize = () => setVp({ W: window.innerWidth, H: window.innerHeight });
    const html = document.documentElement, was = html.style.overflow;
    html.style.overflow = "hidden";
    window.addEventListener("keydown", onKey); window.addEventListener("resize", onSize);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("resize", onSize); html.style.overflow = was; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, menu, setZoomTo]);

  // scroll to zoom (needs a non-passive listener)
  useEffect(() => {
    const el = stageRef.current; if (!el || phase !== "open") return;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); setZoomTo(live.current.zoom * Math.exp(-e.deltaY * 0.0015)); };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [phase, setZoomTo]);

  // drag a zoomed picture
  const onDown = (e: React.PointerEvent) => {
    if (zoom <= 100 || e.button !== 0) return;
    e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragAt.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; setDrag(true);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = dragAt.current; if (!d) return;
    setPan(clampPan({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y }, zoom));
  };
  const onUp = () => { dragAt.current = null; setDrag(false); };

  // ------------------------------------------------ autoplay
  const play = autoplay;
  useEffect(() => {
    if (!play) return;
    let stop = false;
    const end = (e: Event) => { if (e.isTrusted) { stop = true; setDemo(false); setCursor(null); setHov(false); setTip(null); } };
    // a library page keeps the mouse over the card while people watch, so only a real click/tap or key stops it
    const arm = setTimeout(() => {
      window.addEventListener("pointerdown", end, { once: true }); window.addEventListener("keydown", end, { once: true });
    }, 600);
    const at = (sel: string) => {
      const el = rootRef.current?.querySelector(sel) || document.querySelector(`.phl-view ${sel}`);
      const r = el?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
    };
    const move = async (sel: string, ms = 700) => { const p = at(sel); if (!p || stop) return; setCursor({ x: p.x, y: p.y, down: false }); await wait(ms); };
    const press = async () => { if (stop) return; setCursor((c) => c && { ...c, down: true }); await wait(140); setCursor((c) => c && { ...c, down: false }); };
    (async () => {
      setDemo(true); await wait(700);
      while (!stop) {
        setSaved(list.map((_, i) => !!bookmarked?.[i]));
        await move(".phl-card", 800); if (stop) break; setHov(true); await wait(600);
        await move('[data-ap="share"]', 650); if (stop) break; setTip("share"); await wait(1100); setTip(null);
        await move('[data-ap="mark"]', 450); if (stop) break; setTip("mark"); await press(); toggleSave(home); await wait(1000); setTip(null);
        await move(".phl-card", 650); if (stop) break; await press(); setHov(false); open(home); await wait(1500);
        await move('[data-ap="zoom"]', 800); if (stop) break; setTip("zoom"); await wait(500); await press(); setTip(null); setMenu("zoom"); await wait(700);
        await move('[data-ap="z150"]', 600); if (stop) break; await press(); setMenu(null); setZoomTo(150); await wait(1600);
        await move('[data-ap="close"]', 900); if (stop) break; await press(); close(); await wait(1200);
        setCursor((c) => c && { ...c, x: c.x + 140, y: c.y + 220 }); await wait(1600);
      }
    })();
    return () => {
      stop = true; clearTimeout(arm);
      ["pointerdown", "keydown"].forEach((t) => window.removeEventListener(t, end));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play]);

  // ------------------------------------------------ render
  const img = list[home];
  const view = list[cur];
  const isOpen = phase !== "closed";
  const many = list.length > 1;
  const vars = { "--phl-w": `${width}px`, ...style } as CSSProperties;
  const tipBtn = (k: "share" | "mark", label: string, children: ReactNode, onClick: () => void, pressed?: boolean) => (
    <button type="button" data-ap={k} className={`phl-ib${tip === k ? " tip-on" : ""}`} data-tip={label} aria-label={label} aria-pressed={pressed}
      onClick={(e) => { e.stopPropagation(); onClick(); }} onKeyDown={(e) => e.stopPropagation()}>{children}</button>
  );

  return (
    <div ref={rootRef} className={`phl${className ? ` ${className}` : ""}`} style={vars}>
      <style>{CSS}</style>
      <div className="phl-col">
      <div ref={cardRef} className={`phl-card${hov || pinned ? " hov" : ""}`} role="button" tabIndex={0} aria-label={`${L.open}${img.title ? `: ${img.title}` : ""}`}
        onClick={() => open(home)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(home); } }}>
        <div ref={cardImg} className="phl-cimg" role="img" aria-label={img.alt || img.title || ""}
          style={{ aspectRatio: `${img.width ?? 4} / ${img.height ?? 5}`, visibility: isOpen && cur === home ? "hidden" : undefined }}>
          <Art seed={img.art} />
        </div>
        {showActions && (
          <div className="phl-acts">
            {tipBtn("share", flash === "card" ? L.copied : L.share, I.share, () => share(home, "card"))}
            {tipBtn("mark", saved[home] ? L.saved : L.bookmark, I.mark(!!saved[home]), () => toggleSave(home), !!saved[home])}
          </div>
        )}
        {showCount && many && <span className="phl-count">{I.stack}{list.length}</span>}
      </div>
      {showHint && L.hint && <p className="phl-hint">{L.hint}</p>}
      </div>

      {isOpen && (
        <div className="phl-view" role="dialog" aria-modal="true" aria-label={view.title || L.image} style={vars}
          onClick={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains("phl-stage")) { if (menu) setMenu(null); else close(); } }}>
          <div ref={veilRef} className="phl-veil" />
          <div ref={stageRef} className="phl-stage">
            <div ref={flyRef} className="phl-fly" style={{ left: fit.left, top: fit.top, width: fit.w, height: fit.h }}>
              <div className={`phl-pan${drag ? " drag" : ""}${zoom > 100 ? " can" : ""}`}
                style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})` }}
                onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
                onDoubleClick={() => { if (zoom > 100) { setZoomTo(100); setPan({ x: 0, y: 0 }); } else setZoomTo(200); }}>
                <div className="phl-vimg" role="img" aria-label={view.alt || view.title || ""}><Art seed={view.art} /></div>
              </div>
            </div>
          </div>

          <div ref={chromeRef} className="phl-chrome">
            <div className="phl-bar">
              <div className="phl-grp">
                <div className="phl-mw">
                  <button type="button" className={`phl-btn${menu === "image" ? " on" : ""}`} aria-haspopup="menu" aria-expanded={menu === "image"}
                    onClick={() => setMenu(menu === "image" ? null : "image")}>{flash === "menu" ? L.copied : L.image}{I.chev}</button>
                  {menu === "image" && (
                    <div className="phl-menu phl-menu-l" role="menu">
                      <button type="button" role="menuitem" onClick={() => copyLink(cur)}>{L.copyLink}</button>
                      {view.href && <a role="menuitem" href={view.href} target="_blank" rel="noopener noreferrer" onClick={() => setMenu(null)}>{L.openOriginal}</a>}
                      <button type="button" role="menuitem" onClick={() => download(cur)}>{L.download}</button>
                    </div>
                  )}
                </div>
              </div>
              <div className="phl-grp">
                <div className="phl-mw">
                  <button type="button" data-ap="zoom" className={`phl-btn phl-zb${menu === "zoom" ? " on" : ""}${tip === "zoom" ? " tip-on" : ""}`} data-tip={L.zoom}
                    aria-label={`${L.zoom} ${zoom}%`} aria-haspopup="menu" aria-expanded={menu === "zoom"}
                    onClick={() => setMenu(menu === "zoom" ? null : "zoom")}>{zoom}%{I.chev}</button>
                  {menu === "zoom" && (
                    <div className="phl-menu phl-menu-r" role="menu">
                      {zoomSteps.map((z) => (
                        <button type="button" role="menuitemradio" aria-checked={zoom === z} key={z} data-ap={`z${z}`} className={zoom === z ? "sel" : ""}
                          onClick={() => { setZoomTo(z); if (z <= 100) setPan({ x: 0, y: 0 }); setMenu(null); }}>{z}%{zoom === z && I.check}</button>
                      ))}
                    </div>
                  )}
                </div>
                <button type="button" className="phl-btn phl-ic" data-tip={L.download} aria-label={L.download} onClick={() => download(cur)}>{I.down}</button>
                <button type="button" className="phl-btn phl-sh" data-tip={flash === "bar" ? L.copied : undefined} aria-label={L.shareButton} onClick={() => share(cur, "bar")}>
                  {I.share}<span>{flash === "bar" ? L.copied : L.shareButton}</span></button>
                <button type="button" ref={closeBtn} data-ap="close" className="phl-btn phl-ic" data-tip={L.close} aria-label={L.close} onClick={close}>{I.close}</button>
              </div>
            </div>

            {many && (<>
              <button type="button" className="phl-arrow phl-prev" aria-label={L.prev} onClick={() => go(-1)}>{I.left}</button>
              <button type="button" className="phl-arrow phl-next" aria-label={L.next} onClick={() => go(1)}>{I.right}</button>
            </>)}

            <div className="phl-foot">
              {many && <span>{cur + 1} {L.of} {list.length}</span>}
              {many && (view.title || view.source) && <span className="phl-dot">·</span>}
              {view.title && <b>{view.title}</b>}
              {view.title && view.source && <span className="phl-dot">·</span>}
              {view.source && (view.href ? <a href={view.href} target="_blank" rel="noopener noreferrer">{view.source}</a> : <span>{view.source}</span>)}
            </div>
          </div>
        </div>
      )}

      {demo && cur$ && (
        <span className={`phl-cursor${cur$.down ? " down" : ""}`} style={{ transform: `translate(${cur$.x}px, ${cur$.y}px)` }} aria-hidden="true">
          <svg width="20" height="22" viewBox="0 0 22 24"><path d="M2.5 1.8 19 12.6l-7.4 1.3-3.6 6.9z" fill="var(--ql-text, #111110)" stroke="var(--ql-surface-1, #faf9f6)" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        </span>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- styles

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 32, boxSizing: "border-box" }}>
      <ImageLightbox width={480} pinned />
    </div>
  );
}

const CSS = `:where(.phl, .phl-view) *, :where(.phl, .phl-view) *::before, :where(.phl, .phl-view) *::after { box-sizing: border-box; }
:where(.phl, .phl-view) button { font: inherit; letter-spacing: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.phl, .phl-view { font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; }
.phl { position: relative; box-sizing: border-box; width: 100%; display: flex; justify-content: center; color: var(--ql-text, #111110);
  --phl-glass: color-mix(in srgb, var(--ql-surface-1, #faf9f6) 74%, transparent); --phl-r-unusedim: var(--ql-hairline-strong, rgba(17,17,16,.22)); --phl-focus: var(--ql-focus, #2a4bd7); --phl-tip: var(--ql-accent, #111110); --phl-tip-t: var(--ql-on-accent, #faf9f6); --phl-badge: color-mix(in srgb, var(--ql-accent, #111110) 70%, transparent); }

/* the card */
.phl-col { display: flex; flex-direction: column; align-items: center; width: min(var(--phl-w), 100%); }
.phl .phl-hint { margin: 16px 0 0; font-size: var(--ql-t-12, .75rem); font-weight: 400; line-height: 1.3; letter-spacing: -.003em; color: var(--ql-text-3, #6d6b64); text-align: center; }
.phl-card { position: relative; width: 100%; border-radius: var(--ql-r-3, 16px); cursor: zoom-in; outline: none; -webkit-tap-highlight-color: transparent; }
.phl-card:focus-visible { outline: 2px solid var(--phl-focus); outline-offset: 4px; }
.phl .phl-cimg { display: block; width: 100%; height: auto; max-width: none; border-radius: var(--ql-r-3, 16px); background: var(--ql-surface-3, #e5e3dc); color: var(--ql-text, #111110); overflow: hidden; user-select: none; -webkit-user-drag: none; box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); }
.phl-art { display: block; width: 100%; height: 100%; }

/* the soft hover pill */
.phl-acts { position: absolute; top: 10px; right: 10px; display: flex; gap: 2px; padding: 3px; border-radius: var(--ql-r-pill, 999px);
  opacity: 0; transform: translateY(-3px); pointer-events: none; transition: opacity calc(var(--ql-m-move, 400ms) * 0.55) ease, transform calc(var(--ql-m-move, 400ms) * 0.55) ease;
  backdrop-filter: blur(18px) saturate(.35); -webkit-backdrop-filter: blur(18px) saturate(.35); }
.phl-acts { background: var(--phl-glass); box-shadow: inset 0 0 0 1px var(--phl-rim); }
.phl-card:hover .phl-acts, .phl-card.hov .phl-acts, .phl-card:focus-within .phl-acts { opacity: 1; transform: none; pointer-events: auto; }
@media (hover: none) { .phl-acts { opacity: 1; transform: none; pointer-events: auto; } }
.phl .phl-ib { position: relative; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
  background: transparent; transition: background calc(var(--ql-m-move, 400ms) * 0.5); appearance: none; -webkit-tap-highlight-color: transparent; }
.phl .phl-ib { color: var(--ql-text, #111110); }
.phl .phl-ib:hover, .phl .phl-ib.tip-on { background: var(--ql-hairline, rgba(17,17,16,.1)); }
.phl .phl-ib:focus-visible { outline: 2px solid var(--phl-focus); outline-offset: 1px; }
.phl .phl-ib svg { width: 18px; height: 18px; }

/* tooltips (card pill: above; viewer bar: below) */
.phl [data-tip]::after, .phl-view [data-tip]::after { content: attr(data-tip); position: absolute; left: 50%; white-space: nowrap; pointer-events: none;
  font-weight: 500; font-size: var(--ql-t-12, .75rem); line-height: 1; letter-spacing: -.003em; padding: 7px 10px; border-radius: var(--ql-r-1, 8px);
  background: var(--phl-tip); color: var(--phl-tip-t); opacity: 0; transition: opacity calc(var(--ql-m-move, 400ms) * 0.375) ease, transform calc(var(--ql-m-move, 400ms) * 0.375) ease; z-index: 5; }
.phl .phl-ib::after { bottom: calc(100% + 7px); transform: translate(-50%, 3px); }
.phl-view .phl-btn[data-tip]::after { top: calc(100% + 7px); transform: translate(-50%, -3px); }
.phl [data-tip]:hover::after, .phl [data-tip].tip-on::after, .phl-view [data-tip]:hover::after, .phl-view [data-tip].tip-on::after { opacity: 1; transform: translate(-50%, 0); transition-delay: calc(var(--ql-m-move, 400ms) * 0.625); }
.phl [data-tip].tip-on::after, .phl-view [data-tip].tip-on::after { transition-delay: 0s; }
.phl-view .phl-btn.on[data-tip]::after { opacity: 0 !important; }

/* the count badge */
.phl-count { position: absolute; left: 10px; bottom: 10px; display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px 0 8px; border-radius: var(--ql-r-pill, 999px);
  font-size: var(--ql-t-12, .75rem); font-weight: 500; color: var(--ql-on-accent, #faf9f6); background: var(--phl-badge); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); font-variant-numeric: tabular-nums; }
.phl-count svg { width: 13px; height: 13px; }

/* the open view */
.phl-view { position: fixed; inset: 0; z-index: 2147483000; color: var(--phl-ink); -webkit-font-smoothing: antialiased; }
.phl-view { --phl-ink: var(--ql-text, #111110); --phl-mute: var(--ql-text-3, #6d6b64); --phl-veil: color-mix(in srgb, var(--ql-bg, #f3f2ee) 78%, transparent); --phl-hover: var(--ql-hairline, rgba(17,17,16,.1)); --phl-menu: var(--ql-surface-1, #faf9f6); --phl-line: var(--ql-hairline, rgba(17,17,16,.1)); --phl-sel: var(--ql-surface-2, #eeede8);
  --phl-bbg: color-mix(in srgb, var(--ql-surface-1, #faf9f6) 74%, transparent); --phl-brim: var(--ql-hairline-strong, rgba(17,17,16,.22)); --phl-bink: var(--ql-text, #111110); --phl-bhover: var(--ql-surface-1, #faf9f6); --phl-focus: var(--ql-focus, #2a4bd7); --phl-tip: var(--ql-accent, #111110); --phl-tip-t: var(--ql-on-accent, #faf9f6); }
.phl-veil { position: absolute; inset: 0; background: var(--phl-veil); backdrop-filter: blur(22px) saturate(1.1); -webkit-backdrop-filter: blur(22px) saturate(1.1); }
.phl-stage { position: absolute; inset: 0; overflow: hidden; }
.phl-fly { position: absolute; transform-origin: 0 0; border-radius: var(--ql-r-3, 16px); overflow: hidden; will-change: transform; }
.phl-pan { width: 100%; height: 100%; transform-origin: 50% 50%; transition: transform calc(var(--ql-m-move, 400ms) * 0.7) cubic-bezier(.2,.8,.2,1); touch-action: none; }
.phl-pan.can { cursor: grab; } .phl-pan.drag { cursor: grabbing; transition: none; }
.phl-view .phl-vimg { display: block; width: 100%; height: 100%; background: var(--ql-surface-3, #e5e3dc); color: var(--ql-text, #111110); user-select: none; }
.phl-fly:has(.phl-pan.can) { overflow: visible; }

.phl-chrome { position: absolute; inset: 0; pointer-events: none; }
.phl-chrome > * { pointer-events: auto; }
.phl-bar { position: absolute; top: 0; left: 0; right: 0; height: ${BAR}px; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; z-index: 3; }
/* every bar button is its own soft glass pill, like the card's (follows theme) */
.phl-grp { display: flex; align-items: center; gap: 6px; }
.phl-mw { position: relative; }
.phl-view .phl-btn { position: relative; height: 44px; padding: 0 16px; border: 0; border-radius: var(--ql-r-pill, 999px); display: inline-flex; align-items: center; gap: 6px; cursor: pointer;
  font-family: inherit; font-size: var(--ql-t-13, .8125rem); font-weight: 500; line-height: 1; letter-spacing: -.005em; color: var(--phl-bink); background: var(--phl-bbg); box-shadow: inset 0 0 0 1px var(--phl-brim); appearance: none;
  backdrop-filter: blur(18px) saturate(.35); -webkit-backdrop-filter: blur(18px) saturate(.35);
  transition: background calc(var(--ql-m-move, 400ms) * 0.375); font-variant-numeric: tabular-nums; -webkit-tap-highlight-color: transparent; }
.phl-view .phl-btn:hover, .phl-view .phl-btn.on, .phl-view .phl-btn.tip-on { background: var(--phl-bhover); }
.phl-view .phl-btn:focus-visible, .phl-view .phl-arrow:focus-visible, .phl-menu > :focus-visible { outline: 2px solid var(--phl-focus); outline-offset: 1px; }
.phl-view.phl-view button { }
.phl-view .phl-btn svg { width: 15px; height: 15px; }
.phl-view .phl-btn .phl-chev { width: 11px; height: 11px; opacity: .7; }
.phl-view .phl-ic { width: 44px; padding: 0; justify-content: center; }
.phl-view .phl-zb { min-width: 66px; justify-content: center; }

.phl-menu { position: absolute; top: calc(100% + 6px); min-width: 140px; padding: 5px; border-radius: var(--ql-r-2, 12px); background: var(--phl-menu); border: 1px solid var(--phl-line); box-shadow: var(--ql-lift, 0 24px 50px -16px rgba(17,17,16,.28));
  display: flex; flex-direction: column; z-index: 6; animation: phl-in calc(var(--ql-m-move, 400ms) * 0.4) ease-out; }
.phl-menu-l { left: 0; } .phl-menu-r { right: 0; min-width: 120px; }
.phl-menu > * { display: flex; align-items: center; justify-content: space-between; gap: 12px; height: 44px; padding: 0 12px; border: 0; border-radius: var(--ql-r-1, 8px); cursor: pointer;
  font-family: inherit; font-size: var(--ql-t-13, .8125rem); font-weight: 400; color: var(--phl-ink); background: transparent; text-decoration: none; text-align: left; appearance: none; font-variant-numeric: tabular-nums; }
.phl-menu > :hover, .phl-menu > .sel { background: var(--phl-sel); }
.phl-menu svg { width: 14px; height: 14px; color: var(--phl-mute); }
@keyframes phl-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }

.phl-view .phl-arrow { position: absolute; top: 50%; width: 44px; height: 44px; margin-top: -22px; padding: 0; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
  border: 0; background: var(--phl-bbg); box-shadow: inset 0 0 0 1px var(--phl-brim); color: var(--phl-bink); appearance: none; z-index: 2; transition: background calc(var(--ql-m-move, 400ms) * 0.375);
  backdrop-filter: blur(18px) saturate(.35); -webkit-backdrop-filter: blur(18px) saturate(.35); }
.phl-view .phl-arrow:hover { background: var(--phl-bhover); }
.phl-view .phl-arrow svg { width: 16px; height: 16px; }
.phl-prev { left: 18px; } .phl-next { right: 18px; }

.phl-foot { position: absolute; left: 16px; right: 16px; bottom: 0; height: ${FOOT}px; display: flex; align-items: center; justify-content: center; gap: 8px;
  font-size: var(--ql-t-12, .75rem); color: var(--phl-mute); white-space: nowrap; overflow: hidden; font-variant-numeric: tabular-nums; }
.phl-foot b { font-weight: 500; color: var(--phl-ink); overflow: hidden; text-overflow: ellipsis; }
.phl-foot a { color: var(--phl-mute); text-decoration: none; display: inline-flex; align-items: center; min-height: 44px; } .phl-foot a:hover { color: var(--phl-ink); }
.phl-dot { opacity: .6; }

.phl-cursor { position: fixed; left: -3px; top: -2px; z-index: 2147483600; pointer-events: none; transition: transform calc(var(--ql-m-move, 400ms) * 1.5) cubic-bezier(.45,0,.2,1); }
.phl-cursor svg { display: block; transition: transform calc(var(--ql-m-move, 400ms) * 0.3); transform-origin: 3px 2px; }
.phl-cursor.down svg { transform: scale(.86); }

@media (max-width: 639px) {
  .phl-bar { padding: 0 8px; }
  .phl-view .phl-sh span { display: none; }
  .phl-view .phl-sh { width: 44px; padding: 0; justify-content: center; }
  .phl-grp { gap: 4px; }
  .phl-prev { left: 8px; } .phl-next { right: 8px; }
  .phl-view .phl-arrow { top: auto; bottom: 11px; margin-top: 0; }
}
@media (prefers-reduced-motion: reduce) { .phl-acts, .phl-pan, .phl-cursor, .phl-menu, .phl-view .phl-btn, .phl-view .phl-arrow { transition: none; animation: none; } }
`;
