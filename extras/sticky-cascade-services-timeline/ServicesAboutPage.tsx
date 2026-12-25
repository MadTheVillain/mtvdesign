// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * Services Deck (Sticky Cascade) + About Timeline
 *
 * Deps:  npm i framer-motion
 *
 * Usage:
 *   import ServicesAboutPage from './ServicesAboutPage';
 *   <ServicesAboutPage />
 *
 * Or use pieces independently:
 *   <ServicesDeck items={...} />
 *   <AboutTimeline paragraphs={...} experience={...} />
 *
 * If the page scrolls inside a box (not the window), pass that box as `container` (a ref) so the timeline line follows it.
 * The card art is drawn in code from a seed, so there are no pictures.
 */

import React, { useRef, type CSSProperties, type RefObject } from 'react';
import { motion, useScroll, useTransform, useReducedMotion, type Variants } from 'framer-motion';

/* === Types ================================================ */
export interface ServiceItem {
  num: string;
  title: string;
  color: string;        // card colour: any CSS colour, tokens work
  ink?: string;         // text colour on that card (default: --ql-text)
  top: number;          // sticky offset in px
  tags: string[];
  desc: string;
  seed: number;         // picks the generated art
}
export interface ExperienceItem {
  role: string;
  date: string;
  workplace: string;
  desc: string;
}

export type ServicesAboutPageProps = {
  services?: ServiceItem[];             // the sticky stacked cards
  servicesBadge?: string;               // pill above the services intro
  servicesHeading?: string;             // intro line above the cards
  aboutBadge?: string;                  // pill above the about text
  aboutParagraphs?: [string, string];   // the two blur-in about paragraphs
  experience?: ExperienceItem[];        // timeline rows
  container?: RefObject<HTMLElement | null>; // scroll box, if the page does not scroll the window
  className?: string;
  style?: CSSProperties;
};

/* === Defaults ============================================= */
const S1 = 'var(--ql-surface-1, #faf9f6)', S2 = 'var(--ql-surface-2, #eeede8)', S3 = 'var(--ql-surface-3, #e5e3dc)';
const DEFAULT_SERVICES: ServiceItem[] = [
  { num: '01', title: 'Capture fast.', color: S1, top: 120, seed: 1,
    tags: ['Entries', 'Tags', 'Notes', 'Imports'],
    desc: 'Write an entry in seconds, tag it, and move on. Keep the record plain and honest so your future self can read it without any guesswork.' },
  { num: '02', title: 'Review calmly.', color: S2, top: 150, seed: 2,
    tags: ['Daily', 'Weekly', 'Review', 'Prompts'],
    desc: 'Short review pages ask the same few questions every day and every week. The answers pile up into a clear picture over time.' },
  { num: '03', title: 'See the pattern.', color: S3, top: 180, seed: 3,
    tags: ['Charts', 'Filters', 'Trends', 'Export'],
    desc: 'Filter by tag, by week or by idea and watch the shape of your habits appear. Export any view when you want to look at it somewhere else.' },
  { num: '04', title: 'Keep it yours.', color: 'var(--ql-accent, #111110)', ink: 'var(--ql-on-accent, #faf9f6)', top: 210, seed: 4,
    tags: ['Private', 'Offline', 'Backups', 'Open'],
    desc: 'Your journal is private by default, works offline, and exports to plain files. Nothing is locked in and nothing is shared unless you say so.' },
];

const DEFAULT_EXPERIENCE: ExperienceItem[] = [
  { role: 'Public release', date: '2026 - Present', workplace: 'Opening the doors',
    desc: 'The journal opens to everyone, with review pages, filters and plain-file export ready from the first day.' },
  { role: 'Private beta', date: '2025 - 2026', workplace: 'Learning from real weeks',
    desc: 'A small group used it every day. We trimmed the screens, sped up capture and made the review questions shorter.' },
  { role: 'First prototype', date: '2025', workplace: 'Making it work',
    desc: 'A single page with entries and tags, built to see if a quiet tool would actually get used.' },
  { role: 'The idea', date: '2024', workplace: 'Where it started',
    desc: 'Notes on paper, spreadsheets and half-finished apps led to one question: what is the calmest way to keep a record?' },
];

