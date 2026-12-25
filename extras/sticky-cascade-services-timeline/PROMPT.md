# Sticky Cascade Services Timeline

File: `extras/sticky-cascade-services-timeline/ServicesAboutPage.tsx`. React + TypeScript + `framer-motion`. CSS inside the file under `.sct`. Exports `ServicesDeck`, `AboutTimeline` and a default `ServicesAboutPage` that joins them.

## What it is
Part one: a pill badge, an intro line, then a stack of folder-tab cards. Each card sticks near the top of the screen as you scroll, a little lower than the one before, so the tabs cascade like papers in a file. Part two: a badge, two paragraphs that blur in word by word, and a vertical timeline whose dark line fills as you scroll.

Use it for a features page or a story page. Do not use it for more than about 5 cards or for content that needs side-by-side comparison.

## Props
| Prop | Default | Meaning |
|---|---|---|
| services | 4 items | `{ num, title, color, ink?, top, tags[], desc, seed }` |
| servicesBadge, servicesHeading | text | intro pill and line |
| aboutBadge, aboutParagraphs | text | about pill and two paragraphs |
| experience | 4 items | timeline rows `{ role, date, workplace, desc }` |
| container | none | ref of the scroll box if the page does not scroll the window |
| className, style | none | on the `main` element |

## Exact values
- Card: max width 1000px, `position: sticky`, `top` from the item (120, 150, 180, 210), z-index grows with index. Tab 240px wide, 16px 24px padding, top-left radius `--ql-r-4`; a skewed 80px mask (`skewX(50deg)`, origin bottom left, -16px margin) draws the slanted tab edge. Body radius `--ql-r-4` except top-left, padding 40px, gap 32px, shadow `--ql-lift`.
- Card colours: surface-1, surface-2, surface-3, and the last one is the ink (`--ql-accent`) with `--ql-on-accent` text. Tags: 11 size token, pill outline at 35% of the text colour.
- Art: 16:9 SVG drawn from a seed (ink gradient, one of four shapes, two rows of dots). Hover scales 1.05 with a spring (stiffness 300, damping 20).
- Card reveal: from y 100 and opacity 0 to rest, 800ms, ease `[.16,1,.3,1]`, once, viewport margin -100px.
- Blur text: each word from opacity 0, y 10, blur 10px to clear, spring (damping 20, stiffness 100), stagger 40ms, delay 100ms.
- Timeline: 800px max, line at left 19px, 2px wide. The faint line is 20% opacity; the dark line uses `scaleY` from `useScroll` on the timeline (offset start center to end center). Dots are 12px rings that go from 20% to full opacity in view. Row bodies fade up 20px.
- Under 768px: tabs go full width, the skew mask hides, cards stack in one column, timeline heads stack.

## Gotchas
- Sticky only works if no ancestor has `overflow: hidden` or `auto`. Use `overflow-x: clip` on the page wrapper, never `hidden`.
- With a scroll box, pass `container` to `useScroll`, or the timeline line will not move.
- Reduced motion: `useReducedMotion` turns off reveals, blur and hover scale, and the timeline line shows full.

Credit: adapted from Cue (cuedesign.space), MIT.
