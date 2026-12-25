"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * AsciiFooter - a site footer whose giant wordmark is drawn from ASCII characters (React 18/19, no deps).
 * Hover the wordmark and nearby characters scramble one by one and darken; the sun / moon toggle flips the footer
 * theme while a ring spreads from the toggle through the wordmark. Drawn on a 2D canvas from a glyph atlas, and only
 * while something moves. Colors come from the --ql-* tokens, so it follows the page theme until the toggle is used.
 * Demo: autoplay glides an invisible pointer over the wordmark and flips the theme every 7 s, and stops on the first
 * hover, tap or click. Pass autoplay={false} in your app.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";

export type AsciiFooterLink = { label: string; href?: string; onClick?: () => void };
export type AsciiFooterColumn = { title: string; links: AsciiFooterLink[] };
export type AsciiFooterTheme = "light" | "dark";

export type AsciiFooterProps = {
  brand?: string;                         // the wordmark and the name top-left
  tagline?: string;
  columns?: AsciiFooterColumn[];
  socials?: AsciiFooterLink[];
  copyright?: string;
  backToTopLabel?: string;                // "" hides it
  showThemeToggle?: boolean;
  defaultTheme?: AsciiFooterTheme;        // omit to follow the parent theme
  theme?: AsciiFooterTheme;               // control the theme from outside
  onThemeChange?: (theme: AsciiFooterTheme) => void;
  onLinkClick?: (link: AsciiFooterLink) => void;
  onBackToTop?: () => void;               // default: smooth scroll to the top
  ramp?: string;                          // characters from empty to dense
  stretch?: number;                       // how tall the wordmark is drawn (1.38 = 38% taller than the font)
  hoverRadius?: number;                   // px of the hover area (0 = 13% of the width, min 120)
  transitionMs?: number;                  // the theme ripple
  autoplay?: boolean;
  autoplayThemeEvery?: number;            // ms between demo theme flips (0 = never)
  onAutoplayStop?: () => void;
  maxWidth?: number;
  backdrop?: boolean;                     // paint the page color behind the footer (default false)
  className?: string;
  style?: CSSProperties;
};

const COLUMNS: AsciiFooterColumn[] = [
  { title: "Product", links: [{ label: "Overview" }, { label: "Pricing" }, { label: "Changelog" }, { label: "Roadmap" }] },
  { title: "Company", links: [{ label: "About" }, { label: "Careers" }, { label: "Press" }] },
  { title: "Resources", links: [{ label: "Docs" }, { label: "Guides" }, { label: "Community" }] },
  { title: "Legal", links: [{ label: "Privacy" }, { label: "Terms" }] },
];
const SOCIALS: AsciiFooterLink[] = [{ label: "Feed" }, { label: "Code" }, { label: "Network" }];

const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
let probe: CanvasRenderingContext2D | null = null;
// resolve any css color (hex, rgb, rgba) to r,g,b
function rgbOf(color: string): string {
  if (!probe) { const c = document.createElement("canvas"); c.width = c.height = 1; probe = c.getContext("2d", { willReadFrequently: true }); }
  if (!probe) return "17,17,16";
  probe.clearRect(0, 0, 1, 1); probe.fillStyle = "#000"; probe.fillStyle = color; probe.fillRect(0, 0, 1, 1);
  const d = probe.getImageData(0, 0, 1, 1).data; return `${d[0]},${d[1]},${d[2]}`;
}

type Cell = { x: number; y: number; cov: number; g: string; gi: number; heat: number; delay: number; seed: number; wait: number };

