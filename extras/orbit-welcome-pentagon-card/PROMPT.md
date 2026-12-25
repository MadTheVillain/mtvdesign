# Orbit Welcome Pentagon Card

File: `extras/orbit-welcome-pentagon-card/OrbIntroCard.tsx`. React + TypeScript, no packages. The orbs are one WebGL2 fragment shader; a plain 2D canvas draws simple gradient circles if WebGL2 is missing.

## What it is
A square welcome card. When it scrolls into view, five orbs fly in one by one from the bottom-left corner in a dead straight line that just touches a big circle, slide onto it at the circle's own speed and ride it round. When all five are on it, the circle spirals inward and settles as a slowly turning pentagon. Then the title and a pill button rise in under it. Inside each orb the "paint" streaks in long blurred bands. A progressive blur along the bottom (four stacked backdrop-filter layers, 1, 3, 7, 14px) makes orbs look soft low in the card and sharp high up.

## When to use
Onboarding, a welcome step, a hero card on a landing page.
## When not to use
Where WebGL is blocked and you need pixel-exact art, or very small cards (under 280px).

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| orbs | 5 demo orbs | `{ id, name, tone }`; `tone` 0 to 1 sets how deep that orb's ink is |
| size | 420 | Card width and height in px; shrinks on narrow screens |
| from | "left" | Corner the orbs fly in from |
| speed | 210 | Degrees per second of the big circle |
| labels | `{ title, cta, started }` | Texts |
| blur | true | Bottom progressive blur |
| autoplay | true | false = show the finished pentagon |
| simulate | true | Replay every few seconds; first touch inside stops it |
| onStart, onOrbPress, onReplay, onIntroEnd | none | Callbacks |

## Motion values (card is 420 design units, scaled by width)
- Orb size 20, big circle radius 112 around (210, 156), final pentagon radius 54, stagger 72 degrees of travel between orbs, spiral-in 1.2s, pentagon spin 0.14 rad/s.
- Intro ends about 3.5s after it starts; copy and button fade up over 1.5x `--ql-m-move`.
- Click an orb: pops to 1.28x and back over 0.38s. Click the empty card after the intro, or press Enter on the focused card: replay.

## Colors
The card is `--ql-surface-1` with `--ql-text` as its color. Every 0.4s the component reads the computed ink and paper colors from the card and builds four tones per orb (deep, mid, light, accent), light-on-dark in dark mode and dark-on-light in light mode, so the orbs follow the theme without hard-coded colors. Button is an ink pill (`--ql-accent`, `--ql-on-accent`), 44px tall.

## Rules for rebuilding
- Start the clock only when the card is visible (IntersectionObserver) and pause drawing when it is not.
- Use a `began` flag rather than "time is negative" to know whether the intro started.
- Reduced motion: show the finished pentagon, no animation, no replay.
- Clear the start-label timer and cancel the frame loop on unmount.
- Button is not focusable until the intro is done.

Credit: adapted from Cue (cuedesign.space), MIT.
