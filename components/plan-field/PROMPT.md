# Plan Field

## What it is
A canvas background of a faint dot grid and a slow price line made of dots that drifts sideways. It sits behind a card and never over text. The ink is the color the parent hands down (the root sets no color of its own, the canvas inherits it), so set `color` on a parent. If the computed color is empty it falls back to `--ql-text`.

## When to use it
- Behind one calm card on a planning or onboarding screen.
- When you want a hint of market without a real chart.

## When not to use it
- Behind dense data or long text. The line is decoration only.
- As a real chart. The wave is made up.

## Where the file is
`components/plan-field/PlanField.tsx`. Copy that one file. Tokens are in `tokens/tokens.css`.

## Props
| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| speed | number | 1 | Drift speed multiplier. 1 is about 9 px a second |
| gap | number | 13 | Space between dots in px (min 6) |
| fast | boolean | false | Double speed, easing back over about 1 s |
| className | string | none | Extra class on the root |
| children | ReactNode | none | Content layered above the field |

## Exact values
- Root: relative, overflow hidden, radius `--ql-r-4` 24px, `--ql-bg`, `--ql-ring`. Canvas fills it, pointer-events none, aria-hidden.
- Grid dots: radius 0.8 px, alpha 0.07. Line dots: radius 1.1 to 1.8 px by closeness, alpha up to 0.62, 12 alpha levels (step 0.06), one fill per level.
- Line: `0.52 + 0.17 sin(.0042x) + 0.09 sin(.0113x + 1.7) + 0.045 sin(.029x + .6)` of the height, shifted by time x 9 px.
- Dots near the line: 36 px above, 60 px below (a faint tail under it). The dot buffer is sized from the width and gap (columns times dots per column), so no part of the line is ever dropped.
- Frame cap 30 fps, pixel ratio at most 2, time step at most 0.1 s.
- `fast` eases the rate from 1 to 2 with `k += (target - k) * min(1, dt / 1000)`.

## States
- Moving: default.
- Still: reduced motion draws one frame and stops.
- Paused: tab hidden or canvas offscreen (IntersectionObserver) stops the loop.
- Theme: a MutationObserver on the parents (data-theme, class, style) redraws in the new ink.
- Resize: ResizeObserver resizes the canvas and redraws.

## Rules to rebuild it in another stack
- Colors come from the parent text color and the --ql- tokens, always with a fallback.
- Draw with one canvas and no library. Batch dots into a few alpha levels, one path each.
- Honor `prefers-reduced-motion` in JS (matchMedia) and show a still frame.
- Never place it over text. Content sits in a layer above with its own surface.