const EASE_HERO = [0.16, 1, 0.3, 1] as const;

const cardReveal: Variants = {
  hidden: { y: 100, opacity: 0 },
  visible: { y: 0, opacity: 1, transition: { duration: 0.8, ease: EASE_HERO } },
};

/* === Generated art ======================================== */
const ink = (p: number) => `color-mix(in srgb, var(--ql-text, #111110) ${p}%, var(--ql-surface-2, #eeede8))`;
function Art({ seed }: { seed: number }) {
  const id = `sct-g${seed}`, k = seed % 4, a = 20 + seed * 57;
  const light = 'var(--ql-surface-1, #faf9f6)';
  return (
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} gradientTransform={`rotate(${a})`}>
          <stop offset="0" style={{ stopColor: ink(8 + seed * 4) }} />
          <stop offset="1" style={{ stopColor: ink(55 + seed * 6) }} />
        </linearGradient>
      </defs>
      <rect width="160" height="90" fill={`url(#${id})`} />
      {k === 0 && <><circle cx="60" cy="46" r="30" style={{ fill: light, opacity: 0.92 }} /><circle cx="112" cy="46" r="20" style={{ fill: 'none', stroke: light, strokeWidth: 6, opacity: 0.8 }} /></>}
      {k === 1 && [0, 1, 2, 3].map((i) => <path key={i} d={`M-10 ${30 + i * 16} Q 40 ${6 + i * 16} 80 ${36 + i * 12} T 170 ${26 + i * 16}`} fill="none" strokeWidth={6 - i} style={{ stroke: light, opacity: 0.9 - i * 0.18 }} />)}
      {k === 2 && [0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={20 + i * 22} y={70 - (14 + ((i * 37) % 40))} width="14" height={14 + ((i * 37) % 40)} rx="5" style={{ fill: light, opacity: 0.9 }} />)}
      {k === 3 && <><rect x="40" y="18" width="46" height="54" rx="14" transform="rotate(-10 63 45)" style={{ fill: light, opacity: 0.92 }} /><rect x="76" y="30" width="44" height="46" rx="12" transform="rotate(8 98 53)" style={{ fill: ink(86) }} /></>}
      {Array.from({ length: 24 }, (_, i) => <circle key={i} cx={8 + (i % 12) * 13.5} cy={i < 12 ? 8 : 82} r="1" style={{ fill: light, opacity: 0.5 }} />)}
    </svg>
  );
}

