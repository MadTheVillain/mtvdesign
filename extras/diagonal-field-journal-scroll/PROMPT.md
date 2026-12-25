# Diagonal Field Journal Scroll

File: `extras/diagonal-field-journal-scroll/FieldJournal.tsx`. React + TypeScript, no deps.

## What it is
A scroll story. The stage pins in place while the page scrolls, and a camera drifts diagonally (down and to the right) across a large scene holding three postage stamps. A dotted trail draws itself along a curved route between the stamps, in step with scroll. A big italic place name fades in beside each stamp. A small top bar, a coordinates line, light film grain and a soft vignette frame the shot.

## When to use
A product or research story told in three stops, a changelog tour, a landing section with a sense of travel.
## When not to use
Dense content, or anything where scroll hijack would hurt (forms, long reading).

## Props
| Prop | Default | Notes |
|---|---|---|
| stamps | 3 demo stamps | `{ art, name, note?, header?, symbol? }`; `art` is a number that seeds the generated picture; exactly 3 are laid out |
| nav | ["quantlab","All","About"] | Top bar buttons |
| dimNav | 1 | Index of the dimmed nav word |
| coords | fake coordinates | Bottom line |
| length | 4 | Scroll length in screen widths |
| grain, vignette | true | Overlays |
| contained | false | Story lives in a rounded screen that scrolls on its own |
| autoplay, autoplayIdle | false, 6000 | Demo tour (contained only) |
| onProgress, onStampReach, onStampClick, onNavClick | none | Callbacks |

## Exact values
- Scene is 400% wide and 300% tall; camera moves `-3 * stageWidth * p` and `-1.5 * stageHeight * p` for progress p in 0..1.
- Trail: SVG path in a 4000 x 3000 box, dashed 16/20, width 8, revealed with a mask path whose dash offset is `length * (1 - p)`.
- Stamp positions (in screen-widths): (0.5, 0.5), (2, 1.35), (3.5, 2). Tilts -4, 5, -3 degrees. Notes appear at p = 0 (after 500ms), 0.45 and 0.95.
- Progress eases toward scroll: `cur += (target - cur) * 0.12` per frame.
- Stamp size 280 x 380 times `--k`, where k = min(1, width/1100, height/700), at least 0.5 (x1.5 under 640px).
- Stamp art: a sun plus three layers of seeded sine hills, drawn in SVG with `--ql-on-accent` on an `--ql-accent` field. Paper is `--ql-surface-1` with a perforated edge made by a CSS mask.
- Hover on a stamp: scale 1.05 and straighten, `--ql-m-move`. Notes fade in over 3x `--ql-m-move`.

## Rules for rebuilding
- The frame loop sleeps when settled; scroll and resize events wake it.
- Reduced motion: no easing (jump to scroll position), no transitions, no demo tour.
- Nav words are 44px buttons. Stamps are buttons with a 2px `--ql-focus` outline.
- Use a unique id for the SVG mask per instance.
- No pictures: the stamp art is generated.

Credit: adapted from Cue (cuedesign.space), MIT.
