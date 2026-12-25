# SketchSlider: a line drawing that turns into the finished picture

File: `extras/sketch-to-photo-reveal-slider/SketchSlider.tsx` (React + TypeScript, no dependencies, default export plus `Demo`).

## What it is
A card (600px wide, 3:2, radius `--ql-r-4`, `--ql-lift` shadow). Left of the divider is a line drawing, right of it the filled version of the same scene. The divider is a thin line in `--ql-surface-1` with a soft shadow, and a 44px round handle with two arrows sits on its middle. Under the card a small legend: "Sketch" on the left, "Final" on the right.

## Pictures
Both sides come from `<Scene mode="sketch" | "fill">`, one SVG scene on a 300 x 200 grid (a house, a tree, a sun, three hills, three birds). The sketch is outlines plus a diagonal hatch; the fill uses ink tones (`--ql-text` at 100, 66, 32 and 9 percent, plus `--ql-surface-1`). Pass `before` and `after` (any nodes that fill the frame) to compare other things.

## The bending line
The line is fixed at the top and bottom, and its middle lags behind the movement, as a quadratic curve. Per frame: `shown += (x - shown) * 0.2`; target bow = `-(shown - prev) * W * 2.6 * bend`, limited to +-0.16 x W; then `bowV += (target - bow) * 0.22; bowV *= 0.72; bow += bowV`. Stop the loop when `|x - shown| < 0.0005` and the bow is under 0.3px. The new side is clipped with `clip-path: path()` along the same curve.

## When to use
Before and after of a design, a drawing and its final form, a draft and a result. Not for two full photographs of different sizes, or for more than two states.

## Props
| Prop | Default | Notes |
|---|---|---|
| before, after | the scene | React nodes |
| beforeLabel, afterLabel | "Sketch", "Final" | "" for both hides the legend |
| start | 0.5 | 0 to 1 |
| ratio, width | 1.5, 600 | width is a max; it shrinks to fit (390px works) |
| bend | 1 | 0 = always straight |
| backdrop | false | paints `--ql-bg` and fills the viewport height |
| autoplay | false | waits 3.2s, then glides to 0.82, 0.5, 0.16, 0.5 over 1.1s each with 1.3s pauses; any real pointer or key stops it |
| onChange | none | 0 to 1, only for user moves |

## Input and states
- Drag anywhere, click to jump (pointer capture). Arrow keys move 5%; Home and End jump to the ends.
- `role="slider"` with `aria-valuenow`; a 2px `--ql-focus` outline offset 3px on focus-visible. The handle shrinks to .92 while dragging.
- Reduced motion: no autoplay and no handle transition.
- Resize observer, rAF and the autoplay timers are cancelled on unmount.

Credit: adapted from Cue (cuedesign.space), MIT.
