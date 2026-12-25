# Dot Matrix Charm Reveal

File: `extras/dot-matrix-charm-reveal/DotMatrixReveal.tsx` (React + TypeScript + `three`).

## What it is
A full-screen hero. A metal charm (crescent moon or star) on a two-strand chain. First the charm's shape fills with tiny digits from the bottom up, the digits glow, then small square pixels flip from top to bottom and the real 3D charm shows through. After that the charm drifts back and a soft horizon glow rises at the bottom.

## Single theme
Dark only (`themes: ["dark"]`). It is a black hardware scene drawn on a canvas, so it keeps a fixed near-black look (`#060606`, same as the dark `--ql-bg`) with neutral greys. Do not recolour it for light pages; put it in a rounded dark card there. Only the DOM parts (hint, Replay button, focus ring) use tokens.

## Use it for
A landing page hero or a product reveal. Not for pages that must load light, and not for several on one page (each owns a WebGL context).

## Props
| Prop | Default |
|---|---|
| shape | "moon" or "star" ("moon") |
| glyphs, cellSize, pixelSize | "0123456789", 5, 9 |
| depth | 1 (how far the charm drifts back) |
| colors | partial: background, glyph, glow, horizon, face, rim, chain, text |
| timing | fill 2.1, glow 1.4, reveal 1.7, recede 4.2 (seconds) |
| labels | replay, hint, aria |
| trigger | "view" (starts when 35% visible), "load", "manual" |
| play | change the number to play again |
| loop, interactive, showReplay, showHint, simulate, transparent | false, true, true, true, false, false |
| height | one screen |
| startAt | 0 (seconds into the timeline; Demo uses 9 to show the finished scene) |
| onStart, onPhase, onComplete, onReplay, onGrab, onRelease | callbacks |

## How it is built
- One 2D canvas shows everything. A hidden three.js renderer draws the charm twice per frame: pass 1 with a plain light material (to sample the shape for the digits), pass 2 with the real metal and a room environment map (intensity 0.3 on three r165+).
- Digit grid: cell = cellSize px. Each cell samples luminance; digits flicker, filled rows get alpha 0.32 + luminance * 0.55.
- Bloom: two blurred layers (26px, 10px) and a 3px core, composited with `lighter`.
- Reveal mask: squares of pixelSize px, each flips when `reveal > (row/rows * 0.72 + random * 0.28) + 0.025`.
- Chain: verlet rope, 24 constraint passes per step at a fixed 60Hz, damping 0.985, gravity -7, link spacing 0.112. The charm is a pendulum under the bail (spring 0.012, damping 0.06).
- Camera: fov 30, z 6.2 easing to about 14.7 when receding. Narrow boxes step the camera back.
- Pointer: hover tilts the whole necklace (0.2 rad), moving through pushes it, pressing on the charm drags it.

## Rules
- Start three.js in an effect only (SSR safe). Dispose geometries, materials, environment and renderer on unmount; cancel rAF and observers.
- Pause the loop while off screen (IntersectionObserver).
- Reduced motion: show the finished scene, no sway, no pointer physics.
- Replay button is 44px high with a visible focus ring.

Credit: adapted from Cue (cuedesign.space), MIT.
