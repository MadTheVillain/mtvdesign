"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * BlobCards: a display header over a horizontal row of testimonial cards. Hover (or tap) a card and it springs up
 * while a blurred 4-stop gradient blob rises from its bottom and keeps morphing (shape and tone drift). A small
 * toggle switches the blob tone (Ink / Stone / Up / Down). Follows the page theme (React 18/19 + TypeScript, no deps).
 */
import { useState, type CSSProperties, type ReactNode } from "react";

export type BlobCard = { quote: string; text: string; name: string; role: string; art?: number };
export type BlobTone = "ink" | "stone" | "up" | "down";
type Pal = [string, string, string, string];

export type BlobCardsProps = {
  title?: ReactNode;                     // header; wrap one word in <em> for the dim italic accent
  intro?: string;                        // right-aligned supporting text
  cards?: BlobCard[];
  palettes?: Partial<Record<BlobTone, Pal>>;      // 4 gradient stops per tone (any CSS colors)
  toneLabels?: Partial<Record<BlobTone, string>>;
  defaultTone?: BlobTone;                // "ink"
  initialHot?: number | null;            // card that starts raised (null = none)
  showToggles?: boolean;                 // true
  cardHeight?: number;                   // 420
  height?: number | string;              // section min height ("100vh")
  onToneChange?: (tone: BlobTone, stops: Pal) => void;
  onCardClick?: (card: BlobCard, index: number) => void;
  className?: string;
  style?: CSSProperties;
};

const T = "var(--ql-text, #111110)", S1 = "var(--ql-surface-1, #faf9f6)", S2 = "var(--ql-surface-2, #eeede8)", S3 = "var(--ql-surface-3, #e5e3dc)", UP = "var(--ql-up, #0b6e4d)", DN = "var(--ql-down, #b3261e)";
const mix = (a: string, p: number, b: string) => `color-mix(in srgb, ${a} ${p}%, ${b})`;
const PAL: Record<BlobTone, Pal> = {
  ink: [mix(T, 34, S1), mix(T, 16, S1), mix(T, 44, S1), mix(T, 24, S1)],
  stone: [S3, mix(T, 20, S2), S2, mix(T, 12, S3)],
  up: [mix(UP, 55, S1), mix(UP, 28, S1), mix(UP, 70, S1), mix(UP, 40, S1)],
  down: [mix(DN, 50, S1), mix(DN, 26, S1), mix(DN, 62, S1), mix(DN, 36, S1)],
};
const CARDS: BlobCard[] = [
  { quote: "The efficiency is simply unmatched.", text: "Our weekly review went from an hour to ten minutes. It is brilliant.", name: "Alex Mercer", role: "Product manager at Harbor Co", art: 1 },
  { quote: "A beautiful, seamless interface.", text: "Design meets function. It feels premium and easy to use.", name: "Sarah Jenkins", role: "Design lead at Pinewood", art: 2 },
  { quote: "Saved us hundreds of hours.", text: "Automation at its finest. We can finally focus on what matters.", name: "Marcus Thorne", role: "Founder at Brightfield", art: 3 },
  { quote: "Incredibly intuitive.", text: "It took no training. Everyone just knew how to use it.", name: "Elena Rostova", role: "Operations at Oak and Ash", art: 4 },
  { quote: "Unparalleled support.", text: "Whenever we had a question, the team was there to help.", name: "David Chen", role: "Founder at Lantern", art: 5 },
];

function Face({ seed }: { seed: number }) {
  const id = `blobc-av${seed}`;
  return (
    <svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--ql-surface-3, #e5e3dc)" /><stop offset="1" stopColor="var(--ql-surface-1, #faf9f6)" /></linearGradient></defs>
      <rect width="32" height="32" fill={`url(#${id})`} />
      <circle cx="16" cy={12 + (seed % 2)} r={5.5 + (seed % 3) * 0.5} fill="var(--ql-text-2, #4a4944)" />
      <ellipse cx="16" cy="31" rx={11 - (seed % 2) * 2} ry="9" fill="var(--ql-text-2, #4a4944)" />
    </svg>
  );
}

