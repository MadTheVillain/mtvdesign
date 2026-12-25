"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * StickerFooter: a scroll-peel footer with a sticker collage (React 18/19, no deps).
 *  Your page covers the first screen. As you scroll, it slides up and uncovers a fixed footer panel underneath:
 *  a three-column contact block on top, a giant wordmark that pops in letter by letter, and playful
 *  stickers that wiggle on hover. Near monochrome: ink panel on ivory (and the reverse in dark).
 *
 * What you get: the page section (put your own content in with mainChildren) and the footer it reveals.
 * The footer is position: fixed to the viewport, so use it as the last thing on a page.
 * autoplay: instead of scroll, the page peels up and back on its own inside a box (for previews and cards).
 *
 * Usage:
 *   <StickerFooter wordmark="quantlab" mainChildren={<YourPage />} />
 *
 * SSR-safe (IntersectionObserver only in an effect), CSS in this file, scoped to .tz.
 * Reduced motion: no pop-in, no hover motion, and autoplay holds on the footer.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export type StickerFooterProps = {
  wordmark?: string;                    // the giant word at the bottom of the footer
  mainChildren?: ReactNode;             // your page above the footer (replaces the "scroll down" note)
  navLogo?: string;
  navCenter?: string;
  contactEmail?: string;
  location?: [string, string];          // ["Street", "City ZIP"]
  mapsUrl?: string;                     // adds an "Open map" link when set
  socials?: { label: string; href: string }[];
  headline?: string;
  onStickerClick?: (name: string) => void;
  // autoplay: the page peels up and back on its own (for previews and cards). "auto" (default) turns it on only
  // where the page can't scroll (e.g. a locked preview frame); true always; false never.
  autoplay?: boolean | "auto";
  autoplayHold?: number;                // ms the footer stays uncovered before the page slides back (3200)
  startOpen?: boolean;                  // with autoplay: begin with the footer uncovered
  height?: number | string;             // box height in autoplay mode (default 100vh)
  className?: string;
  style?: CSSProperties;
};

