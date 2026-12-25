# DotCascade

File: `components/dot-matrix-cascade-typography/DotCascade.tsx` (default export `DotCascade`, named export `Demo`). CSS prefix: `qldc-`. No dependencies, canvas 2D.

## What it is
A word drawn as 10 rows of round capped dashes. A 25 frame wave pulls every dash toward a vertical axis, shrinking it to a dot, and lets it back out, row by row, with different delays for the first letter, the last letter and the middle. The ink shimmers between two opacities. Hovering speeds the shimmer up. A small panel sets the word, tone and scale.

## When to use
A hero word, a loading or empty state, a quiet motion piece on a landing page.

## When not to use
Long text, anything that must be read fast, pages that need zero motion.

## Props
| name | type | default | meaning |
|---|---|---|---|
| text | string | "PLAN" | the word (drawn uppercase, up to maxLength) |
| tone | "ink" or "up" or "down" | "ink" | color from `--ql-text`, `--ql-up` or `--ql-down` |
| scale | number | 1.3 | 0.2 to 2, limited so the word fits 92% of the width |
| maxLength | number | 8 | |
| fps | number | 10 | wave steps per second |
| showDashboard | boolean | true | the control panel |
| labels | object | English | panel texts |
| startDelay | ms | 0 | hold still before the first cascade |
| height | CSS | 28rem | height of the root |
| onTextChange, onToneChange, onScaleChange, onHoverChange | fn | | |
| className, style | | | |

## Exact values
- Reference canvas 600x337. Rows: 10, first at y 76.5, pitch 20.5. Dash height (line width) 18. Axis x 281.5.
- Word is drawn at weight 800, 170px, centered, 15px below middle, in the computed `--ql-font`.
- Zone delays: first letter `4.85 + row*0.58`, last letter `4.56 + row*0.42`, middle even rows `4.98 + row*0.68`, odd rows `4.73 + row*0.4`. Frame index is `floor(frame - delay*3) mod 80`; frames 0 to 24 read the WAVE table, the rest are 0.
- Wave table: `0.001 0.003 0.009 0.028 0.07 0.148 0.334 0.674 0.872 0.95 0.985 0.998 0.998 0.985 0.95 0.873 0.676 0.33 0.129 0.052 0.016 0.003 0.001 0 0.001`.
- Each dash end is `axis + (x - axis) * (1 - wave)`. Under half a pixel wide it is drawn as a filled circle.
- Shimmer alpha: `0.55 + 0.15*hover + 0.45*band`, band = `0.5 + 0.25*cos(2s + x*0.02) + 0.25*cos(3s + row*0.3)`. The shimmer clock s advances 1 per second, 1.6 on hover.
- Panel: radius `--ql-r-3`, fill `--ql-surface-1`, `--ql-ring`, top and left 20px.

## Mechanism
1. Scan: draw the word on an offscreen canvas, read 1px tall rows with `getImageData`, turn each run of bright pixels into a segment with its row, start, end and zone delay.
2. Loop: requestAnimationFrame with a delta clock; add to an accumulator and redraw only when it passes `1/fps`, advancing the frame count by whole steps.
3. Pause when off screen (IntersectionObserver) or when the tab is hidden.
4. Resize with a ResizeObserver, size the canvas by devicePixelRatio, and read the stroke color from the canvas `color` each draw so theme changes apply.

## States
- Hover: shimmer speeds up and brightens (pointer enter and leave).
- Focus: inputs get `outline: 2px solid var(--ql-focus)`, offset 2px. Tone choice is a radio group; scale is a range input.
- Reduced motion: no loop; the word is drawn once, fully extended, and redrawn on resize or change.
- Canvas has `role="img"` and an aria label with the word.