const CSS = `
.blobc-root, .blobc-root *, .blobc-root *::before, .blobc-root *::after { box-sizing: border-box; }
.blobc-root :where(h2, h3, p) { margin: 0; font-weight: 400; }
.blobc-root :where(button) { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.blobc-root { container-type: inline-size; container-name: blobc; width: 100%; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); background: var(--ql-bg, #f3f2ee); color: var(--ql-text, #111110); }
.blobc-root :focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.blobc-page { position: relative; min-height: inherit; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 84px 40px 60px; }
.blobc-tg { position: absolute; top: 20px; left: 50%; transform: translateX(-50%); display: flex; background: var(--ql-surface-2, #eeede8); padding: 3px; border-radius: var(--ql-r-pill, 999px); box-shadow: inset 0 0 0 1px var(--ql-hairline, rgba(17,17,16,.1)); z-index: 10; }
.blobc-tb { min-height: 44px; padding: 0 18px; border-radius: var(--ql-r-pill, 999px); color: var(--ql-text-3, #6d6b64); font-weight: 600; font-size: var(--ql-t-12, .75rem); transition: background var(--ql-m-fast, 160ms), color var(--ql-m-fast, 160ms); display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
.blobc-tb:hover { color: var(--ql-text, #111110); }
.blobc-tb.on { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.blobc-head { width: 100%; max-width: 1200px; display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 40px; gap: 40px; }
.blobc-h2 { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-weight: 500; font-size: var(--ql-t-40, 2.5rem); letter-spacing: -.045em; line-height: 1.05; flex: 1; color: var(--ql-text, #111110); }
.blobc-h2 em { font-style: normal; color: var(--ql-text-3, #6d6b64); }
.blobc-intro { font-size: var(--ql-t-14, .875rem); line-height: 1.6; max-width: 400px; color: var(--ql-text-2, #4a4944); text-align: right; }
.blobc-row { width: 100%; max-width: 1200px; display: flex; gap: 20px; overflow-x: auto; padding: 24px 4px 72px; margin-bottom: -32px; scrollbar-width: none; scroll-snap-type: x proximity; }
.blobc-row::-webkit-scrollbar { display: none; }
.blobc-card { min-width: 270px; flex: 1; scroll-snap-align: start; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-3, 16px); padding: 32px 24px; position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; cursor: pointer; text-align: left; box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); transition: transform calc(var(--ql-m-move, 400ms) * 1.2) cubic-bezier(.34,1.56,.64,1), box-shadow var(--ql-m-move, 400ms) ease; }
.blobc-card:hover, .blobc-card.hot { transform: scale(1.05) translateY(-10px); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
.blobc-grad { position: absolute; bottom: -60px; left: -40px; right: -40px; height: 65%; background: linear-gradient(120deg, var(--c1), var(--c2), var(--c3), var(--c4)); background-size: 250% 250%; background-position: 0% 50%; border-radius: 40% 60% 70% 30% / 40% 50% 60% 50%; filter: blur(25px); opacity: 0; transform: translateY(60px); transition: opacity calc(var(--ql-m-move, 400ms) * 1.25) ease, transform calc(var(--ql-m-move, 400ms) * 1.5) cubic-bezier(.2,.8,.2,1); z-index: 1; pointer-events: none; }
.blobc-card:hover .blobc-grad, .blobc-card.hot .blobc-grad { opacity: 1; transform: translateY(0); animation: blobc-morph 3s ease-in-out infinite alternate; }
@keyframes blobc-morph {
  0% { border-radius: 40% 60% 70% 30% / 40% 50% 60% 50%; background-position: 0% 50%; }
  50% { border-radius: 70% 30% 50% 50% / 30% 40% 70% 60%; background-position: 100% 50%; }
  100% { border-radius: 30% 70% 40% 60% / 60% 30% 50% 70%; background-position: 0% 50%; }
}
.blobc-cc, .blobc-prof { position: relative; z-index: 2; }
.blobc-h3 { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-weight: 500; font-size: var(--ql-t-20, 1.25rem); letter-spacing: -.03em; line-height: 1.25; margin-bottom: 14px; color: var(--ql-text, #111110); }
.blobc-desc { font-size: var(--ql-t-13, .8125rem); line-height: 1.6; color: var(--ql-text-2, #4a4944); }
.blobc-prof { display: flex; align-items: center; gap: 12px; margin-top: auto; }
.blobc-av { width: 36px; height: 36px; border-radius: 50%; overflow: hidden; flex: none; box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.blobc-pi { display: flex; flex-direction: column; }
.blobc-pn { font-weight: 600; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text, #111110); }
.blobc-pr { font-size: var(--ql-t-11, .6875rem); color: var(--ql-text-2, #4a4944); }
@container blobc (max-width: 900px) {
  .blobc-head { flex-direction: column; align-items: flex-start; gap: 16px; }
  .blobc-intro { text-align: left; }
  .blobc-page { justify-content: flex-start; }
}
@container blobc (max-width: 640px) {
  .blobc-page { padding: 84px 20px 40px; }
  .blobc-h2 { font-size: var(--ql-t-28, 1.75rem); }
  .blobc-card { min-width: 240px; padding: 24px 20px; }
  .blobc-grad { filter: blur(18px); }
  .blobc-tg { max-width: calc(100% - 24px); }
  .blobc-tb { padding: 0 12px; }
}
@media (hover: none) { .blobc-card:active .blobc-grad { opacity: 1; transform: translateY(0); animation: blobc-morph 3s ease-in-out infinite alternate; } }
@media (prefers-reduced-motion: reduce) {
  .blobc-card, .blobc-grad, .blobc-tb { transition: background-color .2s ease, color .2s ease; }
  .blobc-card:hover .blobc-grad, .blobc-card.hot .blobc-grad { animation: none; opacity: 1; transform: translateY(0); }
  .blobc-card:hover, .blobc-card.hot { transform: none; }
}
`;

