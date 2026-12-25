// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * Book carousel with a reading mode.
 *
 * Zero deps. CSS 3D transforms plus a requestAnimationFrame loop that sleeps when settled.
 * Covers are drawn in code (SVG) from a seed, so no pictures are needed.
 *
 *   <BookCarousel3D books={books} initialIndex={7} onOpenBook={(i, b) => log(b)} />
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface Book {
  title: string;
  /** 0-100: how much ink goes into the cover color (higher is darker in light theme). */
  tone: number;
  /** Spine width in px (min 44 so it stays tappable). */
  spineW: number;
  /** Book height in px. */
  h: number;
  rotZ?: number;
  /** Seed for the generated cover art. Defaults to the index. */
  seed?: number;
  isMain?: boolean;
}

export interface BookCarousel3DProps {
  books?: Book[];
  initialIndex?: number;
  onOpenBook?: (index: number, book: Book) => void;
  /** Small wordmark top left. */
  brand?: string;
  /** Small label top right. */
  label?: string;
  /** Eyebrow text on the open page. */
  pageEyebrow?: string;
}

const DEFAULT_BOOKS: Book[] = [
  { title: 'Field notes', tone: 12, spineW: 50, h: 330, seed: 1 },
  { title: 'Quiet markets', tone: 70, spineW: 46, h: 300, seed: 2 },
  { title: 'Slow compounding', tone: 38, spineW: 70, h: 370, seed: 3 },
  { title: 'The edge log', tone: 84, spineW: 44, h: 350, rotZ: -2.5, seed: 4 },
  { title: 'Risk in small bites', tone: 22, spineW: 52, h: 360, seed: 5 },
  { title: 'Order flow', tone: 56, spineW: 50, h: 340, seed: 6 },
  { title: 'Thirteen rules', tone: 8, spineW: 46, h: 320, seed: 7 },
  { title: 'Visible signs', tone: 92, spineW: 56, h: 360, isMain: true, seed: 8 },
  { title: 'A manual of habits', tone: 46, spineW: 60, h: 370, seed: 9 },
  { title: 'Drawdown diary', tone: 16, spineW: 55, h: 380, seed: 10 },
  { title: 'Rates and tides', tone: 64, spineW: 46, h: 300, seed: 11 },
  { title: 'Minimal', tone: 30, spineW: 44, h: 280, seed: 12 },
  { title: 'Printable', tone: 76, spineW: 52, h: 360, rotZ: -5, seed: 13 },
];

const OPEN_W = 240;
const GAP = 80;
const MIN_SPINE = 44;
const smoothstep = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function rand(seed: number) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** Generated cover art: one of five simple compositions, picked and varied by seed. */
function CoverArt({ seed }: { seed: number }) {
  const r = rand(seed * 7 + 3);
  const kind = seed % 5;
  const els: React.ReactNode[] = [];
  if (kind === 0) {
    for (let i = 0; i < 7; i++) els.push(<circle key={i} cx={120} cy={170} r={22 + i * 15} fill="none" stroke="currentColor" strokeWidth={1 + r() * 2} opacity={0.25 + i * 0.1} />);
  } else if (kind === 1) {
    for (let i = 0; i < 12; i++) els.push(<rect key={i} x={20 + i * 16} y={60 + r() * 120} width={10} height={60 + r() * 140} rx={5} fill="currentColor" opacity={0.2 + r() * 0.6} />);
  } else if (kind === 2) {
    for (let i = 0; i < 9; i++) els.push(<path key={i} d={`M0 ${40 + i * 30} Q ${60 + r() * 60} ${r() * 300} 240 ${40 + i * 30 + r() * 60}`} fill="none" stroke="currentColor" strokeWidth={1.5} opacity={0.3 + r() * 0.5} />);
  } else if (kind === 3) {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) els.push(<circle key={`${x}-${y}`} cx={30 + x * 36} cy={60 + y * 36} r={2 + r() * 11} fill="currentColor" opacity={0.25 + r() * 0.6} />);
  } else {
    els.push(<path key="a" d="M0 300 L120 90 L240 300 Z" fill="currentColor" opacity={0.28} />);
    els.push(<circle key="b" cx={150} cy={110} r={34} fill="currentColor" opacity={0.7} />);
    els.push(<path key="c" d="M0 300 L70 190 L150 300 Z" fill="currentColor" opacity={0.5} />);
  }
  return (
    <svg className="bookc-art" viewBox="0 0 240 340" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {els}
    </svg>
  );
}

