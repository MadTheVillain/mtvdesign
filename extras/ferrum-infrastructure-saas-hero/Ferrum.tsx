"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * Ferrum: an ink hero with a moving light sweep, a character-blur H1 and a rounded card that scrolls up over it.
 * The card reveals the intro and mission word by word, holds two pill CTAs and a 4-column stat strip
 * (React 18/19 + TypeScript, no dependencies). The component is a self-contained scroller: give it a height
 * (100vh by default) and it scrolls inside itself, the hero stays put under the card. Works in light and dark.
 */
import { useEffect, useRef, type CSSProperties } from "react";

export type FerrumStat = { value: string; label: string };
export type FerrumProps = {
  logo?: string;                         // wordmark text, drawn with a period
  nav?: string[];                        // centre links (desktop only)
  accessLabel?: string;                  // header CTA
  eyebrow?: string;                      // micro-label above the H1
  titleLine1?: string;
  titleLine2?: string;                   // softer second line
  trustText?: string;
  introLabel?: string;
  intro?: string;                        // big intro paragraph (word reveal)
  sub?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  missionLabel?: string;
  mission?: string;                      // mission paragraph (word reveal)
  stats?: FerrumStat[];
  height?: number | string;              // height of the scroller ("100vh")
  onNavClick?: (label: string, index: number) => void;
  onGetAccess?: () => void;
  onPrimary?: () => void;
  onSecondary?: () => void;
  className?: string;
  style?: CSSProperties;
};

const STATS: FerrumStat[] = [
  { value: "24", label: "example teams in this demo" },
  { value: "14B", label: "jobs processed monthly" },
  { value: "18", label: "regions with sub-40ms edge" },
  { value: "99.99%", label: "uptime across every region" },
];