export default function StickerFooter({
  wordmark = "quantlab",
  mainChildren,
  navLogo = "quantlab",
  navCenter = "journal",
  contactEmail = "hello@example.com",
  location = ["12 Example Street", "Sample City 00000"],
  mapsUrl,
  socials = [{ label: "01", href: "#" }, { label: "02", href: "#" }, { label: "03", href: "#" }],
  headline = "let's build something good together",
  onStickerClick,
  autoplay = "auto",
  autoplayHold = 3200,
  startOpen = false,
  height,
  className,
  style,
}: StickerFooterProps) {
  const spacerRef = useRef<HTMLDivElement>(null);
  const giantRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const [auto, setAuto] = useState(autoplay === true);

  // "auto": play on its own only where scrolling can't reveal the footer (a locked or card-sized frame)
  useEffect(() => {
    if (autoplay !== "auto") { setAuto(autoplay === true); return; }
    const de = document.documentElement, b = document.body;
    const locked = /[?&]card\b/.test(window.location.search) || getComputedStyle(de).overflowY === "hidden" || getComputedStyle(b).overflowY === "hidden";
    setAuto(locked);
  }, [autoplay]);

  // autoplay loop: rest → peel up → hold on the footer → slide back down → repeat
  useEffect(() => {
    if (!auto) return;
    const main = mainRef.current, giant = giantRef.current; if (!main || !giant) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const legs: [number, number, number][] = [[0, 0, 1400], [0, 1, 1700], [1, 1, autoplayHold], [1, 0, 1500]];
    let raf = 0, leg = startOpen ? 2 : 0, t0 = performance.now();
    const set = (p: number) => { main.style.transform = `translateY(${-p * 100}%)`; giant.classList.toggle("visible", p > 0.55); };
    const tick = (now: number) => {
      const [a, z, d] = legs[leg], k = reduce ? 1 : Math.min(1, (now - t0) / d);
      set(a + (z - a) * ease(k));
      if (k >= 1) { leg = (leg + 1) % legs.length; t0 = now; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); main.style.transform = ""; };
  }, [auto, autoplayHold, startOpen]);

  // the wordmark pops in once the footer is showing
  useEffect(() => {
    if (auto) return;
    const spacer = spacerRef.current, giant = giantRef.current;
    if (!spacer || !giant || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => giant.classList.toggle("visible", e.isIntersecting));
    }, { threshold: 0.1 });
    io.observe(spacer);
    return () => io.disconnect();
  }, [auto]);

  const stick = (name: string) => () => onStickerClick?.(name);

  return (
    <div className={"tz" + (auto ? " tz-auto" : "") + (className ? " " + className : "")} style={{ ...(height !== undefined ? ({ "--tz-h": typeof height === "number" ? `${height}px` : height } as CSSProperties) : null), ...style }}>
      <style>{CSS}</style>

      <div className="tz-main" ref={mainRef}>
        <div className="tz-nav">
          <div className="tz-nav-left"><span className="tz-star" aria-hidden="true" />{navLogo}</div>
          <div className="tz-nav-center">{navCenter}</div>
          <div className="tz-nav-arrow" aria-hidden="true">→</div>
        </div>
        {mainChildren ?? <div className="tz-scroll">{auto ? "" : "scroll down"}</div>}
      </div>

      <div className="tz-spacer" ref={spacerRef} />

      <div className="tz-fixed">
        <footer className="tz-footer">
          <div className="tz-top">
            <div className="tz-col">
              <div className="tz-pill">start a project</div>
              <h2>{headline}</h2>
            </div>
            <div className="tz-col">
              <div className="tz-pill">location</div>
              <p>{location[0]}</p>
              <p>{location[1]}</p>
              {mapsUrl && <a className="tz-link" href={mapsUrl} target="_blank" rel="noreferrer">Open map</a>}
            </div>
            <div className="tz-col">
              <div className="tz-pill">say hello</div>
              <a className="tz-mail" href={`mailto:${contactEmail}`}>{contactEmail}</a>
              <p>write to us first*</p>
              <div className="tz-sub">*we answer messages faster than calls.</div>
              <div className="tz-socials">
                {socials.map((s) => <a key={s.label} className="tz-social" href={s.href}>{s.label}</a>)}
              </div>
            </div>
          </div>

          <div className="tz-bottom">
            <div className="tz-giant" ref={giantRef} aria-hidden="true" style={{ "--n": [...wordmark].length } as CSSProperties}>
              {[...wordmark].map((ch, i) => <span key={i} style={{ transitionDelay: `${i * 0.08}s` }}>{ch}</span>)}
            </div>
            <button type="button" className="tz-st tz-bam" onClick={stick("star")} aria-label="Star sticker"><span>WOW</span></button>
            <button type="button" className="tz-st tz-smiley" onClick={stick("smiley")} aria-label="Smiley sticker"><i className="tz-smile" /></button>
            <button type="button" className="tz-st tz-heart" onClick={stick("heart")} aria-label="Heart sticker">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <path className="tz-heart-body" d="M50,90 Q50,90 20,60 A20,20 0 0,1 50,30 A20,20 0 0,1 80,60 Q80,60 50,90 Z" strokeWidth="4" />
                <path className="tz-heart-spark" d="M20,20 L25,10 L30,20 L40,25 L30,30 L25,40 L20,30 L10,25 Z" />
              </svg>
            </button>
            <button type="button" className="tz-st tz-hands" onClick={stick("hands")} aria-label="Hands sticker"><i className="tz-inner" /></button>
            <button type="button" className="tz-st tz-100" onClick={stick("100")} aria-label="100 sticker">100</button>
            <button type="button" className="tz-st tz-camera" onClick={stick("camera")} aria-label="Camera sticker"><i className="tz-lens" /><i className="tz-flash" /></button>
          </div>
        </footer>
      </div>
    </div>
  );
}

