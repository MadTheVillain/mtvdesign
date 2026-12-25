# SyntXPlayer: a small hardware-style media player

File: `extras/synt-x-hardware-media-player/SyntXPlayer.tsx` (React + TypeScript, no dependencies, default export plus `Demo`).

## What it is
A device 320px wide (times `scale`): a soft body (radius 40, padding 12), a screen (16:10, radius 28), the word "quantlab" in small spaced capitals, a speaker grille (rows of dots, 5px grid), and three keys 64px high: back, play or pause, forward. The outer keys have a 28px corner on their outer bottom edge.

## Colors
The body is `--ql-accent` (ink in light, ivory in dark) with a soft diagonal gradient toward `--ql-on-accent`. The screen is the opposite tone, `--ql-on-accent` mixed 4 percent with the body. Keys are the body mixed 10 percent with the foreground. Only the playing dot is color: `--ql-up`.

## The picture
No video file. `<Reel t>` draws an SVG on a 160 x 100 grid from the clock: four ring outlines that breathe (`14 + k*11 + sin(1.6t - .8k) * 3.5`), a center dot, a dot orbiting at radius 30 (angle 1.1t, squashed to .7), and 16 level bars. Pass `renderScreen(t, playing)` to draw your own. There is no sound.

## When to use
A control or status object on a landing page or a dashboard: a demo player, a "now playing" device. Not for real media: attach your own element through `renderScreen` and drive it from `onPlayingChange`.

## Props
| Prop | Default | Notes |
|---|---|---|
| label | "quantlab" | text under the screen |
| duration | 24 | seconds per loop |
| skipSeconds | 5 | back and forward step |
| idleMs | 2000 | overlays fade after this long while playing |
| scale | 1 | size of the device (CSS zoom) |
| tilt | true | up to 8 degrees toward a mouse within 50px; scale 1.02 |
| autoplay | false | starts after 0.7s; never under reduced motion |
| backdrop | false | paints `--ql-bg`, full height |
| renderScreen, onPlayingChange | none | |

## States and input
- Overlays on the screen: a pill (Playing or Paused) top left, the clock `0:07 / 0:24` top right, a 4px progress line at the bottom, and a flash in the middle ("+5s") for 600ms after a skip.
- Click the screen or the center key to play or pause. Skips wrap around the loop. Device focused: Space plays, Left and Right skip.
- Keys are 44px or wider; focus-visible is a 2px `--ql-focus` outline; the device itself shows it with an 8px offset.
- The clock runs on rAF with the step capped at 100ms. Under reduced motion it ticks once a second and there is no tilt or transition. Tilt also needs a fine pointer.
- rAF, timers and the mousemove listener are cleaned up on unmount.

Credit: adapted from Cue (cuedesign.space), MIT.