const ON = "var(--ql-on-accent, #faf9f6)";
const INK = "var(--ql-accent, #111110)";
const CSS = `
.ferrum-root, .ferrum-root *, .ferrum-root *::before, .ferrum-root *::after { box-sizing: border-box; }
.ferrum-root :where(h1, h2, p) { margin: 0; font-weight: 400; }
.ferrum-root :where(button) { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.ferrum-root :focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.ferrum-root { --H: 100cqh; --ease: cubic-bezier(.16,1,.3,1); --dur: var(--ql-m-move, 400ms); position: relative; width: 100%; overflow: hidden; container-type: size; isolation: isolate; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; color: var(--ql-text, #111110); background: var(--ql-bg, #f3f2ee); }
.ferrum-wrap { position: absolute; inset: 0; }
.ferrum-hero, .ferrum-card { container-type: inline-size; container-name: ferrum; }
.ferrum-hero { position: absolute; top: 0; left: 0; right: 0; height: calc(var(--H) * .85); z-index: 0; display: flex; flex-direction: column; overflow: hidden; color: ${ON};
  background:
    radial-gradient(1400px 700px at 50% -5%, color-mix(in srgb, ${ON} 16%, transparent), transparent 60%),
    repeating-linear-gradient(90deg, transparent, transparent 79px, color-mix(in srgb, ${ON} 6%, transparent) 79px, color-mix(in srgb, ${ON} 6%, transparent) 80px),
    linear-gradient(180deg, ${INK} 0%, color-mix(in srgb, ${INK} 84%, ${ON}) 100%); }
.ferrum-hero::before { content: ''; position: absolute; inset: -20% -10%; background: linear-gradient(105deg, transparent 42%, color-mix(in srgb, ${ON} 8%, transparent) 49%, color-mix(in srgb, ${ON} 16%, transparent) 50%, color-mix(in srgb, ${ON} 8%, transparent) 51%, transparent 58%); filter: blur(4px); opacity: 0; animation: ferrum-sweep 9s cubic-bezier(.6,0,.4,1) 5s infinite; pointer-events: none; z-index: 0; }
@keyframes ferrum-sweep { 0% { transform: translateX(-60%) skewX(-8deg); opacity: 0; } 30% { opacity: .9; } 70% { opacity: .9; } 100% { transform: translateX(60%) skewX(-8deg); opacity: 0; } }
.ferrum-hero > * { position: relative; z-index: 1; }
.ferrum-head { position: absolute; top: 0; left: 0; right: 0; max-width: 1360px; margin: 0 auto; padding: 24px 32px; display: flex; justify-content: space-between; align-items: center; z-index: 2; }
.ferrum-logo { font-size: var(--ql-t-20, 1.25rem); font-weight: 600; letter-spacing: -.04em; text-transform: lowercase; }
.ferrum-nav { display: none; gap: 8px; }
.ferrum-nav button { min-height: 44px; padding: 0 14px; border-radius: var(--ql-r-pill, 999px); color: color-mix(in srgb, ${ON} 85%, transparent); font-weight: 500; font-size: var(--ql-t-13, .8125rem); transition: color var(--ql-m-fast, 160ms), background var(--ql-m-fast, 160ms); }
.ferrum-nav button:hover { color: ${ON}; background: color-mix(in srgb, ${ON} 12%, transparent); }
.ferrum-pill { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; border-radius: var(--ql-r-pill, 999px); font-weight: 600; font-size: var(--ql-t-12, .75rem); letter-spacing: .02em; white-space: nowrap; transition: background var(--ql-m-fast, 160ms), transform var(--ql-m-press, 150ms); }
.ferrum-pill:active { transform: scale(.97); }
.ferrum-ic { border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none; }
.ferrum-pill svg { transition: transform var(--dur) var(--ease); }
.ferrum-pill:hover svg { transform: translateX(3px); }
.ferrum-access { background: ${ON}; color: ${INK}; padding: 0 18px 0 6px; gap: 10px; box-shadow: 0 8px 20px -8px rgba(0,0,0,.4); }
.ferrum-access .ferrum-ic { width: 32px; height: 32px; background: ${INK}; color: ${ON}; }
.ferrum-hc { flex-grow: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px 16px 0; width: 100%; text-align: center; }
.ferrum-eye { display: flex; align-items: center; gap: 10px; font-size: var(--ql-t-11, .6875rem); font-weight: 600; letter-spacing: .22em; text-transform: uppercase; color: color-mix(in srgb, ${ON} 70%, transparent); margin-bottom: 22px; }
.ferrum-dot { width: 5px; height: 5px; flex: none; background: var(--ql-up, #0b6e4d); border-radius: 999px; display: inline-block; }
.ferrum-hero .ferrum-dot { background: color-mix(in srgb, ${ON} 80%, transparent); box-shadow: 0 0 8px color-mix(in srgb, ${ON} 50%, transparent); }
.ferrum-h1 { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-size: var(--ql-t-40, 2.5rem); line-height: 1.02; letter-spacing: -.045em; font-weight: 500; max-width: 880px; }
.ferrum-h1 .ferrum-soft { color: color-mix(in srgb, ${ON} 65%, transparent); }
.ferrum-trust { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 12px; margin-top: 26px; color: color-mix(in srgb, ${ON} 85%, transparent); font-size: var(--ql-t-13, .8125rem); font-weight: 500; }
.ferrum-avs { display: flex; }
.ferrum-avs span { width: 28px; height: 28px; border-radius: 999px; border: 2px solid ${INK}; margin-left: -8px; overflow: hidden; display: block; }
.ferrum-avs span:first-child { margin-left: 0; }
.ferrum-scroll { position: absolute; inset: 0; z-index: 10; overflow-y: auto; overflow-x: hidden; scrollbar-width: none; overscroll-behavior: contain; }
.ferrum-scroll::-webkit-scrollbar { display: none; }
.ferrum-spacer { height: calc(var(--H) * .85); pointer-events: none; }
.ferrum-card { position: relative; width: 100%; background: var(--ql-surface-1, #faf9f6); border-radius: calc(var(--ql-r-4, 24px) * 1.5) calc(var(--ql-r-4, 24px) * 1.5) 0 0; padding-bottom: 160px; overflow: hidden; box-shadow: 0 -30px 80px -20px rgba(0,0,0,.3), 0 -1px 0 var(--ql-hairline, rgba(17,17,16,.1)); }
.ferrum-cd { position: absolute; top: 36px; }
.ferrum-cd.l { left: 36px; } .ferrum-cd.r { right: 36px; }
.ferrum-intro { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 110px 32px 80px; }
.ferrum-lbl { display: flex; align-items: center; gap: 10px; font-size: var(--ql-t-11, .6875rem); font-weight: 600; letter-spacing: .22em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); }
.ferrum-intro .ferrum-lbl { margin-bottom: 28px; }
.ferrum-h2 { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-size: var(--ql-t-20, 1.25rem); line-height: 1.28; font-weight: 500; letter-spacing: -.03em; max-width: 1000px; color: var(--ql-text, #111110); }
.ferrum-sub { margin-top: 28px; color: var(--ql-text-2, #4a4944); font-size: var(--ql-t-14, .875rem); font-weight: 500; max-width: 560px; line-height: 1.55; }
.ferrum-ctas { margin-top: 32px; display: flex; flex-direction: column; gap: 10px; width: 100%; max-width: 320px; }
.ferrum-cta { padding: 0 22px 0 6px; gap: 12px; }
.ferrum-cta .ferrum-ic { width: 32px; height: 32px; }
.ferrum-cta.p { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); } .ferrum-cta.p:hover { background: color-mix(in srgb, var(--ql-accent, #111110) 82%, var(--ql-on-accent, #faf9f6)); }
.ferrum-cta.p .ferrum-ic { background: color-mix(in srgb, var(--ql-on-accent, #faf9f6) 16%, transparent); }
.ferrum-cta.s { background: var(--ql-surface-2, #eeede8); color: var(--ql-text, #111110); box-shadow: inset 0 0 0 1px var(--ql-hairline, rgba(17,17,16,.1)); } .ferrum-cta.s:hover { background: var(--ql-surface-3, #e5e3dc); }
.ferrum-cta.s .ferrum-ic { background: var(--ql-surface-3, #e5e3dc); }
.ferrum-div { position: relative; width: 100%; padding: 0 48px; margin: 32px 0; }
.ferrum-div i { display: block; width: 100%; height: 1px; background: var(--ql-hairline, rgba(17,17,16,.1)); }
.ferrum-div .ferrum-dot { position: absolute; top: 50%; transform: translateY(-50%); width: 4px; height: 4px; }
.ferrum-div .ferrum-dot.l { left: 48px; } .ferrum-div .ferrum-dot.r { right: 48px; }
.ferrum-mis { display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; padding: 96px 32px; gap: 24px; max-width: 1360px; margin: 0 auto; }
.ferrum-mis .ferrum-lbl { flex: none; color: var(--ql-text, #111110); }
.ferrum-mp { font-size: var(--ql-t-16, 1rem); line-height: 1.5; max-width: 850px; letter-spacing: -.015em; color: var(--ql-text, #111110); }
.ferrum-stats { max-width: 1360px; margin: 0 auto; padding: 72px 32px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 40px 32px; }
.ferrum-sv { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-size: var(--ql-t-28, 1.75rem); font-weight: 500; letter-spacing: -.04em; line-height: 1; color: var(--ql-text, #111110); font-variant-numeric: tabular-nums; }
.ferrum-sl { margin-top: 8px; font-size: var(--ql-t-12, .75rem); line-height: 1.4; max-width: 140px; color: var(--ql-text-3, #6d6b64); }
@container ferrum (max-width: 420px) { .ferrum-h1 { font-size: var(--ql-t-28, 1.75rem); padding: 0 20px; } }
@container ferrum (min-width: 640px) { .ferrum-ctas { flex-direction: row; width: auto; max-width: none; } }
@container ferrum (min-width: 768px) {
  .ferrum-nav { display: flex; }
  .ferrum-h1 { font-size: var(--ql-t-56, 3.5rem); }
  .ferrum-card { border-radius: calc(var(--ql-r-4, 24px) * 2) calc(var(--ql-r-4, 24px) * 2) 0 0; }
  .ferrum-cd { top: 48px; } .ferrum-cd.l { left: 48px; } .ferrum-cd.r { right: 48px; }
  .ferrum-h2 { font-size: var(--ql-t-40, 2.5rem); }
  .ferrum-sub { font-size: var(--ql-t-16, 1rem); }
  .ferrum-div { padding: 0 96px; } .ferrum-div .ferrum-dot.l { left: 96px; } .ferrum-div .ferrum-dot.r { right: 96px; }
  .ferrum-mis { flex-direction: row; padding: 96px; gap: 80px; }
  .ferrum-mp { font-size: var(--ql-t-20, 1.25rem); }
  .ferrum-stats { grid-template-columns: repeat(4, 1fr); padding: 72px 96px; }
  .ferrum-sv { font-size: var(--ql-t-40, 2.5rem); }
}
@container ferrum (min-width: 1024px) { .ferrum-h1 { font-size: calc(var(--ql-t-56, 3.5rem) * 1.25); } }
.ferrum-ch { display: inline-block; opacity: 0; transform: translateY(14px); filter: blur(8px); transition: opacity calc(var(--dur) * 1.75) var(--ease), transform calc(var(--dur) * 1.75) var(--ease), filter calc(var(--dur) * 1.75) var(--ease); }
.ferrum-w { display: inline-block; opacity: 0; transform: translateY(10px); filter: blur(4px); transition: opacity calc(var(--dur) * 1.5) var(--ease), transform calc(var(--dur) * 1.5) var(--ease), filter calc(var(--dur) * 1.5) var(--ease); }
.ferrum-rise { opacity: 0; transform: translateY(10px); transition: opacity calc(var(--dur) * 1.75) var(--ease), transform calc(var(--dur) * 1.75) var(--ease); }
.ferrum-ch.on, .ferrum-w.on, .ferrum-rise.on { opacity: 1; transform: none; filter: none; }
@media (prefers-reduced-motion: reduce) {
  .ferrum-ch, .ferrum-w, .ferrum-rise { opacity: 1 !important; transform: none !important; filter: none !important; transition: none !important; }
  .ferrum-hero::before { animation: none !important; }
}
`;

