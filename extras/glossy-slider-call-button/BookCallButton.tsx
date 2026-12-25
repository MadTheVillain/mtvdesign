"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/* ============================================================================
   BookCallButton - a glossy ink pill with an ivory slider
   ----------------------------------------------------------------------------
   Rest: a small slider tucked left with a dotted right-arrow, then the label.
   Hover or focus: the slider grows to fill the pill, the arrow slides out right,
   a ringing phone slides in from the left, the label fades out.
   No dependencies. `scale` resizes the whole button. `autoplay` opens and closes
   it by itself for a demo and stops for good on the first hover or focus.
   ============================================================================ */
import { useEffect, useState, type CSSProperties } from "react";

export type BookCallButtonProps = {
  label?: string;
  onClick?: () => void;
  /** 1 = 280 x 76 px. */
  scale?: number;
  /** Opens and closes on its own until a person hovers or focuses it. */
  autoplay?: boolean;
  className?: string;
  style?: CSSProperties;
};

export default function BookCallButton({ label = "Book a call", onClick, scale = 1, autoplay = false, className, style }: BookCallButtonProps = {}) {
  const [auto, setAuto] = useState(autoplay);
  const [demoOpen, setDemoOpen] = useState(false);
  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setDemoOpen((o) => !o), 2400);
    return () => window.clearInterval(id);
  }, [auto]);
  const stop = () => { if (auto) { setAuto(false); setDemoOpen(false); } };

  return (
    <>
      <style>{CSS}</style>
      <button
        type="button"
        className={"glossy-slider-btn" + (auto && demoOpen ? " glossy-slider-open" : "") + (className ? " " + className : "")}
        style={{ ["--gsb-s" as string]: scale, ...style } as CSSProperties}
        onClick={onClick}
        onPointerEnter={stop}
        onFocus={stop}
      >
        <span className="glossy-slider-slider">
          {/* Dotted right-arrow */}
          <svg className="glossy-slider-arrow" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="6" cy="12" r="1.5" />
            <circle cx="10" cy="12" r="1.5" />
            <circle cx="14" cy="12" r="1.5" />
            <circle cx="18" cy="12" r="1.5" />
            <circle cx="14" cy="8" r="1.5" />
            <circle cx="10" cy="4" r="1.5" />
            <circle cx="14" cy="16" r="1.5" />
            <circle cx="10" cy="20" r="1.5" />
          </svg>
          {/* Phone ringing */}
          <svg className="glossy-slider-phone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15.05 5 A 5 5 0 0 1 19 8.95" />
            <path d="M15.05 1 A 9 9 0 0 1 23 8.94" />
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
          </svg>
        </span>
        <span className="glossy-slider-text">{label}</span>
      </button>
    </>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box" }}>
      <BookCallButton scale={1.9} autoplay />
    </div>
  );
}

