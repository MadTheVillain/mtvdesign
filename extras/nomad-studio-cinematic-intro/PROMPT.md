# NomadIntro: a three-stage studio intro (mark, 3D player, canvas of work)

File: `extras/nomad-studio-cinematic-intro/NomadIntro.tsx` (React + TypeScript + `three`, default export plus `Demo`).

## What it is
A full-height intro section with three acts on paper and ink.
1. A hand-drawn asterisk (three strokes, 7.5 wide, round caps) draws itself, holds, then fades.
2. A dark room. A 3D pocket player (rounded slab, small screen with a four-line menu, a pad with previous, play and next buttons) flies in. Drag to turn it. Press the play button on its pad (or the hidden "play" button for keyboard).
3. The camera dives into the screen over about 2.6s, and the screen IS the next page: an infinite, draggable grid of work tiles with an "about us" and a "contact us" card. Those open simple pages with a back button.

## When to use
The opening of a studio, portfolio or product site that wants one cinematic moment. Not for pages where people need content at once: a "skip intro" button is always there.

## Pictures
There are no picture files. The player is built from three.js shapes. Textures are drawn in code: the screen and pad on small 2D canvases, and each work tile by `drawTile`, which makes one of five drawings (disc and ring, bars, arcs, dot grid, diagonal split) from the number in `work.art`. Colors are mixed from the tokens: paper = `--ql-bg`, ink = `--ql-text`, ink 2 = `--ql-text-3`. The room is the darker of text and background. The player is the lighter of text and surface, with the darker one for the screen frame and play button.

## Props
| Prop | Default | Notes |
|---|---|---|
| works | 8 samples | `{id, title, art?}` |
| cards | about, contact | `{id, label, route}` |
| name | "quantlab" | shown at the top of the player screen |
| skipLabel, hint, screenLines | English | |
| about, contact | sample text | `{title, body, back}` and `{title, body, cta, href, back}` |
| markDuration | 5600 | ms for the mark act |
| mode | "auto" | "lite" skips 3D; auto uses lite on touch, reduced motion, or no WebGL |
| startStage | "mark" | or "player" or "work" |
| autoplay, autoplayIdle | false, 6000 | demo tour; any real touch stops it |
| backdrop | false | plays inside a rounded screen on the page color |
| onStageChange, onPlay, onSkip, onTileClick, onRoute, onContact | none | never called by the demo |

## Exact values
- Camera: fov 32, ACES tone mapping. Player body 1.6 x 2.62 x 0.3 with 0.2 corner radius, bevel 0.04. Screen 1.3 x 0.98 at y 0.6. Pad 1.2 x 0.6 at y -0.66. Idle: slow sway, settles to the front after a spin. Fly-in 1100ms.
- Dive: first 32% turns the player flat to the camera, then the camera moves to fill the screen with an in-out cubic. The screen texture swaps to the work canvas when the move starts. A vignette fades out during the dive.
- Work grid: 6 x 4 repeating pattern, odd columns offset by half a tile. Tile width is 20% of the larger side (150 to 300px), height 0.625 x width. Drag with inertia (friction 0.94 per frame); a drag over 7px is not a click.
- Pages fade in over 1.55 x `--ql-m-move`. Hint text fades in after 500ms and goes after 7.5s or the first drag.

## Rules
- Dispose the three.js scene, textures and renderer when the dive ends and on unmount. Cancel every rAF and timer. The work canvas draws only while something moves.
- Keyboard: the canvas takes focus in the work stage and arrow keys move it. Escape closes a page. All buttons are 44px or more with a 2px `--ql-focus` outline.
- Reduced motion, touch screens and no WebGL: mark, then straight to the canvas, no 3D.
- No setState during render. The demo tour keeps a generation counter so a stopped tour cannot resume.

Credit: adapted from Cue (cuedesign.space), MIT.