// The text token can carry alpha in dark mode, so lay the mix over an opaque surface.
const coverColor = (tone: number) => {
  const c = `color-mix(in srgb, var(--ql-text, #111110) ${tone}%, var(--ql-surface-3, #e5e3dc))`;
  return `linear-gradient(${c}, ${c}), var(--ql-surface-3, #e5e3dc)`;
};
const inkOn = (tone: number) => (tone >= 45 ? 'var(--ql-on-accent, #faf9f6)' : 'var(--ql-text, #111110)');

export default function BookCarousel3D({
  books = DEFAULT_BOOKS,
  initialIndex = 7,
  onOpenBook,
  brand = 'quantlab',
  label = 'Library',
  pageEyebrow = 'Selected reading',
}: BookCarousel3DProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const wrapperRefs = useRef<Array<HTMLDivElement | null>>([]);
  const rafRef = useRef<number | null>(null);
  const kickRef = useRef<() => void>(() => {});
  const [activeTitle, setActiveTitle] = useState(books[initialIndex]?.title ?? '');
  const [reading, setReading] = useState(false);

  const state = useRef({
    target: initialIndex,
    current: initialIndex,
    dragging: false,
    startX: 0,
    scrollStart: 0,
    opened: -1,
    openness: [] as number[],
  });
  if (state.current.openness.length !== books.length) state.current.openness = new Array(books.length).fill(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const spineWidths = books.map((b) => Math.max(MIN_SPINE, b.spineW || MIN_SPINE));
    const rotZs = books.map((b) => b.rotZ || 0);
    const ease = reduce ? 1 : 0.08;
    const easeOpen = reduce ? 1 : 0.06;
    let lastTitle = '';

    function step() {
      rafRef.current = null;
      const s = state.current;
      s.current += (s.target - s.current) * ease;
      if (Math.abs(s.target - s.current) < 0.0005) s.current = s.target;

      const positions: number[] = [];
      let left = 0;
      for (let i = 0; i < books.length; i++) {
        positions[i] = left;
        const eo = smoothstep(Math.max(0, 1 - Math.abs(i - s.current)));
        left += spineWidths[i] + eo * (OPEN_W - spineWidths[i]) + GAP;
      }
      const getCenter = (i: number, prog: number) => {
        const eo = smoothstep(Math.max(0, 1 - Math.abs(i - prog)));
        return positions[i] + (spineWidths[i] + eo * (OPEN_W - spineWidths[i])) / 2;
      };
      const prev = Math.floor(s.current);
      const next = prev + 1;
      const frac = s.current - prev;
      const c1 = getCenter(prev, s.current);
      const c2 = next < books.length ? getCenter(next, s.current) : c1;
      const cameraX = c1 * (1 - frac) + c2 * frac;

      const activeIndex = Math.max(0, Math.min(books.length - 1, Math.round(s.current)));
      if (books[activeIndex].title !== lastTitle) {
        lastTitle = books[activeIndex].title;
        setActiveTitle(lastTitle);
      }

      let busy = s.current !== s.target;
      wrapperRefs.current.forEach((el, i) => {
        if (!el) return;
        const diff = i - s.current;
        const eo = smoothstep(Math.max(0, 1 - Math.abs(diff)));
        let x = positions[i] - cameraX + (1 - eo) * (spineWidths[i] / 2);
        let z = eo * 60;
        let y = 0;
        const rotateY = (1 - eo) * 90;
        const scale = 1 + eo * 0.05;
        const rotZ = rotZs[i] * (1 - eo);

        const tgt = s.opened === i ? 1 : 0;
        s.openness[i] += (tgt - s.openness[i]) * easeOpen;
        if (Math.abs(tgt - s.openness[i]) < 0.002) s.openness[i] = tgt;
        else busy = true;
        const cOpen = s.openness[i];
        const easeRise = smoothstep(Math.min(1, cOpen * 2));
        const easeSwing = smoothstep(Math.max(0, (cOpen - 0.5) * 2));
        x += easeSwing * (OPEN_W / 2);
        z += easeRise * 150;
        y += easeRise * -120;

        el.style.zIndex = String(Math.round(100 - Math.abs(diff) * 10));
        el.style.transform = `translateX(${x}px) translateY(${y}px) translateZ(${z}px) scale(${scale}) rotateZ(${rotZ}deg)`;
        const inner = el.querySelector<HTMLElement>('.bookc-book');
        if (inner) inner.style.transform = `rotateY(${rotateY}deg)`;
        const hinge = el.querySelector<HTMLElement>('.bookc-hinge');
        if (hinge) hinge.style.transform = `translateZ(${spineWidths[i] / 2}px) rotateY(${easeSwing * -140}deg)`;
        const spine = el.querySelector<HTMLElement>('.bookc-spine');
        if (spine) spine.style.filter = `brightness(${0.75 + eo * 0.25})`;
      });

      if (progressRef.current) progressRef.current.style.width = `${(s.current / Math.max(1, books.length - 1)) * 100}%`;
      if (busy) rafRef.current = requestAnimationFrame(step);
    }
    const kick = () => {
      if (rafRef.current === null) rafRef.current = requestAnimationFrame(step);
    };
    kickRef.current = kick;
    kick();

    const clamp = (v: number) => Math.max(0, Math.min(v, books.length - 1));
    const onWheel = (e: WheelEvent) => {
      if (state.current.opened !== -1) return;
      state.current.target = clamp(state.current.target + Math.sign(e.deltaY || e.deltaX) * 0.3);
      kick();
    };
    const begin = (x: number) => {
      if (state.current.opened !== -1) return;
      state.current.dragging = true;
      state.current.startX = x;
      state.current.scrollStart = state.current.target;
    };
    const move = (x: number) => {
      if (!state.current.dragging || state.current.opened !== -1) return;
      state.current.target = clamp(state.current.scrollStart + (x - state.current.startX) * -0.01);
      kick();
    };
    const end = () => {
      state.current.dragging = false;
    };
    const onMouseDown = (e: MouseEvent) => begin(e.clientX);
    const onMouseMove = (e: MouseEvent) => move(e.clientX);
    const onTouchStart = (e: TouchEvent) => begin(e.touches[0].clientX);
    const onTouchMove = (e: TouchEvent) => move(e.touches[0].clientX);
    const onKey = (e: KeyboardEvent) => {
      if (state.current.opened !== -1) {
        if (e.key === 'Escape') {
          state.current.opened = -1;
          setReading(false);
          kick();
        }
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        state.current.target = clamp(Math.round(state.current.target) + (e.key === 'ArrowRight' ? 1 : -1));
        kick();
      }
    };

    root.addEventListener('wheel', onWheel, { passive: true });
    root.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', end);
    root.addEventListener('touchstart', onTouchStart, { passive: true });
    root.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', end);
    root.addEventListener('keydown', onKey);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      root.removeEventListener('wheel', onWheel);
      root.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', end);
      root.removeEventListener('touchstart', onTouchStart);
      root.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', end);
      root.removeEventListener('keydown', onKey);
    };
  }, [books]);

  const handleClick = useCallback(
    (i: number) => {
      const s = state.current;
      if (Math.round(s.current) === i) {
        const nextOpen = s.opened === i ? -1 : i;
        s.opened = nextOpen;
        setReading(nextOpen !== -1);
        if (nextOpen !== -1) onOpenBook?.(i, books[i]);
      } else {
        s.target = i;
      }
      kickRef.current();
    },
    [books, onOpenBook],
  );

  function closeReading() {
    state.current.opened = -1;
    setReading(false);
    kickRef.current();
  }

  return (
    <div ref={rootRef} className="bookc-root">
      <style>{CSS}</style>
      <div className="bookc-tl">{brand}</div>
      <div className="bookc-tr">{label}</div>

      <button className={`bookc-close ${reading ? 'visible' : ''}`} onClick={closeReading} aria-label="Close book" tabIndex={reading ? 0 : -1}>
        <span className="bookc-close-wrap">
          <span className="bookc-line bookc-line-1" />
          <span className="bookc-line bookc-line-2" />
        </span>
      </button>

      <div className={`bookc-header ${reading ? 'hidden' : ''}`} aria-live="polite">
        <h2 className="bookc-title">{activeTitle}</h2>
      </div>

      <div className="bookc-scene">
        <div className="bookc-track">
          {books.map((b, i) => {
            const sW = Math.max(MIN_SPINE, b.spineW || MIN_SPINE);
            const color = coverColor(b.tone);
            const ink = inkOn(b.tone);
            const seed = b.seed ?? i + 1;
            return (
              <div
                key={i}
                ref={(el) => {
                  wrapperRefs.current[i] = el;
                }}
                className="bookc-wrapper"
                role="button"
                tabIndex={0}
                aria-label={`${b.title}. Press Enter to open or close.`}
                onClick={() => handleClick(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleClick(i);
                  }
                }}
              >
                <div className="bookc-book" style={{ height: `${b.h}px` }}>
                  <div className="bookc-face bookc-hinge" style={{ transform: `translateZ(${sW / 2}px)` }}>
                    <div className="bookc-face bookc-front" style={{ width: OPEN_W, background: color, color: ink }}>
                      <CoverArt seed={seed} />
                      <div className="bookc-cover-text">{b.title}</div>
                      <div className="bookc-overlay" />
                    </div>
                    <div className="bookc-face bookc-inside" style={{ width: OPEN_W }} />
                  </div>

                  <div className="bookc-face bookc-page" style={{ transform: `translateZ(${sW / 2 - 4}px)` }}>
                    <div className="bookc-page-inner">
                      <div className="bookc-page-eyebrow">{pageEyebrow}</div>
                      <h3 className="bookc-page-title">{b.title}</h3>
                      <div className="bookc-page-rule" />
                    </div>
                  </div>

                  <div className="bookc-face bookc-back" style={{ width: OPEN_W, background: color, transform: `rotateY(180deg) translateZ(${sW / 2}px)` }} />

                  <div className="bookc-face bookc-spine" style={{ width: sW, left: -sW / 2, background: b.isMain ? 'var(--ql-accent, #111110)' : color }}>
                    <div className="bookc-spine-text" style={{ color: b.isMain ? 'var(--ql-on-accent, #faf9f6)' : ink }}>
                      {b.title}
                    </div>
                  </div>

                  <div className="bookc-face bookc-pages bookc-pages-right" style={{ width: sW, left: OPEN_W - sW / 2 }} />
                  <div className="bookc-face bookc-pages bookc-pages-top" style={{ height: sW, top: -sW / 2 }} />
                  <div className="bookc-face bookc-pages bookc-pages-bottom" style={{ height: sW, bottom: -sW / 2 }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bookc-progress">
        <div ref={progressRef} className="bookc-progress-bar" />
      </div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ width: '100%', height: '100vh', minHeight: 640 }}>
      <BookCarousel3D />
    </div>
  );
}

const CSS = `
.bookc-root { position: relative; width: 100%; height: 100%; min-height: 560px; overflow: hidden; background: var(--ql-bg, #f3f2ee); color: var(--ql-text, #111110); font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); user-select: none; }
.bookc-tl, .bookc-tr { position: absolute; top: 32px; z-index: 10; color: var(--ql-text-2, #4a4944); }
.bookc-tl { left: 32px; font-family: var(--ql-font-display, Inter, -apple-system, "Segoe UI", sans-serif); font-size: var(--ql-t-20, 1.25rem); font-weight: 600; letter-spacing: -0.03em; color: var(--ql-text, #111110); }
.bookc-tr { right: 32px; font-size: var(--ql-t-12, 0.75rem); font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; line-height: 44px; margin-top: -10px; }

.bookc-header { position: absolute; bottom: calc(4% + 410px); left: 0; width: 100%; text-align: center; z-index: 10; pointer-events: none; transition: opacity var(--ql-m-move, 400ms) ease, transform var(--ql-m-move, 400ms) ease; }
.bookc-header.hidden { opacity: 0; transform: translateY(-10px); }
.bookc-title { font-family: var(--ql-font-display, Inter, -apple-system, "Segoe UI", sans-serif); font-size: var(--ql-t-14, 0.875rem); font-weight: 500; text-transform: uppercase; letter-spacing: 0.22em; margin: 0; color: var(--ql-text, #111110); }

.bookc-close { position: absolute; top: 24px; right: 24px; width: 44px; height: 44px; border: 1px solid var(--ql-hairline-strong, rgba(17,17,16,.22)); border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); cursor: pointer; z-index: 100; opacity: 0; pointer-events: none; display: flex; align-items: center; justify-content: center; padding: 0; transition: opacity var(--ql-m-move, 400ms) ease, transform var(--ql-m-move, 400ms) ease; }
.bookc-close:hover { transform: scale(1.08); }
.bookc-close.visible { opacity: 1; pointer-events: auto; }
.bookc-close-wrap { position: relative; width: 14px; height: 14px; display: block; }
.bookc-line { position: absolute; top: 50%; left: 0; width: 100%; height: 1.5px; background: var(--ql-text, #111110); transition: transform var(--ql-m-move, 400ms) cubic-bezier(0.16, 1, 0.3, 1); }
.bookc-close.visible .bookc-line-1 { transform: translateY(-50%) rotate(45deg); }
.bookc-close.visible .bookc-line-2 { transform: translateY(-50%) rotate(-45deg); }

.bookc-scene { position: absolute; inset: 0; perspective: 3000px; overflow: hidden; touch-action: pan-y; }
.bookc-track { position: absolute; bottom: 6%; left: 50%; transform-style: preserve-3d; will-change: transform; }
.bookc-wrapper { position: absolute; bottom: 0; transform-style: preserve-3d; will-change: transform; cursor: pointer; outline: none; }
.bookc-book { position: relative; width: 240px; transform-style: preserve-3d; transform-origin: left center; }

.bookc-face { position: absolute; backface-visibility: hidden; -webkit-backface-visibility: hidden; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.bookc-wrapper:focus-visible .bookc-spine, .bookc-wrapper:focus-visible .bookc-front { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: -3px; }
.bookc-hinge { width: 240px; height: 100%; top: 0; left: 0; transform-origin: left center; transform-style: preserve-3d; will-change: transform; overflow: visible; }
.bookc-front { width: 100%; height: 100%; top: 0; left: 0; border-radius: 2px var(--ql-r-1, 8px) var(--ql-r-1, 8px) 2px; }
.bookc-inside { width: 100%; height: 100%; top: 0; left: 0; background: var(--ql-surface-3, #e5e3dc); transform: rotateY(180deg) translateZ(1px); background-image: linear-gradient(to right, color-mix(in srgb, black 20%, transparent) 0%, transparent 10%); }
.bookc-page { width: 236px; height: calc(100% - 4px); top: 2px; left: 2px; background: var(--ql-surface-1, #faf9f6); box-sizing: border-box; box-shadow: inset -5px 0 10px color-mix(in srgb, black 4%, transparent); border-radius: 1px 3px 3px 1px; }
.bookc-page-inner { text-align: center; padding: 20px; color: var(--ql-text, #111110); }
.bookc-page-eyebrow { font-size: var(--ql-t-11, 0.6875rem); letter-spacing: 0.25em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); margin-bottom: 15px; }
.bookc-page-title { font-family: var(--ql-font-display, Inter, -apple-system, "Segoe UI", sans-serif); font-size: var(--ql-t-20, 1.25rem); font-weight: 500; letter-spacing: 0.02em; text-transform: uppercase; color: var(--ql-text, #111110); margin: 0; line-height: 1.35; }
.bookc-page-rule { width: 20px; height: 1px; background: var(--ql-text, #111110); margin: 20px auto 0; }

.bookc-overlay { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(to right, color-mix(in srgb, white 22%, transparent) 0%, transparent 10%, color-mix(in srgb, black 10%, transparent) 95%, color-mix(in srgb, black 20%, transparent) 100%); }
.bookc-art { position: absolute; left: 0; top: 0; width: 100%; height: 72%; }
.bookc-cover-text { position: absolute; left: 0; right: 0; bottom: 0; padding: 20px; box-sizing: border-box; font-family: var(--ql-font-display, Inter, -apple-system, "Segoe UI", sans-serif); font-size: var(--ql-t-20, 1.25rem); font-weight: 600; letter-spacing: -0.01em; line-height: 1.15; text-align: left; }

.bookc-back { width: 240px; height: 100%; top: 0; left: 0; }
.bookc-spine { width: 40px; height: 100%; top: 0; left: -20px; transform: rotateY(-90deg); box-shadow: inset 5px 0 10px color-mix(in srgb, white 18%, transparent), inset -5px 0 10px color-mix(in srgb, black 28%, transparent); border-right: 1px solid color-mix(in srgb, black 10%, transparent); }
.bookc-spine-text { writing-mode: vertical-rl; text-orientation: mixed; transform: rotate(180deg); font-size: var(--ql-t-13, 0.8125rem); font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; white-space: nowrap; padding: 20px 0; width: 100%; text-align: center; display: flex; align-items: center; }

.bookc-pages { background: var(--ql-surface-2, #eeede8); background-image: repeating-linear-gradient(to right, transparent, transparent 2px, color-mix(in srgb, black 8%, transparent) 2px, color-mix(in srgb, black 8%, transparent) 3px); }
.bookc-pages-right { width: 40px; height: 100%; top: 0; left: 220px; transform: rotateY(90deg); }
.bookc-pages-top { width: 240px; height: 40px; left: 0; top: -20px; transform: rotateX(90deg); background-image: repeating-linear-gradient(to bottom, transparent, transparent 2px, color-mix(in srgb, black 8%, transparent) 2px, color-mix(in srgb, black 8%, transparent) 3px); }
.bookc-pages-bottom { width: 240px; height: 40px; left: 0; bottom: -20px; transform: rotateX(-90deg); background-image: repeating-linear-gradient(to bottom, transparent, transparent 2px, color-mix(in srgb, black 8%, transparent) 2px, color-mix(in srgb, black 8%, transparent) 3px); box-shadow: 0 0 15px 5px color-mix(in srgb, black 20%, transparent); }

.bookc-progress { position: absolute; bottom: 28px; left: 50%; transform: translateX(-50%); width: 200px; height: 3px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-hairline-strong, rgba(17,17,16,.22)); z-index: 20; overflow: hidden; }
.bookc-progress-bar { height: 100%; width: 0%; background: var(--ql-text, #111110); will-change: width; }

@media (max-width: 900px) { .bookc-progress { width: 140px; } }
@media (max-width: 600px) {
  .bookc-tl { left: 20px; top: 20px; }
  .bookc-tr { display: none; }
  .bookc-header { bottom: calc(4% + 400px); }
  .bookc-scene { perspective: 2000px; }
}
@media (prefers-reduced-motion: reduce) {
  .bookc-header, .bookc-close, .bookc-line { transition: none !important; }
}
`;