export default function BlobCards({
  title = <>Why top teams <em>choose</em> us?</>,
  intro = "From fast-growing startups to established companies, see how people review, plan and share their work every day.",
  cards = CARDS,
  palettes,
  toneLabels,
  defaultTone = "ink",
  initialHot = null,
  showToggles = true,
  cardHeight = 420,
  height = "100vh",
  onToneChange, onCardClick,
  className, style,
}: BlobCardsProps) {
  const P = { ...PAL, ...palettes };
  const TL = { ink: "Ink", stone: "Stone", up: "Up", down: "Down", ...toneLabels };
  const [tone, setTone] = useState<BlobTone>(defaultTone);
  const [hot, setHot] = useState<number | null>(initialHot);
  const stops = P[tone];
  const pickTone = (t: BlobTone) => { setTone(t); onToneChange?.(t, P[t]); };
  const press = (c: BlobCard, i: number) => { setHot((h) => (h === i ? null : i)); onCardClick?.(c, i); };
  const vars = { "--c1": stops[0], "--c2": stops[1], "--c3": stops[2], "--c4": stops[3], minHeight: height } as CSSProperties;

  return (
    <div className={`blobc-root${className ? " " + className : ""}`} style={{ ...vars, ...style }}>
      <style>{CSS}</style>
      <div className="blobc-page">
        {showToggles && (
          <div className="blobc-tg" role="group" aria-label="Blob tone">
            {(["ink", "stone", "up", "down"] as const).map((t) => <button key={t} type="button" aria-pressed={tone === t} className={`blobc-tb${tone === t ? " on" : ""}`} onClick={() => pickTone(t)}>{TL[t]}</button>)}
          </div>
        )}
        <div className="blobc-head">
          <h2 className="blobc-h2">{title}</h2>
          <p className="blobc-intro">{intro}</p>
        </div>
        <div className="blobc-row">
          {cards.map((c, i) => (
            <div key={i} role="button" tabIndex={0} aria-pressed={hot === i} className={`blobc-card${hot === i ? " hot" : ""}`} style={{ height: cardHeight }}
              onClick={() => press(c, i)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(c, i); } }}>
              <div className="blobc-grad" />
              <div className="blobc-cc"><h3 className="blobc-h3">{c.quote}</h3><p className="blobc-desc">{c.text}</p></div>
              <div className="blobc-prof">
                <div className="blobc-av"><Face seed={c.art ?? i + 1} /></div>
                <div className="blobc-pi"><span className="blobc-pn">{c.name}</span><span className="blobc-pr">{c.role}</span></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Demo() {
  return <BlobCards initialHot={1} />;
}