/* === ServiceCard ========================================== */
function ServiceCard({ data, index, reduce }: { data: ServiceItem; index: number; reduce: boolean }) {
  return (
    <motion.div
      className="sct-card"
      style={{ top: data.top, zIndex: index + 1, ['--sct-c' as string]: data.color, ['--sct-ink' as string]: data.ink || 'var(--ql-text, #111110)' } as CSSProperties}
      variants={cardReveal}
      initial={reduce ? false : 'hidden'}
      whileInView="visible"
      viewport={{ once: true, margin: '-100px' }}
    >
      <div className="sct-head">
        <div className="sct-tab">
          <span className="sct-num">{data.num}</span>
          <span className="sct-title">{data.title}</span>
        </div>
        <div className="sct-skew" />
      </div>

      <div className="sct-body">
        <div className="sct-left">
          <div className="sct-tags">
            {data.tags.map((t) => <span key={t} className="sct-tag">{t}</span>)}
          </div>
          <p className="sct-desc">{data.desc}</p>
        </div>
        <div className="sct-right">
          <motion.div
            className="sct-art"
            role="img"
            aria-label={data.title}
            whileHover={reduce ? undefined : { scale: 1.05, transition: { type: 'spring', stiffness: 300, damping: 20 } }}
          >
            <Art seed={data.seed} />
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

/* === ServicesDeck ========================================= */
const DEFAULT_SERVICES_HEADING = 'A calm journal in four steps. Capture fast, review calmly, see the pattern, and keep everything yours.';

export function ServicesDeck({
  items = DEFAULT_SERVICES,
  badge = 'FEATURES',
  heading = DEFAULT_SERVICES_HEADING,
}: { items?: ServiceItem[]; badge?: string; heading?: string }) {
  const reduce = !!useReducedMotion();
  return (
    <section className="sct-services">
      <div className="sct-intro">
        <div className="sct-badge">{badge}</div>
        <h4 className="sct-intro-h">{heading}</h4>
      </div>
      <div className="sct-stack">
        {items.map((s, i) => <ServiceCard key={s.num} data={s} index={i} reduce={reduce} />)}
      </div>
    </section>
  );
}

/* === BlurText ============================================= */
function BlurText({ text, className, reduce }: { text: string; className?: string; reduce: boolean }) {
  const words = text.split(' ');
  const container: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.04, delayChildren: 0.1 } },
  };
  const child: Variants = {
    hidden: { opacity: 0, y: 10, filter: 'blur(10px)', transition: { type: 'spring', damping: 20, stiffness: 100 } },
    visible: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { type: 'spring', damping: 20, stiffness: 100 } },
  };
  return (
    <motion.div
      className={'sct-blur ' + (className || '')}
      variants={container}
      initial={reduce ? false : 'hidden'}
      whileInView="visible"
      viewport={{ once: true, margin: '-50px' }}
    >
      {words.map((w, i) => (
        <motion.span key={i} variants={child} style={{ marginRight: '0.25em' }}>{w}</motion.span>
      ))}
    </motion.div>
  );
}

/* === ExperienceRow ======================================== */
function ExperienceRow({ data, isLast, reduce }: { data: ExperienceItem; isLast: boolean; reduce: boolean }) {
  return (
    <div className="sct-row">
      <div className="sct-dotcol">
        <motion.div
          initial={reduce ? false : { opacity: 0.2 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: false, margin: '-150px' }}
          transition={{ duration: 0.4 }}
          className="sct-dot"
        />
      </div>
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-50px' }}
        transition={{ duration: 0.6, ease: 'easeOut', delay: 0.1 }}
        className={'sct-rowbody' + (isLast ? ' last' : '')}
      >
        <div className="sct-rowhead">
          <h5 className="sct-role">{data.role}</h5>
          <p className="sct-date">{data.date}</p>
        </div>
        <p className="sct-work">{data.workplace}</p>
        <p className="sct-rdesc">{data.desc}</p>
      </motion.div>
    </div>
  );
}

/* === AboutTimeline ======================================== */
export function AboutTimeline({
  paragraphs = [
    'We are a small team who believe a good tool should feel quiet. With a love of plain type and careful motion, we build screens that feel both intentional and calm.',
    'Whether it is tightening a review page, smoothing a small transition, or trimming a setting nobody used, our goal is always the same: help you keep a clear record.',
  ],
  experience = DEFAULT_EXPERIENCE,
  badge = 'ABOUT',
  container,
}: {
  paragraphs?: [string, string];
  experience?: ExperienceItem[];
  badge?: string;
  container?: RefObject<HTMLElement | null>;
}) {
  const reduce = !!useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ ...(container ? { container } : null), target: containerRef, offset: ['start center', 'end center'] });
  const scaleY = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section className="sct-about">
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="sct-badge"
      >
        {badge}
      </motion.div>

      <div className="sct-paras">
        <BlurText text={paragraphs[0]} className="sct-p1" reduce={reduce} />
        <BlurText text={paragraphs[1]} className="sct-p2" reduce={reduce} />
      </div>

      <div ref={containerRef} className="sct-timeline">
        <div className="sct-line" />
        <motion.div style={{ scaleY: reduce ? 1 : scaleY, transformOrigin: 'top' }} className="sct-line sct-line-on" />
        {experience.map((item, i) => (
          <ExperienceRow key={i} data={item} isLast={i === experience.length - 1} reduce={reduce} />
        ))}
      </div>
    </section>
  );
}