const CSS = `/* shield: a site's own resets must not change the component */
:where(.tz) { line-height: normal; tab-size: 8; font-feature-settings: normal; font-variation-settings: normal; -webkit-text-size-adjust: auto; }
:where(.tz) :where(*), :where(.tz) :where(*)::before, :where(.tz) :where(*)::after { box-sizing: border-box; margin: 0; padding: revert; border-width: revert; border-style: revert; border-color: revert; }
:where(.tz) :where(svg) { display: revert; vertical-align: revert; }

.tz { --tz-page: var(--ql-bg, #f3f2ee); --tz-footer: var(--ql-accent, #111110); --tz-ink: var(--ql-text, #111110); --tz-on: var(--ql-on-accent, #faf9f6);
  --tz-paper: var(--ql-surface-1, #faf9f6); --tz-grey: var(--ql-surface-3, #e5e3dc); --tz-line: var(--ql-hairline, rgba(17,17,16,.1));
  box-sizing: border-box; width: 100%; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); color: var(--tz-ink); -webkit-font-smoothing: antialiased; }
.tz a:focus-visible, .tz button:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 3px; }

/* the page that peels away */
.tz .tz-main { position: relative; z-index: 10; width: 100%; min-height: 100vh; padding-bottom: 50px; background: var(--tz-page); box-shadow: 0 1px 0 var(--tz-line), 0 30px 60px -20px color-mix(in srgb, var(--tz-ink) 25%, transparent); }
.tz .tz-nav { display: flex; justify-content: space-between; align-items: center; padding: 30px 40px; font-weight: 700; font-size: var(--ql-t-20, 1.25rem); letter-spacing: -.04em; }
.tz .tz-nav-left { display: flex; align-items: center; position: relative; }
.tz .tz-star { position: absolute; left: -15px; top: -5px; z-index: -1; width: 30px; height: 30px; background: var(--tz-grey); clip-path: polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); }
.tz .tz-nav-center { font-size: var(--ql-t-20, 1.25rem); font-weight: 500; font-style: italic; letter-spacing: -.02em; }
.tz .tz-nav-arrow { width: 32px; height: 32px; border-radius: 50%; background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); display: flex; justify-content: center; align-items: center; font-size: var(--ql-t-14, .875rem); }
.tz .tz-scroll { display: flex; justify-content: center; align-items: center; height: 100vh; font-size: var(--ql-t-16, 1rem); font-weight: 500; color: var(--ql-text-3, #6d6b64); text-transform: lowercase; }

.tz .tz-spacer { height: 100vh; pointer-events: none; }

/* the footer underneath */
.tz .tz-fixed { position: fixed; left: 0; right: 0; bottom: 0; z-index: 1; width: 100%; height: 100vh; background: var(--tz-page); display: flex; flex-direction: column; }
.tz .tz-footer { position: relative; flex: 1; margin: 40px 8px 8px; padding: 56px 40px; border-radius: var(--ql-r-4, 24px); background: var(--tz-footer); color: var(--tz-on); overflow: hidden; display: flex; flex-direction: column; container-type: inline-size; box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
.tz .tz-top { position: relative; z-index: 20; display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; }
.tz .tz-col { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; }
.tz .tz-pill { margin-bottom: 20px; padding: 8px 16px; border-radius: var(--ql-r-pill, 999px); background: var(--tz-on); color: var(--tz-footer); font-size: var(--ql-t-14, .875rem); font-weight: 700; }
.tz .tz-col h2, .tz .tz-col p, .tz .tz-mail { margin: 0; font-size: clamp(var(--ql-t-20, 1.25rem), 2.5vw, var(--ql-t-28, 1.75rem)); font-weight: 700; line-height: 1.2; letter-spacing: -.03em; color: var(--tz-on); text-decoration: none; }
.tz .tz-mail { display: inline-flex; align-items: center; min-height: 44px; }
.tz .tz-link { display: inline-flex; align-items: center; min-height: 44px; margin-top: 8px; font-size: var(--ql-t-16, 1rem); font-weight: 500; color: var(--tz-on); text-decoration: underline; text-underline-offset: 4px; }
.tz .tz-sub { margin-top: 8px; font-size: var(--ql-t-11, .6875rem); font-weight: 500; opacity: .8; }
.tz .tz-socials { display: flex; gap: 10px; margin-top: 12px; }
.tz .tz-social { width: 44px; height: 44px; border: 2px solid var(--tz-on); border-radius: var(--ql-r-pill, 999px); display: flex; justify-content: center; align-items: center; font-size: var(--ql-t-12, .75rem); font-weight: 700; color: var(--tz-on); text-decoration: none; }

.tz .tz-bottom { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.tz .tz-giant { position: absolute; bottom: -4cqw; left: 50%; z-index: 1; transform: translateX(-50%) rotate(-3deg); font-size: calc(100cqw / (var(--n, 8) * .56)); font-weight: 800; letter-spacing: -.05em; line-height: 1; white-space: nowrap; color: var(--tz-on); }
.tz .tz-giant span { display: inline-block; opacity: 0; transform: translateY(100px) scale(.8) rotate(10deg); transition: opacity calc(var(--ql-m-move, 400ms) * 2) cubic-bezier(.175,.885,.32,1.275), transform calc(var(--ql-m-move, 400ms) * 2) cubic-bezier(.175,.885,.32,1.275); }
.tz .tz-giant.visible span { opacity: .96; transform: none; }

.tz .tz-st { position: absolute; z-index: 5; padding: 0; border: 0; background: none; font: inherit; pointer-events: auto; cursor: pointer; transition: transform var(--ql-m-move, 400ms) cubic-bezier(.175,.885,.32,1.275); }
.tz .tz-st:hover { transform: scale(1.15) rotate(5deg); }
.tz .tz-bam { bottom: 8%; left: 3%; width: 110px; height: 110px; background: var(--tz-paper); clip-path: polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); display: flex; justify-content: center; align-items: center; transform: rotate(-15deg); }
.tz .tz-bam span { color: var(--tz-ink); font-weight: 800; font-size: var(--ql-t-14, .875rem); letter-spacing: -.02em; transform: rotate(15deg) translateY(3px); }
.tz .tz-smiley { bottom: 25%; left: 22%; width: 90px; height: 90px; border-radius: 50%; background: var(--tz-grey); border: 4px solid var(--tz-paper); }
.tz .tz-smiley::before, .tz .tz-smiley::after { content: ''; position: absolute; top: 25px; width: 10px; height: 18px; border: 3px solid var(--tz-ink); border-bottom: 0; border-radius: 50%; }
.tz .tz-smiley::before { left: 20px; } .tz .tz-smiley::after { right: 20px; }
.tz .tz-smile { position: absolute; bottom: 15px; left: 15px; right: 15px; height: 35px; border: 3px solid var(--tz-ink); border-top: 0; border-radius: 0 0 40px 40px; }
.tz .tz-heart { bottom: 12%; left: 45%; width: 90px; height: 80px; transform: rotate(10deg); }
.tz .tz-heart svg { width: 100%; height: 100%; }
.tz .tz-heart-body { fill: var(--tz-paper); stroke: var(--tz-on); }
.tz .tz-heart-spark { fill: var(--tz-on); }
.tz .tz-hands { bottom: 3%; left: 55%; width: 90px; height: 70px; border-radius: var(--ql-r-pill, 999px); background: var(--tz-footer); border: 4px solid var(--tz-on); transform: rotate(-10deg); display: flex; justify-content: center; align-items: center; }
.tz .tz-inner { position: relative; width: 25px; height: 25px; margin-top: 10px; border: 3px solid var(--tz-on); border-bottom: 0; border-left: 0; border-radius: 50% 50% 0 0; transform: rotate(45deg); }
.tz .tz-inner::before { content: ''; position: absolute; top: -3px; left: -22px; width: 25px; height: 25px; border: 3px solid var(--tz-on); border-bottom: 0; border-right: 0; border-radius: 50% 50% 0 0; }
.tz .tz-100 { bottom: 30%; right: 25%; width: 84px; height: 62px; border-radius: var(--ql-r-2, 12px); background: var(--tz-paper); border: 4px solid var(--tz-grey); transform: rotate(-15deg); display: flex; justify-content: center; align-items: center; font-style: italic; font-weight: 800; font-size: var(--ql-t-28, 1.75rem); letter-spacing: -.04em; color: var(--tz-ink); }
.tz .tz-camera { bottom: 10%; right: 10%; width: 90px; height: 70px; border-radius: var(--ql-r-2, 12px); background: var(--tz-footer); border: 4px solid var(--tz-on); transform: rotate(15deg); }
.tz .tz-camera::before { content: ''; position: absolute; top: -30px; left: -20px; z-index: -1; width: 50px; height: 50px; background: var(--tz-grey); clip-path: polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); transform: rotate(-20deg); }
.tz .tz-lens { position: absolute; top: 50%; left: 50%; width: 35px; height: 35px; border: 3px solid var(--tz-on); border-radius: 50%; transform: translate(-50%, -50%); }
.tz .tz-flash { position: absolute; top: 10px; right: 15px; width: 10px; height: 10px; border-radius: 2px; background: var(--tz-on); }

/* autoplay: one box; the page sits on top and slides away to show the footer under it */
.tz.tz-auto { position: relative; height: var(--tz-h, 100vh); overflow: hidden; }
.tz.tz-auto .tz-main { position: absolute; inset: 0; min-height: 0; height: 100%; will-change: transform; }
.tz.tz-auto .tz-spacer { display: none; }
.tz.tz-auto .tz-fixed { position: absolute; height: 100%; }

@media (max-width: 900px) { .tz .tz-top { flex-direction: column; gap: 20px; } }
@media (max-width: 600px) {
  .tz .tz-nav { padding: 22px 20px; }
  .tz .tz-st { scale: .75; }
  .tz .tz-footer { padding: 36px 22px; }
}
@media (prefers-reduced-motion: reduce) {
  .tz .tz-giant span { transition: none; opacity: .96; transform: none; }
  .tz .tz-st { transition: none; }
  .tz .tz-st:hover { transform: none; }
}
`;

export function Demo() {
  return <StickerFooter autoplay startOpen height={800} />;
}