export default function AsciiFooter({
  brand = "quantlab",
  tagline = "Calm tools for people who keep a trading journal. Log, review and learn in one quiet place.",
  columns = COLUMNS,
  socials = SOCIALS,
  copyright = "© 2026 quantlab",
  backToTopLabel = "Back to top ↑",
  showThemeToggle = true,
  defaultTheme,
  theme: themeProp,
  onThemeChange,
  onLinkClick,
  onBackToTop,
  ramp = " .:-=+*#%@",
  stretch = 1.38,
  hoverRadius = 0,
  transitionMs = 1600,
  autoplay = true,
  autoplayThemeEvery = 7000,
  onAutoplayStop,
  maxWidth = 1280,
  backdrop = false,
  className,
  style,
}: AsciiFooterProps = {}) {
  const [themeState, setThemeState] = useState<AsciiFooterTheme | undefined>(defaultTheme);
  const [inherited, setInherited] = useState<AsciiFooterTheme>("light");
  const explicit = themeProp ?? themeState;
  const dark = (explicit ?? inherited) === "dark";

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [autoOn, setAutoOn] = useState(autoplay);
  const live = useRef({ dark, ramp, hoverRadius, transitionMs, tStart: -1, colT: -1e9, ox: 0, oy: 0, maxR: 1, dirty: true, auto: autoplay, silent: true, kick: () => {} });
  live.current.auto = autoOn;
  const stopAuto = () => { if (!live.current.auto) return; live.current.auto = false; setAutoOn(false); onAutoplayStop?.(); };
  const stopRef = useRef(stopAuto); stopRef.current = stopAuto;
  live.current.ramp = ramp; live.current.hoverRadius = hoverRadius; live.current.transitionMs = transitionMs;

  // follow the parent theme when no theme was given
  useEffect(() => {
    const p = rootRef.current?.parentElement?.closest("[data-theme]");
    const t = p?.getAttribute("data-theme") === "dark" ? "dark" : "light";
    if (t !== inherited) { live.current.silent = true; setInherited(t); }
  }, [inherited]);

  // a theme change: start the ripple from the toggle
  useEffect(() => {
    const L = live.current; L.dark = dark;
    if (L.silent) { L.silent = false; L.colT = -1e9; L.dirty = true; L.kick(); return; }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cv = canvasRef.current, tg = toggleRef.current;
    if (cv && !reduce) {
      const cr = cv.getBoundingClientRect(), W = cr.width, H = cr.height;
      const tr = tg ? tg.getBoundingClientRect() : ({ left: cr.right - 40, top: cr.top - 40, width: 0, height: 0 } as DOMRect);
      L.ox = tr.left + tr.width / 2 - cr.left; L.oy = tr.top + tr.height / 2 - cr.top;
      L.maxR = Math.max(Math.hypot(L.ox, L.oy - H), Math.hypot(L.ox - W, L.oy - H), Math.hypot(L.ox, L.oy), Math.hypot(L.ox - W, L.oy)) + 160;
      L.tStart = performance.now() + 16;
    }
    L.colT = reduce ? -1e9 : performance.now() + 16; L.dirty = true; L.kick();
  }, [dark]);

  // the wordmark: build the cells from the brand text, then draw only while something moves
  useEffect(() => {
    const cv = canvasRef.current, root = rootRef.current; if (!cv || !root) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const L = live.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, cw = 0, gw = 0, gh = 0, cells: Cell[] = [], raf = 0, alive = true, atlas: HTMLCanvasElement | null = null, atlasFor = "";
    let px = -1e4, py = -1e4, inside = false, realInside = false, wasAuto = true, last = performance.now();
    let ink = "17,17,16", family = "Inter, sans-serif";
    const autoT0 = performance.now();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const mono = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    function readColors() {
      const cs = getComputedStyle(root!);
      const t = cs.getPropertyValue("--ql-text").trim() || "#111110";
      ink = rgbOf(t);
      family = (cs.getPropertyValue("--ql-font-display").trim() || cs.fontFamily || "Inter, sans-serif");
    }

    function build() {
      if (!cv || !ctx) return;
      readColors();
      W = cv.clientWidth; H = Math.round(W * .32); if (!W) return;
      cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + "px";
      cw = Math.max(5, W / 210); const ch = cw * 1.5;
      const m = document.createElement("canvas"); m.width = W; m.height = H; const mx = m.getContext("2d")!;
      const SY = stretch, R = L.ramp;
      mx.font = `800 ${H / SY}px ${family}`; const sc = W / mx.measureText(brand).width; mx.font = `800 ${H / SY * sc * .97}px ${family}`;
      let mt = mx.measureText(brand); const base = H * 1.03, room = base - H * .03;
      if (mt.actualBoundingBoxAscent * SY > room) { mx.font = `800 ${H / SY * sc * .97 * room / (mt.actualBoundingBoxAscent * SY)}px ${family}`; mt = mx.measureText(brand); }
      mx.save(); mx.scale(1, SY); mx.fillText(brand, (W - mt.width) / 2, base / SY); mx.restore();
      const d = mx.getImageData(0, 0, W, H).data; cells = [];
      for (let y = 0; y < H; y += ch) for (let x = 0; x < W; x += cw) {
        let s = 0, n = 0;
        for (let yy = 0; yy < ch; yy += 2) for (let xx = 0; xx < cw; xx += 2) { const qx = Math.floor(x + xx), qy = Math.floor(y + yy); if (qx < W && qy < H) { s += d[(qy * W + qx) * 4 + 3]; n++; } }
        const cov = s / n / 255; if (cov < .04) continue;
        const i = cells.length;
        const gi = Math.min(R.length - 1, Math.round(cov * (R.length - 1)));
        cells.push({ x: x + cw / 2, y: y + ch / 2, cov, g: R[gi], gi, heat: 0, delay: rnd(i) * .35, seed: rnd(i + 7), wait: 0 });
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gw = Math.ceil(cw * 1.4); gh = Math.ceil(ch * 1.15); atlasFor = "";
      L.dirty = true; L.kick();
    }

    // glyph atlas: every ramp character pre-drawn once in the ink color; alpha does the rest
    function ensureAtlas() {
      const key = L.ramp + "|" + ink + "|" + gw;
      if (atlas && atlasFor === key) return;
      atlasFor = key; const R = L.ramp;
      atlas = document.createElement("canvas"); atlas.width = R.length * gw * dpr; atlas.height = gh * dpr;
      const ax = atlas.getContext("2d")!; ax.scale(dpr, dpr);
      ax.font = `500 ${Math.round(cw * 1.35)}px ${mono}`; ax.textAlign = "center"; ax.textBaseline = "middle";
      ax.fillStyle = `rgb(${ink})`;
      for (let k = 1; k < R.length; k++) ax.fillText(R[k], k * gw + gw / 2, gh / 2);
    }

    const pos = (e: PointerEvent) => { if (reduce) return; stopRef.current(); const r = cv.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; inside = true; realInside = true; L.dirty = true; L.kick(); };
    const leave = () => { inside = false; realInside = false; px = py = -1e4; };
    cv.addEventListener("pointermove", pos); cv.addEventListener("pointerdown", pos); cv.addEventListener("pointerleave", leave);

    function frame(now: number) {
      raf = 0;
      if (!alive || !ctx) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      const R = L.ramp, TD = L.transitionMs;
      const tt = L.tStart < 0 ? -1 : Math.max(0, (now - L.tStart) / TD);
      const waving = tt >= 0 && tt <= 1;
      if (tt > 1) L.tStart = -1;
      const ring = waving ? L.maxR * (.5 - .5 * Math.cos(Math.PI * tt)) : -1;
      if (L.auto && !reduce) {
        const k = (now - autoT0) / 1000;                      // a slow figure-8 across the wordmark
        px = W * (.5 + .42 * Math.sin(k * .5)); py = H * (.48 + .2 * Math.sin(k * 1.0)); inside = true;
      } else if (wasAuto) { wasAuto = false; if (!realInside) { inside = false; px = py = -1e4; } }
      let active = waving || inside || now - L.colT < 1050;
      const r = L.hoverRadius || Math.max(120, W * .13), t = now / 1000;
      for (const c of cells) {
        if (inside) {
          const d = Math.hypot(c.x - px, c.y - py), k = Math.max(0, 1 - d / r);
          if (k > 0) { c.wait += dt; if (c.wait > c.delay * (1 - k)) c.heat = Math.min(1, c.heat + dt * 6 * k); }
          else c.wait = 0;
        }
        if (c.heat > 0 && !(inside && Math.hypot(c.x - px, c.y - py) < r)) c.heat = Math.max(0, c.heat - dt * (1.4 + c.seed * 1.6));
        if (c.heat > .001) active = true;
      }
      if (active || L.dirty) {
        L.dirty = false;
        ctx.clearRect(0, 0, W, H);
        ensureAtlas(); if (!atlas) return;
        const n1 = R.length - 1, tick14 = t * 14, tick9 = t * 9, shPhase = t * 6;
        for (let i = 0; i < cells.length; i++) {
          const c = cells[i]; let gi = c.gi, rot = 0;
          const baseA = .2 + c.cov * (L.dark ? .3 : .34);
          let A = baseA;
          if (c.heat > .02) {
            // scrambling: cycles through the ramp at its own pace, towards full ink, with a shimmer passing through
            if (c.heat < .98 || ((tick9 + c.seed * 10) | 0) % 7 === 0) gi = 1 + (((tick14 + c.seed * 40) | 0) % n1);
            const sw = Math.sin((c.x + c.y * .6) / 46 - shPhase), sh = sw > 0 ? sw ** 6 * .45 * c.heat : 0;
            A = baseA + (1 - baseA) * c.heat * (1 - sh);
          }
          if (waving) {
            const dx = Math.hypot(c.x - L.ox, c.y - L.oy) - ring;
            if (dx > -140 && dx < 140) {
              const w = 1 - Math.abs(dx) / 140, e = w * w * (3 - 2 * w);
              if (e > .02) { rot = (c.seed - .5) * Math.PI * 1.4 * e; gi = Math.max(1, Math.min(n1, Math.round((c.cov * .6 + .4 * e) * n1))); A = baseA * (1 - e) + e; }
            }
          }
          if (gi < 1) continue;
          ctx.globalAlpha = A > 1 ? 1 : A;
          const sx = gi * gw * dpr, sW = gw * dpr, sH = gh * dpr;
          if (rot) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(rot); ctx.drawImage(atlas, sx, 0, sW, sH, -gw / 2, -gh / 2, gw, gh); ctx.restore(); }
          else ctx.drawImage(atlas, sx, 0, sW, sH, c.x - gw / 2, c.y - gh / 2, gw, gh);
        }
        ctx.globalAlpha = 1;
      }
      if (!reduce || active) raf = requestAnimationFrame(frame);
    }
    L.kick = () => { if (!raf && alive) raf = requestAnimationFrame(frame); };

    build(); L.kick();
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    fonts?.ready.then(() => { if (alive) build(); }).catch(() => {});
    const ro = new ResizeObserver(() => { if (alive) build(); });
    ro.observe(cv);
    return () => { alive = false; cancelAnimationFrame(raf); L.kick = () => {}; ro.disconnect(); cv.removeEventListener("pointermove", pos); cv.removeEventListener("pointerdown", pos); cv.removeEventListener("pointerleave", leave); };
  }, [brand, stretch, ramp, dark]);

  const darkRef = useRef(dark); darkRef.current = dark;
  const flip = () => {
    const next: AsciiFooterTheme = darkRef.current ? "light" : "dark";
    if (themeProp === undefined) setThemeState(next);
    onThemeChange?.(next);
  };
  const flipRef = useRef(flip); flipRef.current = flip;
  const toggle = () => { stopAuto(); flip(); };
  // autoplay: the theme flips on its own every few seconds while the demo runs
  useEffect(() => {
    if (!autoOn || !showThemeToggle || !autoplayThemeEvery) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => { if (live.current.auto) flipRef.current(); }, autoplayThemeEvery);
    return () => clearInterval(id);
  }, [autoOn, showThemeToggle, autoplayThemeEvery]);
  const click = (l: AsciiFooterLink) => (e: React.MouseEvent) => {
    if (!l.href) e.preventDefault();
    stopAuto(); l.onClick?.(); onLinkClick?.(l);
  };
  const toTop = (e: React.MouseEvent) => {
    e.preventDefault(); stopAuto();
    if (onBackToTop) onBackToTop(); else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div ref={rootRef} data-theme={explicit} className={"awfr" + (backdrop ? " awfr-backdrop" : "") + (dark ? " awfr-dark" : "") + (className ? " " + className : "")} style={{ ["--awfr-max" as string]: `${maxWidth}px`, ...style }}>
      <style>{CSS}</style>
      <footer className="awfr-foot">
        <div className="awfr-top">
          <div className="awfr-brand"><b>{brand}</b>{tagline && <p>{tagline}</p>}</div>
          {columns.map((col) => (
            <div className="awfr-col" key={col.title}>
              <h4>{col.title}</h4>
              {col.links.map((l) => <a key={l.label} href={l.href || "#"} onClick={click(l)}>{l.label}</a>)}
            </div>
          ))}
        </div>
        <div className="awfr-bot">
          <div>{copyright}</div>
          <div className="awfr-r">
            {socials.map((l) => <a key={l.label} href={l.href || "#"} onClick={click(l)}>{l.label}</a>)}
            {backToTopLabel && <a href="#" onClick={toTop}>{backToTopLabel}</a>}
            {showThemeToggle && (
              <button ref={toggleRef} type="button" className="awfr-tg" onClick={toggle} aria-pressed={dark} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}>
                <span className="awfr-pill">
                  <span className="awfr-knob">
                    <svg className="awfr-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
                    <svg className="awfr-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>
                  </span>
                </span>
              </button>
            )}
          </div>
        </div>
        <div className="awfr-mark">
          <canvas ref={canvasRef} aria-label={brand} role="img" />
          <div className="awfr-pb" aria-hidden="true"><div /><div /><div /><div /></div>
        </div>
      </footer>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", justifyContent: "center", padding: "24px", boxSizing: "border-box" }}>
      <AsciiFooter />
    </div>
  );
}

