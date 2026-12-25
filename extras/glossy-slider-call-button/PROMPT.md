# BookCallButton: a glossy ink pill with a slider that opens

File: `extras/glossy-slider-call-button/BookCallButton.tsx` (React, no dependencies, default export plus `Demo`).

## What it is
One pill button, 280 x 76px at `scale` 1, with a heavy bezel and a small ivory slider tucked at the left. At rest the slider holds a dotted right arrow and the label "Book a call" sits to its right. On hover or keyboard focus the slider grows rightward until it fills the pill, the arrow slides out to the right and fades, a ringing phone slides in from the left and grows into place, and the label fades out while shifting left.

## When to use
One primary call to action on a landing page or card: book a call, talk to us, start a chat. Not for a row of buttons or for destructive actions.

## Props
| Prop | Default | Notes |
|---|---|---|
| label | "Book a call" | |
| onClick | none | |
| scale | 1 | scales every size, border and font together |
| autoplay | false | demo only: opens and closes every 2.4s, stops for good on the first hover or focus |
| className, style | none | |

## Exact values (at scale 1)
- Pill: 280 x 76, radius `--ql-r-pill`, fill `--ql-accent`, border 3px in a mix of `--ql-accent` 82% and `--ql-on-accent`. Inset shadow `0 4px 8px` dark, a 1px inset highlight, and a soft drop shadow `0 15px 30px -6px` from `--ql-text` at 32%.
- Slider: inset 6px from top, left and bottom, 96px wide at rest, `calc(100% - 12px)` open. Fill a vertical gradient of `--ql-on-accent` to 84% of it mixed with ink. Inset gloss: `0 3px 5px` white at 60% on top, `0 -3px 5px` ink at 25% below. Width eases over 1.6 x `--ql-m-move` with `cubic-bezier(0.22, 1, 0.36, 1)`.
- Arrow: 32px, eight 1.5 radius dots on a 24 grid (four on the shaft, two on each wing). On open: opacity 0 and `translateX(40px)`.
- Phone: 26px outline icon with two signal arcs, stroke 2.2. Rest: opacity 0, `translateX(-40px) scale(.7)`. Open: opacity 1, no transform. Delay `--ql-m-fast`.
- Label: left 122px, `--ql-t-20`, weight 500, letter spacing -0.015em, color `--ql-on-accent`. Open: opacity 0, `translateX(-15px)`.
- In dark themes the tokens swap, so the pill is light and the slider is dark. Nothing else changes.

## Rules
- It is a real `<button type="button">`. The open state uses `:hover` and `:focus-visible`, so keyboard users see it too. Focus ring: 2px `--ql-focus`, 3px offset.
- Height never goes under 44px; width is capped at 100% of its parent.
- Reduced motion: all transitions are off and the autoplay never starts.
- No picture files. The icons are inline SVG using `currentColor`.

Credit: adapted from Cue (cuedesign.space), MIT.
