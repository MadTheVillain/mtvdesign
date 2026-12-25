"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * StackScroll: a pinned deck of stacked cards with a fly-out reveal (React 18/19 + gsap + lenis).
 * N cards start below the view. As you scroll they slide up into a staggered stack (each 42px lower and 4.5%
 * smaller than the one above). Then the top card flies out to the top left (y -115%, rotate -25deg) and the cards
 * behind move one place forward. Repeat until only the last card is left.
 * The component is its own scroller (give it a height): a plain intro, the pinned deck, a plain outro. The deck is
 * pinned with CSS sticky, and a paused gsap timeline is scrubbed by the scroll position. Smooth scrolling with
 * lenis (off under reduced motion). Card pictures are generated SVG art. Works in light and dark.
 */
import { useEffect, useRef, type CSSProperties } from "react";
import gsap from "gsap";
import Lenis from "lenis";

export type Tone = "1" | "2" | "3" | "4" | "5";

export type StackCard = {
  title: string;
  index: string;
  lede: string;
  body: string;
  ctaLabel: string;
  ctaHref?: string;      // when set the CTA is a link, otherwise a button that calls onCta
  art?: number;          // seed of the generated picture
  tone: Tone;
};

export type StackScrollProps = {
  introHint?: string;
  outroHint?: string;
  sectionTitle?: string;
  cards?: StackCard[];
  height?: number | string;          // height of the scroller ("100vh")
  initialProgress?: number;          // start part-way through the pinned deck, 0 to 1 (0)
  onCta?: (card: StackCard, index: number) => void;
  className?: string;
  style?: CSSProperties;
};

const DEFAULT_CARDS: StackCard[] = [
  { title: "Fable", index: "01", lede: "A brand book for a slow-fashion label.",
    body: "Editorial identity, print system and a season one lookbook, built for a label that ships four collections a year and takes its time between them.",
    ctaLabel: "View the case", art: 1, tone: "1" },
  { title: "Contour", index: "02", lede: "Motion identity for an eyewear studio.",
    body: "A logotype that opens, closes and folds like a pair of frames, plus the motion kit for social, retail screens and short films.",
    ctaLabel: "See the loops", art: 2, tone: "2" },
  { title: "Ember", index: "03", lede: "Packaging and print for a natural incense line.",
    body: "Six scents, six labels, one folded card that opens into a burn guide. All screen-printed on uncoated stock.",
    ctaLabel: "Read the case", art: 3, tone: "3" },
  { title: "Halo", index: "04", lede: "Art direction for a jewelry season.",
    body: "Twenty-four pieces, four sittings, one lookbook, shot in raking daylight across a single week in early spring.",
    ctaLabel: "Browse the book", art: 4, tone: "4" },
  { title: "Bloom", index: "05", lede: "Editorial layout for a print quarterly.",
    body: "A 148-page magazine on slow craft, printed once a season. We handle every stage from grid to bindery brief.",
    ctaLabel: "Read the issue", art: 5, tone: "5" },
];

const PEEK = 42;
const SCALE_STEP = 0.045;