const CSS = `
.awfr { box-sizing: border-box; width: 100%; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); color: var(--ql-text, #111110); -webkit-font-smoothing: antialiased; }
.awfr *, .awfr *::before, .awfr *::after { box-sizing: border-box; }
.awfr.awfr-backdrop { padding: 24px; background: var(--ql-bg, #f3f2ee); }
.awfr .awfr-foot { position: relative; max-width: var(--awfr-max); width: 100%; margin: 0 auto; background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09), 0 1px 2px rgba(17,17,16,.05), 0 8px 24px -8px rgba(17,17,16,.12)); border-radius: var(--ql-r-4, 24px); padding: 44px 44px 0; overflow: hidden; isolation: isolate; transition: background-color 1s cubic-bezier(.4,0,.2,1); }
.awfr .awfr-top { display: grid; grid-template-columns: 1.3fr repeat(4, 1fr); gap: 32px; }
.awfr .awfr-brand b { font: 700 var(--ql-t-20, 1.25rem) var(--ql-font-display, Inter, sans-serif); color: var(--ql-text, #111110); letter-spacing: -.02em; }
.awfr .awfr-brand p { margin: 10px 0 0; font: 400 var(--ql-t-14, .875rem)/1.55 var(--ql-font, Inter, sans-serif); color: var(--ql-text-3, #6d6b64); max-width: 260px; }
.awfr .awfr-col h4 { margin: 0 0 6px; font: 600 var(--ql-t-13, .8125rem) var(--ql-font, Inter, sans-serif); color: var(--ql-text, #111110); }
.awfr .awfr-col a { display: flex; align-items: center; min-height: 44px; font: 400 var(--ql-t-14, .875rem) var(--ql-font, Inter, sans-serif); color: var(--ql-text-3, #6d6b64); text-decoration: none; cursor: pointer; transition: color var(--ql-m-fast, 160ms) ease; }
.awfr .awfr-col a:hover, .awfr .awfr-bot a:hover { color: var(--ql-text, #111110); }
.awfr .awfr-bot { display: flex; justify-content: space-between; align-items: center; gap: 16px; font: 400 var(--ql-t-13, .8125rem) var(--ql-font, Inter, sans-serif); color: var(--ql-text-3, #6d6b64); border-top: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); padding-top: 8px; margin-top: 20px; }
.awfr .awfr-r { display: flex; align-items: center; gap: 8px; }
.awfr .awfr-bot a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 8px; color: var(--ql-text-3, #6d6b64); text-decoration: none; cursor: pointer; transition: color var(--ql-m-fast, 160ms) ease; }
.awfr .awfr-tg { background: none; border: 0; padding: 6px 0; min-height: 44px; display: flex; align-items: center; cursor: pointer; border-radius: var(--ql-r-pill, 999px); }
.awfr .awfr-pill { position: relative; display: block; width: 58px; height: 32px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-3, #e5e3dc); box-shadow: inset 0 0 0 1px var(--ql-hairline, rgba(17,17,16,.1)); }
.awfr .awfr-knob { will-change: transform; position: absolute; top: 3px; left: 3px; width: 26px; height: 26px; border-radius: 50%; background: var(--ql-surface-1, #faf9f6); box-shadow: 0 1px 3px rgba(0,0,0,.25); display: grid; place-items: center; transition: transform var(--ql-m-move, 400ms) cubic-bezier(.34,1.3,.5,1); }
.awfr.awfr-dark .awfr-knob { transform: translateX(26px); }
.awfr .awfr-knob svg { grid-area: 1 / 1; width: 15px; height: 15px; fill: none; stroke: var(--ql-text-2, #4a4944); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; transition: opacity var(--ql-m-fast, 160ms) ease, transform var(--ql-m-move, 400ms) cubic-bezier(.34,1.3,.5,1); }
.awfr .awfr-moon { opacity: 0; transform: rotate(-90deg) scale(.5); }
.awfr.awfr-dark .awfr-sun { opacity: 0; transform: rotate(90deg) scale(.5); }
.awfr.awfr-dark .awfr-moon { opacity: 1; transform: none; }
.awfr a:focus-visible, .awfr .awfr-tg:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; border-radius: var(--ql-r-1, 8px); }
.awfr .awfr-mark { position: relative; margin: 6px -44px 0; }
.awfr .awfr-mark canvas { display: block; width: 100%; max-width: none; touch-action: pan-y; }
.awfr .awfr-pb { position: absolute; left: 0; right: 0; bottom: 0; height: 40%; pointer-events: none; }
.awfr .awfr-pb div { position: absolute; inset: 0; }
.awfr .awfr-pb div:nth-child(1) { backdrop-filter: blur(1px); -webkit-backdrop-filter: blur(1px); mask: linear-gradient(transparent 0%, #000 25%, #000 50%, transparent 75%); -webkit-mask: linear-gradient(transparent 0%, #000 25%, #000 50%, transparent 75%); }
.awfr .awfr-pb div:nth-child(2) { backdrop-filter: blur(2.5px); -webkit-backdrop-filter: blur(2.5px); mask: linear-gradient(transparent 25%, #000 50%, #000 75%, transparent 100%); -webkit-mask: linear-gradient(transparent 25%, #000 50%, #000 75%, transparent 100%); }
.awfr .awfr-pb div:nth-child(3) { backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); mask: linear-gradient(transparent 50%, #000 75%); -webkit-mask: linear-gradient(transparent 50%, #000 75%); }
.awfr .awfr-pb div:nth-child(4) { backdrop-filter: blur(9px); -webkit-backdrop-filter: blur(9px); mask: linear-gradient(transparent 70%, #000 100%); -webkit-mask: linear-gradient(transparent 70%, #000 100%); }
@media (max-width: 760px) {
  .awfr.awfr-backdrop { padding: 12px; }
  .awfr .awfr-foot { padding: 28px 22px 0; }
  .awfr .awfr-top { grid-template-columns: 1fr 1fr; gap: 12px 26px; } .awfr .awfr-brand { grid-column: 1 / -1; }
  .awfr .awfr-bot { flex-direction: column; align-items: flex-start; } .awfr .awfr-r { gap: 4px; flex-wrap: wrap; }
  .awfr .awfr-mark { margin: 6px -22px 0; }
}
@media (prefers-reduced-motion: reduce) { .awfr .awfr-knob, .awfr .awfr-knob svg, .awfr .awfr-foot, .awfr a { transition: none; } }
`;
