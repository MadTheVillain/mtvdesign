# FeatureGrid

File: `components/feature-grid-showcase/FeatureGrid.tsx` (default export `FeatureGrid`, named export `Demo`). CSS prefix: `qlfg-`. No dependencies.

## What it is
A landing section: a big two line headline on the left, a short paragraph and a pill button on the right, then three cards. Each card has a small label, a title, a live mini mockup and two check bullets. The headline lines rise out of a mask, the rest fades up in a stagger.

## When to use
A product or feature overview on a landing page, an "about the method" block, a settings welcome page.

## When not to use
For long feature lists (use a plain list), for data tables, or where motion on load is unwanted for every visit.

## Props
| name | type | default | meaning |
|---|---|---|---|
| titleLines | string[] | two lines | headline, one entry per line, each reveals in turn |
| description | string | demo copy | paragraph beside the headline |
| ctaLabel | string | "Start a plan" | button text |
| onCtaClick | () => void | none | button handler |
| cards | {label,title,bullets[]}[] | three demo cards | text of the three cards, mockups stay in order |
| mock | Partial<FeatureGridMock> | demo data | content of the mockups: checklist title and target percent, tags, setup name, stat value, bar heights, streak, two events |
| className, style | | | on the root section |

## Exact values
- Root: max width 1180px, padding 24px (16px under 640px). Font `var(--ql-font)`.
- Headline: `clamp(2rem, 4.4vw, 3.5rem)`, weight 500, line height 1.08, letter spacing -0.03em.
- Cards: height 460px (min 400px, auto height under 640px), padding 24px 24px 28px, radius `--ql-r-4`, fill `--ql-surface-1`, shadow `--ql-ring` plus a 1px soft shadow. Grid gap 20px.
- Panels inside cards: fill `--ql-surface-2`, radius `--ql-r-3`, `--ql-ring` plus a soft drop shadow made with color-mix of `--ql-text`.
- Bullets: `--ql-t-13`, color `--ql-text-2`, 14px check icon, 2.5 stroke.
- Streak pill: fill `--ql-accent`, text `--ql-on-accent`, shadow `--ql-lift`.
- Stat value uses `--ql-up`. Event icons use `--ql-up-wash` and `--ql-up`.
- Breakpoints: under 1024px two columns, third card spans both; under 640px one column, events lose their offset.

## Motion
- Headline line: `qlfgMask` 1.2s `cubic-bezier(.16,1,.3,1)`, translateY(115%) rotate(2deg) to none, 0.12s delay per line. The line wrapper has overflow hidden.
- Description 0.25s, button 0.35s, cards 0.45s / 0.55s / 0.65s: `qlfgUp` 1s `cubic-bezier(.22,1,.36,1)`, translateY(24px) to none.
- Progress bar: a requestAnimationFrame loop starts 900ms after mount, runs 1500ms, cubic ease out, and sets both the width and the number from one `percent` state, so they always agree.
- Thumb pulse: a 1.6s infinite expanding ring.
- Button: hover lifts 1px, active scales to 0.97 (150ms).

## States
- Hover: button only. Focus: button shows `outline: 2px solid var(--ql-focus)`, offset 2px.
- Reduced motion: all entry animations off, elements fully visible, the bar jumps to its target.
- Progress bar has `role="progressbar"` with min, max and now. The decorative blurred ghost card is `aria-hidden`.

## How to rebuild in another stack
1. Render the header and a 3 column grid. Each card is a flex column: head, a flex-1 visual area, a bullet list.
2. Wrap each headline line in an `overflow: hidden` box and animate the inner span from below with a short rotate.
3. Give the desc, button and cards one fade-up keyframe with growing delays, `opacity: 0` before it starts and `forwards` fill.
4. For the bar, drive one number from a timed ease and bind it to the label and to the width. Do not run a separate CSS animation for the width.
5. Mockups are plain elements: a blurred ghost card behind a wide panel, pill tags above a stat panel, and three stacked rows with small x offsets.
