# Mouse Trail Bounce

File: `extras/mouse-trail-image-bounce/ImageBounce.tsx`. React + TypeScript, no dependencies. Motion uses the Web Animations API, not a library. CSS inside the file under `.mib`.

## What it is
A calm stage with two centred lines of text. Move the pointer across it and square tiles pop out under the pointer, fly the way you moved, fall to the floor, bounce once, tilt and drop out of view. Tiles are art drawn in code (gradient squares with simple shapes), so there are no pictures.

Use it for a playful hero or an empty state. Do not use it where motion is the only way to reach content.

## Props
| Prop | Default | Meaning |
|---|---|---|
| count | 6 | number of different tiles that are cycled |
| art | built in | `(index) => html string` for a square tile |
| line1, line2 | text | the two centre lines, the second is muted |
| size | .15 (.35 under 640px) | tile size, share of stage width |
| spacing | 1/8 (1/6 on touch) | pointer travel between tiles, share of stage width |
| height | "100dvh" | stage height |
| onSpawn(index) | none | a real pointer threw a tile |
| autoplay, autoplayDelay, autoplayIdle, autoplaySpeed | false, 1500, 6000, 1 | demo pointer on a figure-eight path |

## Exact behaviour
- A tile spawns each time the summed pointer travel passes `spacing x stage width`. No spawns in the bottom quarter (max 200px) of the stage.
- Duration is the move token x 1.75 (700ms), read from CSS at mount. Position path: start at the pointer, then at 57% on the floor (`translate` to the floor, y -95%) with easing `cubic-bezier(.6,-.5,.74,.05)`, then drift on x by 1.6 x the pointer step and drop 150%. x moves by 2 x the pointer step.
- Tile pop: scale 1.3 then 0.94, 1.04, 0.98 at 14%, 26%, 38%, then .9 at 57% and tilt to a random angle (up to 20 degrees at the start, up to 40 at the end).
- Tiles sit above the text (z-index 5) and are removed when their animation ends. All are removed on unmount.
- Autoplay uses a figure-eight: x = .5 + .38 sin(.9 t), y = .38 + .2 sin(1.8 t). The first real touch stops it and it restarts after the idle time. It never calls `onSpawn`.
- Stage: surface-1, radius `--ql-r-4`, shadow `--ql-ring`. Text: display font, size min(56 token, 5.6cqw), weight 500, letter spacing -.04em. Tile: radius `--ql-r-2`, shadow `--ql-lift`, gradient between mixes of `--ql-text` and `--ql-surface-2`.

## Access
- The stage is focusable. Enter or Space throws one tile from near the top centre. Focus ring is 2px `--ql-focus`.
- Reduced motion: no flying. Each tile fades in and out in place. No autoplay.

Credit: adapted from Cue (cuedesign.space), MIT.
