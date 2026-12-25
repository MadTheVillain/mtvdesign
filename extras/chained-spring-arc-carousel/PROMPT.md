# Arc Carousel

File: `extras/chained-spring-arc-carousel/ArcCarousel.tsx` (React + TypeScript, no dependencies).

## What it is
A fanned wheel of portrait cards standing on a big arch. The card on top sits at the centre; the others fan out at 16deg steps. A large number and name sit above it. Cards are chained springs: the last card leads, each other card chases the one after it, so the wheel trails and settles.

## Use it for
Browsing a small set of visual items (collections, looks, templates). Not for long lists (keep to about 4 to 12 cards) or text-heavy cards.

## Moving
Click a card (it swings to the top), drag or swipe sideways (one card per 70px), arrow buttons, arrow keys, Home and End, wheel or trackpad over it (one card per 380ms). Enter fires `onSelect`. Hover lifts a card 40px.

## Props
| Prop | Type | Default |
|---|---|---|
| count | number | 10 (ignored when labels is given) |
| labels | string[] | Arc, Dune, Grid, Wave, ... |
| renderCard | (index) => ReactNode | generated SVG art (`Art`, exported) |
| initialIndex | number | 4 |
| gapAngle | number | 16 |
| stiffness / damping | number | 0.2 / 0.4 |
| radius | number | 800 (560 when the box is under 900px) |
| height | number or string | "100vh" |
| showControls, wheel, animateIn | boolean | true |
| onChange(index), onSelect(index) | callbacks | none |

## Exact values
- Card 220x340 (160x240 when narrow), radius `--ql-r-2`, hairline outline, soft layered shadow.
- Card transform: `rotate(angle) translateY(-R)` around a pivot placed at `bottom: -0.75 * R`. z-index = n minus distance from the active card.
- Arch: width 2R, height R, `border-radius: 50% 50% 0 0`, fill `--ql-surface-3`.
- Spring step per frame: `v = (v + (target - angle) * stiffness) * damping; angle += v`.
- Intro: pivot rises with `cubic-bezier(.16,1,.3,1)` over 1.2s, after 1s the cards fan with a softer spring (0.01 pull, 0.88 damping) until within 0.5deg.
- Number: `--ql-t-56`, weight 500, letter-spacing -0.05em. Name: `--ql-t-12`, uppercase, 0.3em tracking, `--ql-text-3`.
- Buttons 44px round, `--ql-surface-1` with `--ql-ring`.

## Rules
- One rAF loop writes transforms straight to the card elements; React state only holds the focused index. Cancel the loop and the intro timer on unmount.
- Root is focusable (`role="region"`, carousel), focus ring 2px `--ql-focus`.
- Reduced motion: no intro, cards snap to their angle, no hover transition.

Credit: adapted from Cue (cuedesign.space), MIT.
