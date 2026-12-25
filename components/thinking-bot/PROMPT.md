# ThinkingBot

File: `components/thinking-bot/ThinkingBot.tsx` (default export `ThinkingBot`, named export `Demo`). CSS prefix: `qlbot-`. No dependencies.

## What it is
An inline "the assistant is working" indicator. Three dots, one darker dot running through them, and a label ("Thinking") with a darker band gliding through its letters. Every few seconds the label rolls to the next step: the old word lifts away letter by letter and the new one rises in. On each step a tiny rounded-square bot pops out of the middle dot, opens its eyes, acts the step, and shrinks back.

## When to use
Waiting on an AI answer or a long job with named stages (reading notes, checking setups, writing a review).

## When not to use
Progress with a real percentage (use a bar). Very short waits under half a second.

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| states | BotStep[] | Thinking, Reading, Searching, Writing | `{text, face?}` per step |
| state | number | none | controlled step index; leave out to roll by itself |
| stepDuration | number | 4200 | ms per step when self-rolling |
| paused | boolean | false | stop rolling |
| showLabel | boolean | true | show the text |
| botOnStep | boolean | true | bot pops out on each new step |
| accessories | boolean | true | glasses, magnifier, bulb, cap |
| hoverFaces | BotFace[] | wink, happy, squint, surprised | random faces on hover; `[]` for none |
| idleFaces, idleInterval | boolean, [min,max] | false, [2600,4800] | random faces while idle |
| size | number | 1.4 | scale (1 = 5px dots, 14px label) |
| onStepChange, onFace, onBotHide | callbacks | none | |
| className, style | | | on the root span |

Faces for steps: `ponder` (bulb), `read` (glasses), `look` (magnifier), `write` (cap). Hover faces: `wink`, `happy`, `squint`, `surprised`.

## Exact values
- Dots: 5px (radius 2.5 in a 26 unit viewBox), at x = -7, 0, 7. Rest color `--ql-surface-3`, active `--ql-text-3`, bot body `--ql-text-2`, eyes `--ql-bg`, accessories `--ql-text`. Label color `--ql-text-3` with a band of `--ql-text`.
- Bot: head grows from 5 x 5 to 20.5 x 18, radius 2.5 to 7.6.
- Timing: pop in 420ms (back ease), act 1500ms, pop out 380ms. Dot shade cycle 1150ms. Label band cycle 1500ms. First bot 1s after mount.
- Label roll: letters move .55em, delay 22ms per letter in, 16ms out, transition `--ql-m-move`. Label width animates to the new word.

## States
- Idle: dots shading in a loop.
- Step: label rolls, bot acts, hides (`onBotHide`).
- Hover on the dots: random face (never the same twice in a row).
- Paused or controlled: no auto rolling.
- Reduced motion: no animation loop, no bot, the label swaps with no transition.
- The label is `role="status"` with `aria-live="polite"`; the drawing is `aria-hidden`.

## How to rebuild it
1. One SVG (viewBox -13 -13 26 26) holds the dots, head, eyes, mouth and each accessory as separate elements with `data-p` ids.
2. One `requestAnimationFrame` loop reads the current time and sets attributes directly (no React state per frame). Props the loop needs are kept in a ref so it never restarts.
3. A face is `{name, t0}`. Progress p = elapsed over 2300ms. `g` = grow amount (0 dot, 1 bot) from an ease-out-back in, an ease in-out out. Each face has a function p -> pose (eye offset, squash, tilt, accessory fade, mouth).
4. Side dots slide out and shrink while g rises. Eyes open when g passes .55.
5. Colors are mixed with `color-mix(in srgb, A x%, B)` so tokens work in both themes without parsing.
6. Label: each letter is a span. To change the word, add the new word, make the old one absolute and fade it up letter by letter, fix the container width to the old width, then set it to the new width next frame. The band is a per-letter color mix by distance to a moving center.
7. Controlled mode: an effect calls the same `go(index)` when `state` changes. Cancel the rAF and timers on unmount.