/** Generated card picture: soft gradient ground and simple shapes, varied by seed. */
function Art({ seed }: { seed: number }) {
  const k = seed % 5, id = `stackd-g${seed}`;
  const a = "var(--ql-text, #111110)";
  let shapes: React.ReactNode;
  if (k === 1) shapes = <>{[0, 1, 2, 3, 4, 5, 6].map((i) => <circle key={i} cx={42 + seed * 6} cy={86} r={10 + i * 12} fill="none" stroke={a} strokeOpacity={0.5 - i * 0.05} strokeWidth="1.1" />)}<circle cx={108} cy={30} r={11} fill={a} fillOpacity={0.85} /></>;
  else if (k === 2) shapes = <>{Array.from({ length: 90 }, (_, i) => <circle key={i} cx={(i % 15) * 10 + 8} cy={Math.floor(i / 15) * 14 + 10} r={0.8 + 3.4 * Math.abs(Math.sin((i + seed) * 0.5))} fill={a} fillOpacity={0.65} />)}</>;
  else if (k === 3) shapes = <>{Array.from({ length: 14 }, (_, i) => <path key={i} d={`M-10 ${i * 8 + 4} Q ${60 + seed * 4} ${i * 8 - 20} 160 ${i * 8 + 12}`} fill="none" stroke={a} strokeOpacity={0.5} strokeWidth="1" />)}<circle cx={116} cy={26} r={10} fill={a} fillOpacity={0.85} /></>;
  else if (k === 4) shapes = <>{[0, 1, 2, 3].map((i) => <path key={i} d={`M0 ${52 + i * 16} Q 38 ${30 + i * 12} 75 ${52 + i * 10} T 150 ${48 + i * 14} V100 H0Z`} fill={a} fillOpacity={0.14 + i * 0.14} />)}<circle cx={40} cy={26} r={11} fill={a} fillOpacity={0.85} /></>;
  else shapes = <>{[0, 1, 2, 3].map((i) => <path key={i} d={`M${24 + i * 12} 100 V${56 - i * 3} a${51 - i * 12} ${51 - i * 12} 0 0 1 ${102 - i * 24} 0 V100Z`} fill={a} fillOpacity={0.12 + i * 0.1} />)}</>;
  return (
    <svg viewBox="0 0 150 100" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" style={{ display: "block" }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--ql-surface-3, #e5e3dc)" /><stop offset="1" stopColor="var(--ql-surface-1, #faf9f6)" />
        </linearGradient>
      </defs>
      <rect width="150" height="100" fill={`url(#${id})`} />
      {shapes}
    </svg>
  );
}

