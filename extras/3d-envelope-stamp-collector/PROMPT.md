# Envelope Stamp Collector

File: `extras/3d-envelope-stamp-collector/EnvelopeStamps.tsx` (React + TypeScript, plain CSS 3D, no dependencies).

## What it is
Two envelopes stacked like a card mockup (back one tilted -4deg, front one +3deg). Each has two doors, a pocket and two stamp cards inside: a picture stamp and a text stamp. Hover (mouse) or focus an envelope: the doors swing open 135deg and the stamps lift 70px. Click or Enter: the stamps fly out in a paper arc and land in front, facing you. Click again: they arc back into the pocket. Click the peeking text stamp to swap it with the picture stamp.

Top bar: Single / Stacked toggle and Solid / Leather toggle. Bottom: a 6-swatch palette per envelope (the first row hides in Single).

## Use it for
A playful product tour, a keepsake or collection widget, a "pick a colour" showcase. Not for dense data or anything that must stay readable while moving.

## Props
| Prop | Type | Default |
|---|---|---|
| envelopes | [StampEnvelope, StampEnvelope] | two demo envelopes (art seed, title, subtitle, desc with "\n", infoTitle, infoSub, color) |
| palette | { color, name }[] | 6 ink shades mixed from tokens |
| initialVersion | "v1" or "v2" | "v2" |
| initialTexture | "solid" or "leather" | "solid" |
| initialOpen | boolean | false (Demo uses true) |
| labels | v1, v2, solid, leather, env1, env2 | Single, Stacked, Solid, Leather, Env 1, Env 2 |
| flyMs / returnMs | number | 1000 / 800 |
| height | string | "100dvh" |
| onOpen, onSwap, onVersionChange, onTextureChange, onColorChange | callbacks | none |

## Exact values
- Design box 640x780, scaled with `zoom = min(1.15, width/640, height/780)` via ResizeObserver.
- Scene 320x420, perspective 1800px. Envelope radius `--ql-r-3`. Envelope colour = ink mixed with `--ql-surface-3` (100, 88, 76, 64, 52, 40 percent), text on doors `--ql-on-accent`.
- Content (stamps) 200x300, bottom 20px. Picture stamp 200x300; text stamp 175x296 rotated 6deg at right -8px, bottom 5px.
- Door open: rotateY -135 / +135deg, 0.9s `cubic-bezier(.2,.8,.2,1)`. Content lift: 0.9s `cubic-bezier(.25,1,.2,1)`, delay 0.1s.
- Fly keyframes: 0% translateY(0); 50% translateY(-450px) translateZ(30px) rotateX(-18deg); 100% translateY(-50px) translateZ(80px). Easing `cubic-bezier(.22,1,.36,1)` out, `cubic-bezier(.4,0,.2,1)` back.
- Leather: SVG feTurbulence noise tile layered over the envelope colour.
- Picture stamp art: a generated SVG (rings, dots, lines or hills by seed) on surface tokens.

## States and rules
- Hover only for mouse pointers; touch uses click. Guard clicks with a busy flag until the animation ends; clear every timer on unmount.
- Envelope is `role="button"`, tabIndex 0, Enter or Space toggles. Text stamp is its own button (stops propagation). Swatches are 44px hit targets.
- Focus ring 2px `--ql-focus`. Reduced motion: animations shrink to 1ms, transitions near zero.
- Works at 390px because the whole layout scales to its box.

Credit: adapted from Cue (cuedesign.space), MIT.