/* === Wrapper ============================================== */
export default function ServicesAboutPage({
  services = DEFAULT_SERVICES,
  servicesBadge,
  servicesHeading,
  aboutBadge,
  aboutParagraphs,
  experience = DEFAULT_EXPERIENCE,
  container,
  className,
  style,
}: ServicesAboutPageProps = {}) {
  return (
    <main className={'sct' + (className ? ` ${className}` : '')} style={style}>
      <style>{CSS}</style>
      <ServicesDeck items={services} badge={servicesBadge} heading={servicesHeading} />
      <AboutTimeline paragraphs={aboutParagraphs} experience={experience} badge={aboutBadge} container={container} />
    </main>
  );
}

/* === Demo: a scroll box, scrolled so the cascade shows ===== */
export function Demo() {
  const box = useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => { if (box.current) box.current.scrollTop = 620; }, []);
  return (
    <div ref={box} className="sct-demo-box" style={{ height: '100vh', overflowY: 'auto', scrollbarWidth: 'none' }}>
      <ServicesAboutPage container={box} />
    </div>
  );
}

const CSS = `
.sct, .sct *, .sct *::before, .sct *::after { box-sizing: border-box; }
.sct { background: var(--ql-bg, #f3f2ee); color: var(--ql-text, #111110); font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; overflow-x: clip; min-height: 100%; }
.sct-demo-box::-webkit-scrollbar { display: none; }
.sct h4, .sct h5, .sct p { margin: 0; }

.sct-badge { font-size: var(--ql-t-12, .75rem); font-weight: 500; color: var(--ql-text-2, #4a4944); border: 1px solid var(--ql-hairline-strong, rgba(17,17,16,.22)); padding: 10px 16px; border-radius: var(--ql-r-pill, 999px); text-transform: uppercase; letter-spacing: .08em; background: var(--ql-surface-1, #faf9f6); }

.sct-services { padding: 96px 16px 0; width: 100%; display: flex; flex-direction: column; align-items: center; gap: 64px; }
.sct-intro { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 24px; position: relative; z-index: 10; }
.sct-intro-h { font-family: var(--ql-font-display, inherit); font-size: var(--ql-t-20, 1.25rem); font-weight: 500; max-width: 700px; line-height: 1.35; letter-spacing: -.01em; }
.sct-stack { width: 100%; display: flex; flex-direction: column; position: relative; padding-bottom: 200px; }

.sct-card { width: 100%; max-width: 1000px; margin: 0 auto; position: sticky; color: var(--sct-ink); }
.sct-head { display: flex; }
.sct-tab { display: flex; align-items: center; gap: 16px; padding: 16px 24px; border-top-left-radius: var(--ql-r-4, 24px); position: relative; z-index: 10; width: 240px; background: var(--sct-c); }
.sct-num { font-size: var(--ql-t-16, 1rem); font-weight: 500; font-variant-numeric: tabular-nums; opacity: .7; }
.sct-title { font-family: var(--ql-font-display, inherit); font-size: var(--ql-t-20, 1.25rem); font-weight: 500; letter-spacing: -.02em; white-space: nowrap; }
.sct-skew { width: 80px; position: relative; overflow: hidden; margin-left: -16px; z-index: 0; }
.sct-skew::before { content: ""; position: absolute; inset: 0; border-top-right-radius: var(--ql-r-4, 24px); transform-origin: bottom left; transform: skewX(50deg); background: var(--sct-c); }
.sct-body { display: flex; flex-direction: row; gap: 32px; padding: 40px; border-top-right-radius: var(--ql-r-4, 24px); border-bottom-left-radius: var(--ql-r-4, 24px); border-bottom-right-radius: var(--ql-r-4, 24px); background: var(--sct-c); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
.sct-left { width: 50%; display: flex; flex-direction: column; gap: 28px; justify-content: center; }
.sct-right { width: 50%; }
.sct-tags { display: flex; flex-wrap: wrap; gap: 8px; }
.sct-tag { font-size: var(--ql-t-11, .6875rem); font-weight: 500; border: 1px solid color-mix(in srgb, var(--sct-ink) 35%, transparent); padding: 4px 12px; border-radius: var(--ql-r-pill, 999px); text-transform: uppercase; letter-spacing: .06em; opacity: .85; }
.sct-desc { font-size: var(--ql-t-14, .875rem); line-height: 1.65; max-width: 90%; opacity: .92; }
.sct-art { width: 100%; aspect-ratio: 16 / 9; border-radius: var(--ql-r-2, 12px); overflow: hidden; background: var(--ql-surface-2, #eeede8); }
.sct-art svg { display: block; }

.sct-about { padding: 96px 24px; width: 100%; min-height: 100vh; display: flex; flex-direction: column; align-items: center; gap: 64px; }
.sct-paras { max-width: 800px; display: flex; flex-direction: column; gap: 32px; text-align: center; text-wrap: balance; margin: 0 auto; }
.sct-blur { display: flex; flex-wrap: wrap; justify-content: center; font-family: var(--ql-font-display, inherit); letter-spacing: -.02em; line-height: 1.4; }
.sct-p1 { font-size: var(--ql-t-28, 1.75rem); color: var(--ql-text, #111110); }
.sct-p2 { font-size: var(--ql-t-20, 1.25rem); color: var(--ql-text-3, #6d6b64); }
.sct-timeline { display: flex; flex-direction: column; width: 100%; max-width: 800px; margin-top: 64px; position: relative; }
.sct-line { position: absolute; left: 19px; top: 14px; bottom: 10px; width: 2px; background: var(--ql-text, #111110); opacity: .2; z-index: 0; }
.sct-line-on { opacity: 1; z-index: 10; }
.sct-row { display: flex; flex-direction: row; gap: 48px; width: 100%; position: relative; z-index: 10; }
.sct-dotcol { width: 40px; display: flex; flex-direction: column; align-items: center; flex-shrink: 0; margin-top: 8px; position: relative; }
.sct-dot { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--ql-text, #111110); background: var(--ql-bg, #f3f2ee); z-index: 20; }
.sct-rowbody { display: flex; flex-direction: column; gap: 16px; width: 100%; padding-bottom: 64px; }
.sct-rowbody.last { padding-bottom: 0; }
.sct-rowhead { display: flex; flex-direction: row; justify-content: space-between; align-items: center; gap: 8px; }
.sct-role { font-family: var(--ql-font-display, inherit); font-size: var(--ql-t-20, 1.25rem); font-weight: 600; letter-spacing: -.02em; }
.sct-date { font-size: var(--ql-t-14, .875rem); color: var(--ql-text-3, #6d6b64); white-space: nowrap; }
.sct-work { font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); text-transform: uppercase; letter-spacing: .12em; }
.sct-rdesc { font-size: var(--ql-t-16, 1rem); color: var(--ql-text-2, #4a4944); line-height: 1.6; max-width: 600px; }

@media (max-width: 767px) {
  .sct-tab { width: 100%; max-width: 280px; padding: 14px 18px; gap: 12px; }
  .sct-title { white-space: normal; }
  .sct-skew { display: none; }
  .sct-body { flex-direction: column; padding: 24px; border-top-right-radius: var(--ql-r-4, 24px); }
  .sct-left, .sct-right { width: 100%; }
  .sct-desc { max-width: 100%; }
  .sct-row { gap: 20px; }
  .sct-rowhead { flex-direction: column; align-items: flex-start; }
  .sct-p1 { font-size: var(--ql-t-20, 1.25rem); }
  .sct-p2 { font-size: var(--ql-t-16, 1rem); }
}
@media (prefers-reduced-motion: reduce) {
  .sct *, .sct *::before, .sct *::after { animation: none !important; transition: none !important; filter: none !important; }
}
`;
