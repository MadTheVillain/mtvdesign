# CD Peek Music Card

File: `extras/cd-peek-music-card/CdPlayer.tsx`. React + TypeScript, no deps.

## What it is
A square, very round card. The top half of a disc sticks out of the card's top edge and turns while the song plays, with a light speed blur. Below it: four small equalizer bars (play or pause), artist, song title, a short progress line, the time and a "Lyrics" button.

## When to use
A now-playing card, a podcast or audio note player, any small media card that wants one playful object.
## When not to use
A full player with a queue, scrubbing and volume.

## Interactions
- Tap the disc: it grows over the whole card (scale 1.62), text fades out, soft blur at the card edges. Tap the hub or press Esc to close. While open, tapping the disc toggles play.
- Drag the disc sideways (more than 70px) or press Left/Right: it rolls off (380ms) and the next disc rolls in (620ms). Under that distance it springs back.
- Bars, Space: play or pause. Enter: open or close the disc.
- "Lyrics": artist and title fade out, three lyric lines show, the current line sits in the middle and the list moves up one 27px step per line.
- Tour (`autoplay`): open, next song, close, lyrics, next song, loop. Any touch or key stops it; it returns after `autoplayIdle`.

## Props
| Prop | Default | Notes |
|---|---|---|
| tracks | 4 sample songs | `{ title, artist, art, duration, src?, lyrics? }`; `art` is a number that picks generated disc art |
| index / defaultIndex | 0 | Controlled or free song index |
| playing, open, lyrics (+ default*) | true, false, false | Controlled or free state |
| startAt | 75 | Starting second |
| autoNext | true | Next song at the end |
| autoplay, autoplayDelay, autoplayIdle | false, 1800, 6000 | Demo tour |
| size | 380 | Card width and height in px |
| spinSeconds | 9 | Seconds per turn |
| speedBlur, edgeBlur | true | Visual effects |
| swipeDistance | 70 | Px to change song |
| backdrop | false | Paint the page color behind the card |
| defaultPlaying, defaultOpen, defaultLyrics | true, false, false | Starting state when uncontrolled |
| lyricsLabel, hideLabel, playLabel, pauseLabel | text | Button labels |
| onTrackChange, onPlayChange, onOpenChange, onLyricsChange, onSwipe, onTimeUpdate | none | Callbacks |

Without `src` the clock is simulated (one tick per second, paused while the tab is hidden). Plain string lyrics run every `lyricEvery` (6) seconds from `lyricStart` (4).

## Look
- Card: `--ql-surface-1`, radius 24% of width, shadow `--ql-lift`. Disc: `--ql-accent` fill with art in `--ql-on-accent` at 20 to 45% opacity, so it flips with the theme.
- Disc art comes from CSS gradients only: rings, rays, dots or sunburst, chosen by `art % 4`.
- Speed blur: six copies of the art, blurred 1.2px, each rotated back by 0.7deg (3.6deg while rolling) times its number; opacities .5, .38, .28, .2, .13, .08.
- Text: `--ql-text`, `--ql-text-3`; title uses `--ql-t-20`, others `--ql-t-16` or `--ql-t-14`.
- Slow moves use 2x `--ql-m-move`; easing `cubic-bezier(.22,.9,.24,1)`.

## Rules for rebuilding
- Bars button and Lyrics button are at least 44px tall; focus ring is 2px `--ql-focus`.
- Reduced motion: no tour, no spin, no ghost copies, songs swap without the roll, transitions about 0.
- Clear the clock interval and stop the tour loop on unmount.
- Never use pictures for the disc.

Credit: adapted from Cue (cuedesign.space), MIT.