function Chars({ text, start }: { text: string; start: number }) {
  let i = start;
  return <>{text.split(" ").map((w, k) => <span key={k} style={{ whiteSpace: "nowrap" }}>{k > 0 ? " " : null}{[...w].map((ch, j) => <span key={j} className="ferrum-ch" style={{ transitionDelay: `${0.06 + (i++) * 0.022}s` }}>{ch}</span>)}</span>)}</>;
}
function Words({ text }: { text: string }) {
  return <>{text.split(/(\s+)/).map((p, i) => /^\s+$/.test(p) ? p : p ? <span key={i} className="ferrum-w" style={{ transitionDelay: `${i * 0.02}s` }}>{p}</span> : null)}</>;
}
const Arrow = ({ s = 12 }: { s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>;

/** Small generated face: a gradient disc with a simple shape, varied by seed. */
function Face({ seed }: { seed: number }) {
  const id = `ferrum-av${seed}`;
  return (
    <svg viewBox="0 0 28 28" width="100%" height="100%" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--ql-surface-3, #e5e3dc)" /><stop offset="1" stopColor="var(--ql-surface-1, #faf9f6)" /></linearGradient></defs>
      <rect width="28" height="28" fill={`url(#${id})`} />
      <circle cx="14" cy={11 + (seed % 2)} r={5 + (seed % 3) * 0.6} fill="var(--ql-text-2, #4a4944)" />
      <ellipse cx="14" cy="27" rx={10 - (seed % 2) * 2} ry="8" fill="var(--ql-text-2, #4a4944)" />
    </svg>
  );
}

export default function Ferrum({
  logo = "quantlab",
  nav = ["Platform", "Solutions", "Docs", "Changelog"],
  accessLabel = "Get access",
  eyebrow = "quantlab platform · production-ready",
  titleLine1 = "Infrastructure without",
  titleLine2 = "the surprises.",
  trustText = "Example teams use it in this demo",
  introLabel = "Our mission",
  intro = "This demo shows an infrastructure product for startups, the layer teams should not have to think about: queues, caches, jobs and observability that ship durable, secure and predictable from your first deploy.",
  sub = "One platform. All the plumbing. Focus on your product and we'll handle the on-call.",
  primaryLabel = "Start building",
  secondaryLabel = "Read the docs",
  missionLabel = "Engineering first",
  mission = "This sample page describes a layer between your code and the cloud. From queues to caches to observability, it ships production-grade infrastructure through a single config file, so your team spends its time on features, not on 2am pages.",
  stats = STATS,
  height = "100vh",
  onNavClick, onGetAccess, onPrimary, onSecondary,
  className, style,
}: FerrumProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);

  // entrance: chars + rise on mount, words when they scroll into view
  useEffect(() => {
    const root = rootRef.current; if (!root) return;
    const t1 = setTimeout(() => root.querySelectorAll(".ferrum-ch").forEach((c) => c.classList.add("on")), 60);
    const ts = [...root.querySelectorAll<HTMLElement>(".ferrum-rise")].map((el) => setTimeout(() => el.classList.add("on"), parseInt(el.dataset.delay || "0", 10) + 200));
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.querySelectorAll(".ferrum-w").forEach((w) => w.classList.add("on")); io.unobserve(e.target); } }), { threshold: 0.25 });
    root.querySelectorAll(".ferrum-wr").forEach((el) => io.observe(el));
    return () => { clearTimeout(t1); ts.forEach(clearTimeout); io.disconnect(); };
  }, [intro, mission, titleLine1, titleLine2]);

  // the hero sits under the scroll layer: pass wheel / touch drags on it to the scroller
  useEffect(() => {
    const sc = scrollRef.current, hero = rootRef.current?.querySelector<HTMLElement>(".ferrum-hero"); if (!sc || !hero) return;
    let y = 0;
    const wh = (e: WheelEvent) => { sc.scrollTop += e.deltaY; e.preventDefault(); };
    const ts = (e: TouchEvent) => { y = e.touches[0].clientY; };
    const tm = (e: TouchEvent) => { const ny = e.touches[0].clientY; sc.scrollTop += y - ny; y = ny; e.preventDefault(); };
    hero.addEventListener("wheel", wh, { passive: false }); hero.addEventListener("touchstart", ts, { passive: true }); hero.addEventListener("touchmove", tm, { passive: false });
    return () => { hero.removeEventListener("wheel", wh); hero.removeEventListener("touchstart", ts); hero.removeEventListener("touchmove", tm); };
  }, []);

  const toCtas = () => {
    onGetAccess?.();
    const el = ctaRef.current, sc = scrollRef.current; if (!el || !sc) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const top = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - sc.clientHeight / 2;
    sc.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div ref={rootRef} className={`ferrum-root${className ? " " + className : ""}`} style={{ height, ...style }}>
      <style>{CSS}</style>
      <div className="ferrum-wrap">
        <section className="ferrum-hero">
          <header className="ferrum-head">
            <div className="ferrum-logo ferrum-rise" data-delay="0">{logo}.</div>
            <nav className="ferrum-nav ferrum-rise" data-delay="80" aria-label="Main">
              {nav.map((n, i) => <button key={n + i} type="button" onClick={() => onNavClick?.(n, i)}>{n}</button>)}
            </nav>
            <button type="button" className="ferrum-pill ferrum-access ferrum-rise" data-delay="160" onClick={toCtas}><span className="ferrum-ic"><Arrow /></span>{accessLabel}</button>
          </header>
          <div className="ferrum-hc">
            <div className="ferrum-eye ferrum-rise" data-delay="100"><i className="ferrum-dot" />{eyebrow}</div>
            <h1 className="ferrum-h1">
              <div><Chars text={titleLine1} start={0} /></div>
              <div className="ferrum-soft"><Chars text={titleLine2} start={titleLine1.replace(/ /g, "").length} /></div>
            </h1>
            <div className="ferrum-trust ferrum-rise" data-delay="500">
              <div className="ferrum-avs">{[1, 2, 3].map((n) => <span key={n}><Face seed={n} /></span>)}</div>
              <span>{trustText}</span>
            </div>
          </div>
        </section>
        <div className="ferrum-scroll" ref={scrollRef} tabIndex={0} aria-label="Page content">
          <div className="ferrum-spacer" />
          <main className="ferrum-card">
            <i className="ferrum-dot ferrum-cd l" /><i className="ferrum-dot ferrum-cd r" />
            <section className="ferrum-intro">
              <div className="ferrum-lbl"><i className="ferrum-dot" />{introLabel}</div>
              <h2 className="ferrum-h2 ferrum-wr"><Words text={intro} /></h2>
              <p className="ferrum-sub">{sub}</p>
              <div className="ferrum-ctas" ref={ctaRef}>
                <button type="button" className="ferrum-pill ferrum-cta p" onClick={onPrimary}>
                  <span className="ferrum-ic"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.5" /></svg></span>{primaryLabel}
                </button>
                <button type="button" className="ferrum-pill ferrum-cta s" onClick={onSecondary}>
                  <span className="ferrum-ic"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2" /><path d="M3 9h18" /></svg></span>{secondaryLabel}
                </button>
              </div>
            </section>
            <div className="ferrum-div"><i /><span className="ferrum-dot l" /><span className="ferrum-dot r" /></div>
            <section className="ferrum-mis">
              <div className="ferrum-lbl">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true"><circle cx="9" cy="12" r="6" /><circle cx="15" cy="12" r="6" /></svg>
                {missionLabel}
              </div>
              <p className="ferrum-mp ferrum-wr"><Words text={mission} /></p>
            </section>
            <div className="ferrum-div"><i /><span className="ferrum-dot l" /><span className="ferrum-dot r" /></div>
            <section className="ferrum-stats">
              {stats.map((s, i) => <div key={i}><div className="ferrum-sv">{s.value}</div><div className="ferrum-sl">{s.label}</div></div>)}
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}

export function Demo() {
  return <Ferrum height="100vh" />;
}
