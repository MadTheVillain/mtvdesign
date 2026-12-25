# BentoGrid

File: `components/bento-grid/BentoGrid.tsx` (default export `BentoGrid`, named `Demo`, helper `fmtR`). CSS prefix: `qlbg-`. No dependencies (the Cue original used gsap; this one uses CSS transitions and an IntersectionObserver).

## What it is
A heading and a four tile bento grid for a weekly snapshot: net result in R with a drawn cumulative chart (2x2), a journaling streak with a dot calendar, rules followed as a ring, and a lesson tile with generated art and a progress bar. Tiles rise in when the grid scrolls into view.

## When to use
Dashboards, landing sections and summaries that mix a number, a chart, a streak and one call to action.

## When not to use
Dense data tables, or more than about six tiles. It is a snapshot, not a report.

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| eyebrow | string | "Weekly snapshot" | Pill above the title |
| title | string | "Your week, at a glance" | Display heading |
| subtitle | string | demo sentence | Line under the heading |
| sessions | number[] | 12 demo values | Result of each session in R. Net, green count and chart come from it |
| days | boolean[] | 14 demo days | Journaled or not, oldest first. Streak = run at the end |
| rules | {followed,total} | {18,20} | Ring value |
| lesson | {step,of,title,body,cta?} | demo lesson | Lesson tile |
| onLessonOpen | () => void | none | Button pressed |
| className, style | | | Passed to the root |

## Exact values
- Root max width 1040 px. Grid: 4 columns, gap 16 px, rows min 210 px. Chart tile spans 2 columns and 2 rows, lesson spans 2 columns. Under 860 px: 2 columns; under 520 px: 1 column.
- Tiles: radius `--ql-r-4`, bg `--ql-surface-1`, shadow `--ql-ring` plus `--ql-lift`, padding 24 px.
- Big number: `--ql-font-display`, `--ql-t-40` (chart tile `--ql-t-56`), letter-spacing -0.02em. Labels: 11 px caps, 0.08em tracking.
- Chart: SVG `viewBox 0 0 100 100`, `preserveAspectRatio="none"`, strokes use `vector-effect: non-scaling-stroke` (2.5 px). Y scale includes zero, dashed zero line. The end dot is an HTML element placed by percent.
- Reveal: tile opacity 0 and translateY(28px) to rest, 700 ms cubic-bezier(.22,1,.36,1), delay `index * 110 ms`. Chart wipe: `clip-path: inset(-10px 100% -10px -10px)` to none, 1300 ms after 300 ms. Ring: stroke-dasharray `0 100` to `pct 100` (pathLength 100), 1100 ms. Progress bar: scaleX 0 to 1, 1000 ms. Streak dots pop with a 40 ms stagger.
- Tokens: surface-1, text, text-2, text-3, hairline-strong, ring, lift, accent, on-accent, up, focus, r-3, r-4, r-pill, t-11..t-56.

## States
- Net color: `--ql-up` when positive, `--ql-down` when negative, plain text at 0. Zero shows `0R`, never `-0R`.
- Button: hover opacity .88, active scale .97, focus outline 2 px `--ql-focus`, min height 44 px.
- Empty `sessions` renders no line and no dot; the number shows `0R`.
- Reduced motion: everything is visible at once, no transitions.

## How to rebuild it
1. Compute everything from the data: running sum for the chart, net = last value, green = count above 0, streak = trailing true values.
2. Add the hidden start state only after mount (a `ready` class). Without JS or IntersectionObserver the grid stays fully visible.
3. One IntersectionObserver on the root (threshold .15) sets an `in` class once, then disconnects.
4. Every animation is a CSS transition keyed to the `in` class, with delays from a `--i` custom property per tile.
5. The chart is wiped with clip-path instead of a dash trick, because non-scaling strokes break dash lengths.
6. The ring uses `pathLength="100"` so the dash length equals the percentage.
