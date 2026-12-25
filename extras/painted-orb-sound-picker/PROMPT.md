# Sound Wheel

File: `extras/painted-orb-sound-picker/SoundWheel.tsx` (React + TypeScript, WebGL2 shader, Web Audio for the built-in note, no dependencies).

## What it is
One soft card (radius 1.75x `--ql-r-4`, hairline ring, big soft shadow). Left half: a painted orb, a WebGL2 shader of streaky flowing tone inside a lit sphere. Right half: sound names on an arc like a turning wheel. The selected name is large with a round 44px play button and a small category; the others shrink, tilt along the curve, fade and blur toward the edge. The card edge carries three soft blur layers.

## Use it for
A sound, ringtone or theme picker, or any "choose one of a list" moment that should be heard or felt. Not for long lists (more than about 30) or for text that must stay sharp.

## Interaction
Mouse wheel (one step per 60px of delta), drag (one step per 64px), arrow up and down, click a name, click the orb, the play button, Enter or Space. A new selection plays automatically. Browsers only allow sound after a first touch, so a hint "Click anywhere for sound" shows until then.

## Props
| Prop | Default |
|---|---|
| items | 12 demo items: { name, meta?, tone?: "ink" or "stone" or "up" or "down", colors?: 4 CSS colors, play? } |
| index / defaultIndex | controlled or uncontrolled selection |
| card | true (false = no fill, for a section of your page) |
| width, height | 1120, 680 (px, card never wider than its box) |
| orbSize | 330 (max 56% of the card) |
| nameSize | the 28px type token |
| labels | list, play, hint |
| sound, volume, edgeBlur | true, 0.6, true |
| onChange(index, item), onPlay(index, item) | callbacks |

## Exact values
- Arc: row positions on a circle of radius 640. Per row `d = i - pos`, `th = clamp(d * 0.2, -1.3, 1.3)`, `x = R(1 - cos th)`, `y = R sin th`, rotate `-th * 57.3 * 0.55` deg, scale `1 - min(|d|,3) * 0.08`, opacity `1 - |d| * 0.26`, blur `(|d| - 1.7) * 0.9` px past 1.7. `pos` eases toward the selection by 0.16 per frame.
- Orb: fbm noise streaks, rotated 0.42 rad, lit from the upper left. Colours cross-fade over about 0.6s when the selection changes (`k += dt * 1.6`, smoothstep). A play makes it swell 6% and brighten (`pop` decays by `0.02^dt`).
- Orb colours come from tokens at runtime: a deep, base, light and accent colour made by mixing `--ql-text` (or `--ql-bg` in dark) with `--ql-surface-1` or `--ql-text`. Tones "up" and "down" mix `--ql-up` and `--ql-down`. They are re-read when `data-theme` changes. Token colours with alpha are composited over `--ql-bg`.
- Built-in note: pentatonic steps `[0, 2, 4, 7, 9]` from 392 Hz, three partials, low-pass at 2600 Hz, 0.9s decay.

## Rules
- Pause the shader loop when off screen or the tab is hidden; cancel rAF, observers and timers on unmount.
- Listbox semantics: `role="listbox"`, options with `aria-selected`, `aria-activedescendant`. Focus shows a 2px `--ql-focus` underline under the selected name.
- Reduced motion: orb holds still, wheel jumps without easing.

Credit: adapted from Cue (cuedesign.space), MIT.