const CSS = `
.stackd-root, .stackd-root *, .stackd-root *::before, .stackd-root *::after { box-sizing: border-box; }
.stackd-root { position: relative; width: 100%; container-type: size; container-name: stackd; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; color: var(--ql-text, #111110); background: var(--ql-bg, #f3f2ee); }
.stackd-scroll { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; scrollbar-width: none; }
.stackd-scroll::-webkit-scrollbar { display: none; }
.stackd-scroll:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: -4px; }
.stackd-plain { height: 100cqh; display: grid; place-items: center; padding: 2rem; text-align: center; background: var(--ql-bg, #f3f2ee); }
.stackd-plain__inner { display: flex; align-items: center; gap: .6rem; font-size: var(--ql-t-12, .75rem); font-weight: 600; letter-spacing: .18em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); }
.stackd-arrow { display: inline-block; animation: stackd-nudge 1.8s ease-in-out infinite; }
.stackd-plain--outro .stackd-arrow { animation-name: stackd-nudge-up; }
@keyframes stackd-nudge { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(6px); } }
@keyframes stackd-nudge-up { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
.stackd-track { position: relative; height: calc(100cqh * (var(--stackd-n) + 1)); }
.stackd-stack { position: sticky; top: 0; height: 100cqh; overflow: hidden; display: flex; flex-direction: column; align-items: center; padding: clamp(1.75rem, 4vh, 2.75rem) 1.25rem clamp(2rem, 5vh, 3.5rem); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.stackd-header { flex-shrink: 0; text-align: center; z-index: 0; pointer-events: none; margin: 1.5rem 0 clamp(1.5rem, 5vh, 3.5rem); }
.stackd-header h2 { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-size: var(--ql-t-28, 1.75rem); font-weight: 500; letter-spacing: -.04em; margin: 0; }
.stackd-stage { position: relative; z-index: 1; width: min(1100px, 100%); flex: 0 0 auto; margin: auto 0; }
.stackd-deck { position: relative; width: 100%; height: min(62cqh, 540px); }
.stackd-card { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr 1fr; gap: clamp(1rem, 3vw, 2.5rem); padding: clamp(1.25rem, 3vw, 2.25rem); border-radius: var(--ql-r-4, 24px); transform-origin: center top; will-change: transform; color: var(--ql-text, #111110); box-shadow: 0 0 0 1px var(--ql-hairline, rgba(17,17,16,.1)), 0 2px 4px rgba(0,0,0,.12), 0 28px 60px -18px rgba(0,0,0,.45); }
.stackd-card[data-tone="1"] { background: var(--ql-surface-1, #faf9f6); }
.stackd-card[data-tone="2"] { background: var(--ql-surface-2, #eeede8); }
.stackd-card[data-tone="3"] { background: var(--ql-surface-3, #e5e3dc); }
.stackd-card[data-tone="4"] { background: color-mix(in srgb, var(--ql-text, #111110) 10%, var(--ql-surface-2, #eeede8)); }
.stackd-card[data-tone="5"] { background: color-mix(in srgb, var(--ql-text, #111110) 18%, var(--ql-surface-3, #e5e3dc)); }
.stackd-content { display: flex; flex-direction: column; min-width: 0; }
.stackd-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; margin-bottom: .65rem; }
.stackd-title { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-size: clamp(2rem, 4.5cqw, 3.4rem); font-weight: 500; line-height: 1; letter-spacing: -.05em; margin: 0; }
.stackd-index { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-size: clamp(1.5rem, 3cqw, 2.25rem); font-weight: 500; letter-spacing: -.04em; color: var(--ql-text-3, #6d6b64); line-height: 1; flex-shrink: 0; }
.stackd-lede { font-size: var(--ql-t-14, .875rem); line-height: 1.45; max-width: 28ch; color: var(--ql-text-2, #4a4944); margin: 0 0 auto; }
.stackd-body { font-size: var(--ql-t-13, .8125rem); line-height: 1.55; max-width: 36ch; color: var(--ql-text-2, #4a4944); margin: 1.5rem 0 1.25rem; }
.stackd-cta { display: inline-flex; align-items: center; gap: .75rem; align-self: flex-start; min-height: 44px; border: 0; cursor: pointer; background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); text-decoration: none; font: 600 var(--ql-t-13, .8125rem) var(--ql-font, Inter, sans-serif); padding: 0 6px 0 1.1rem; border-radius: var(--ql-r-pill, 999px); transition: transform var(--ql-m-fast, 160ms) ease; }
.stackd-cta:hover { transform: translateY(-1px); }
.stackd-cta:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.stackd-cta__arrow { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: var(--ql-on-accent, #faf9f6); color: var(--ql-accent, #111110); font-size: var(--ql-t-14, .875rem); }
.stackd-media { position: relative; min-height: 0; display: flex; justify-content: flex-end; align-items: stretch; }
.stackd-frame { width: 100%; height: 100%; overflow: hidden; border-radius: var(--ql-r-3, 16px); background: var(--ql-surface-3, #e5e3dc); box-shadow: inset 0 0 0 1px var(--ql-hairline, rgba(17,17,16,.1)); }
.stackd-frame > svg { animation: stackd-kenburns 12s ease-in-out infinite alternate; }
@keyframes stackd-kenburns { from { transform: scale(1); } to { transform: scale(1.08); } }
@container stackd (max-width: 768px) {
  .stackd-card { grid-template-columns: 1fr; grid-template-rows: minmax(160px, 45%) 1fr; }
  .stackd-media { order: -1; height: 100%; }
  .stackd-body { margin: .75rem 0 1rem; font-size: var(--ql-t-12, .75rem); }
  .stackd-lede { font-size: var(--ql-t-13, .8125rem); }
  .stackd-deck { height: min(72cqh, 620px); }
}
@media (prefers-reduced-motion: reduce) {
  .stackd-arrow, .stackd-frame > svg { animation: none; }
  .stackd-cta { transition: none; }
}
`;