const CSS = `
.glossy-slider-btn {
  --gsb-ink: var(--ql-accent, #111110);
  --gsb-ivory: var(--ql-on-accent, #faf9f6);
  --gsb-ease: cubic-bezier(0.22, 1, 0.36, 1);
  position: relative;
  box-sizing: border-box;
  width: calc(280px * var(--gsb-s, 1));
  max-width: 100%;
  height: calc(76px * var(--gsb-s, 1));
  min-height: 44px;
  padding: 0;
  margin: 0;
  background: var(--gsb-ink);
  border: calc(3px * var(--gsb-s, 1)) solid color-mix(in srgb, var(--gsb-ink) 82%, var(--gsb-ivory));
  border-radius: var(--ql-r-pill, 999px);
  cursor: pointer;
  display: flex;
  align-items: center;
  box-shadow:
    inset 0 4px 8px color-mix(in srgb, var(--gsb-ink) 60%, #000),
    inset 0 1px 1px color-mix(in srgb, var(--gsb-ivory) 18%, transparent),
    0 15px 30px -6px color-mix(in srgb, var(--ql-text, #111110) 32%, transparent);
  overflow: hidden;
  -webkit-tap-highlight-color: transparent;
  font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif);
  color: var(--gsb-ivory);
}
.glossy-slider-btn:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 3px; }

.glossy-slider-btn .glossy-slider-slider {
  position: absolute;
  left: calc(6px * var(--gsb-s, 1)); top: calc(6px * var(--gsb-s, 1)); bottom: calc(6px * var(--gsb-s, 1));
  width: calc(96px * var(--gsb-s, 1));
  background: linear-gradient(180deg, var(--gsb-ivory), color-mix(in srgb, var(--gsb-ivory) 84%, var(--gsb-ink)));
  border-radius: var(--ql-r-pill, 999px);
  transition: width calc(var(--ql-m-move, 400ms) * 1.6) var(--gsb-ease);
  display: flex; align-items: center; justify-content: center;
  z-index: 2;
  color: var(--gsb-ink);
  box-shadow:
    inset 0 3px 5px color-mix(in srgb, #fff 60%, transparent),
    inset 0 -3px 5px color-mix(in srgb, var(--gsb-ink) 25%, transparent),
    0 4px 12px color-mix(in srgb, #000 30%, transparent);
}
.glossy-slider-btn:hover .glossy-slider-slider,
.glossy-slider-btn:focus-visible .glossy-slider-slider,
.glossy-slider-btn.glossy-slider-open .glossy-slider-slider { width: calc(100% - 12px * var(--gsb-s, 1)); }

.glossy-slider-btn .glossy-slider-arrow {
  position: absolute;
  width: calc(32px * var(--gsb-s, 1)); height: calc(32px * var(--gsb-s, 1));
  opacity: 1;
  transform: translateX(0);
  transition: opacity var(--ql-m-move, 400ms) ease, transform calc(var(--ql-m-move, 400ms) * 1.4) var(--gsb-ease);
}
.glossy-slider-btn:hover .glossy-slider-arrow,
.glossy-slider-btn:focus-visible .glossy-slider-arrow,
.glossy-slider-btn.glossy-slider-open .glossy-slider-arrow { opacity: 0; transform: translateX(calc(40px * var(--gsb-s, 1))); }

.glossy-slider-btn .glossy-slider-phone {
  position: absolute;
  width: calc(26px * var(--gsb-s, 1)); height: calc(26px * var(--gsb-s, 1));
  opacity: 0;
  transform: translateX(calc(-40px * var(--gsb-s, 1))) scale(0.7);
  transition: opacity var(--ql-m-move, 400ms) ease var(--ql-m-fast, 160ms), transform calc(var(--ql-m-move, 400ms) * 1.5) var(--gsb-ease);
}
.glossy-slider-btn:hover .glossy-slider-phone,
.glossy-slider-btn:focus-visible .glossy-slider-phone,
.glossy-slider-btn.glossy-slider-open .glossy-slider-phone { opacity: 1; transform: translateX(0) scale(1); }

.glossy-slider-btn .glossy-slider-text {
  position: absolute;
  left: calc(122px * var(--gsb-s, 1));
  color: var(--gsb-ivory);
  font-size: calc(var(--ql-t-20, 1.25rem) * var(--gsb-s, 1));
  font-weight: 500;
  letter-spacing: -0.015em;
  white-space: nowrap;
  transition: opacity var(--ql-m-move, 400ms) ease, transform calc(var(--ql-m-move, 400ms) * 1.25) var(--gsb-ease);
  z-index: 1;
}
.glossy-slider-btn:hover .glossy-slider-text,
.glossy-slider-btn:focus-visible .glossy-slider-text,
.glossy-slider-btn.glossy-slider-open .glossy-slider-text { opacity: 0; transform: translateX(calc(-15px * var(--gsb-s, 1))); }

@media (prefers-reduced-motion: reduce) {
  .glossy-slider-btn *, .glossy-slider-btn .glossy-slider-slider { transition: none !important; }
}
`;