export default function StackScroll({
  introHint = "Scroll down",
  outroHint = "End, scroll up to replay",
  sectionTitle = "Our practice",
  cards = DEFAULT_CARDS,
  height = "100vh",
  initialProgress = 0,
  onCta,
  className,
  style,
}: StackScrollProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const cbRef = useRef({ onCta }); cbRef.current = { onCta };

  useEffect(() => {
    const sc = scrollRef.current, track = trackRef.current, deck = deckRef.current;
    if (!sc || !track || !deck) return;
    const cardEls = Array.from(deck.querySelectorAll<HTMLElement>(".stackd-card"));
    if (!cardEls.length) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    /* smooth scroll inside the scroller (skipped under reduced motion) */
    let lenis: Lenis | null = null, raf = 0;
    if (!reduced) {
      lenis = new Lenis({ wrapper: sc, content: sc.firstElementChild as HTMLElement, duration: 1.15, easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
      const loop = (time: number) => { lenis?.raf(time); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    }

    const stackPose = (index: number) => ({ y: index * PEEK, scale: 1 - index * SCALE_STEP });
    let tl: gsap.core.Timeline | null = null;

    const build = () => {
      tl?.kill();
      const H = sc.clientHeight;
      cardEls.forEach((card, i) => {
        gsap.set(card, { zIndex: cardEls.length - i, y: H * 0.72 + i * PEEK, scale: stackPose(i).scale * 0.9, rotate: 0, transformOrigin: "50% 0%" });
      });
      tl = gsap.timeline({ paused: true });
      /* phase 1: cards slide up into their stack positions */
      cardEls.forEach((card, i) => { tl!.to(card, { ...stackPose(i), ease: "power3.out", duration: 1.35 }, i * 0.06); });
      tl.to({}, { duration: 0.35 });
      /* phase 2: each front card flies out, the cards behind advance */
      const flyAt = tl.duration();
      cardEls.slice(0, -1).forEach((card, i) => {
        const behind = cardEls.slice(i + 1);
        tl!.to(card, { y: -H * 1.15, rotate: -25, scale: 0.94, ease: "none", duration: 1 }, flyAt + i);
        tl!.to(behind, { y: (k: number) => stackPose(k).y, scale: (k: number) => stackPose(k).scale, ease: "none", duration: 1 }, flyAt + i);
      });
      tl.to({}, { duration: 0.4 });
      update();
    };

    /* scrub: progress through the pinned track */
    function update() {
      if (!tl) return;
      const span = track!.offsetHeight - sc!.clientHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, (sc!.scrollTop - track!.offsetTop) / span)) : 0;
      tl.progress(p);
    }
    sc.addEventListener("scroll", update, { passive: true });
    build();
    const ro = new ResizeObserver(() => build());
    ro.observe(sc);

    if (initialProgress > 0) {
      const span = track.offsetHeight - sc.clientHeight;
      const top = track.offsetTop + initialProgress * span;
      if (lenis) lenis.scrollTo(top, { immediate: true }); else sc.scrollTop = top;
      update();
    }

    return () => {
      cancelAnimationFrame(raf);
      sc.removeEventListener("scroll", update);
      ro.disconnect();
      lenis?.destroy();
      tl?.kill();
      gsap.set(cardEls, { clearProps: "all" });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, initialProgress]);

  return (
    <div ref={rootRef} className={"stackd-root" + (className ? " " + className : "")} style={{ height, ["--stackd-n" as string]: cards.length, ...style } as CSSProperties}>
      <style>{CSS}</style>
      <div ref={scrollRef} className="stackd-scroll" tabIndex={0} role="region" aria-label={sectionTitle}>
        <div>
          <section className="stackd-plain stackd-plain--intro">
            <div className="stackd-plain__inner">
              <span>{introHint}</span>
              <span className="stackd-arrow" aria-hidden="true">{"\u2193"}</span>
            </div>
          </section>

          <div ref={trackRef} className="stackd-track">
            <section className="stackd-stack">
              <div className="stackd-header"><h2>{sectionTitle}</h2></div>
              <div className="stackd-stage">
                <div className="stackd-deck" ref={deckRef}>
                  {cards.map((c, i) => (
                    <article className="stackd-card" data-tone={c.tone} key={i}>
                      <div className="stackd-content">
                        <div className="stackd-top">
                          <h3 className="stackd-title">{c.title}</h3>
                          <span className="stackd-index">{c.index}</span>
                        </div>
                        <p className="stackd-lede">{c.lede}</p>
                        <p className="stackd-body">{c.body}</p>
                        {c.ctaHref
                          ? <a className="stackd-cta" href={c.ctaHref}>{c.ctaLabel}<span className="stackd-cta__arrow" aria-hidden="true">{"\u2192"}</span></a>
                          : <button type="button" className="stackd-cta" onClick={() => cbRef.current.onCta?.(c, i)}>{c.ctaLabel}<span className="stackd-cta__arrow" aria-hidden="true">{"\u2192"}</span></button>}
                      </div>
                      <div className="stackd-media">
                        <div className="stackd-frame"><Art seed={c.art ?? i + 1} /></div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <section className="stackd-plain stackd-plain--outro">
            <div className="stackd-plain__inner">
              <span className="stackd-arrow" aria-hidden="true">{"\u2191"}</span>
              <span>{outroHint}</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function Demo() {
  return <StackScroll height="100vh" initialProgress={0.3} />;
}
