# Dynamic Notch Poll

File: `extras/dynamic-island-feedback-notch/DynamicNotchPoll.tsx`. React + TypeScript, no dependencies, CSS inside the file under `.dnp-`.

## What it is
A small black (ink) tab hangs from the top edge of a header bar with a short line of text. Hover, focus or tap it and it drops open into a poll. One tap on an answer and it turns into a thank-you message, then slides away. Two modes: a tall list (vertical) and a wide pill across the header (horizontal, with springy overshoot).

Use it for a quick one-question pulse check inside an app shell. Do not use it for long forms or anything the user must answer.

## Props
| Prop | Default | Meaning |
|---|---|---|
| question | text | poll title |
| options | 5 items | `{ label, value }`, value 0..1 draws a small filled dial |
| compactText, successText | text | closed and thank-you lines |
| mode | "vertical" | or "horizontal" |
| autoStartMs | 500 | delay before the notch drops in |
| defaultExpanded | false | start open (docs and screenshots) |
| brand, tabs | "quantlab", 3 labels | header content |
| showRestart, restartLabel | true, "Show again" | button after it closes |
| children, minHeight | none, 0 | page content under the header |
| onSubmit(option) | none | fired once on pick |

## Exact values
- Header 56px tall. Notch hangs from its top, centred, 280px wide, 56px tall when active, bottom radius `--ql-r-4`.
- Notch fill `--ql-accent`, text `--ql-on-accent`, so it flips in dark mode. Two 16px inverted corner pieces (radial gradients) join it to the header.
- Vertical open: 320 x 400, height 1s, width 600ms, easing `cubic-bezier(.16,1,.3,1)`. Horizontal open: 1020 x 88 (max viewport minus 16), radius 44px, easing `cubic-bezier(.34,1.56,.64,1)` over 800ms. Times are the move token x 1.5, x 2, x 2.5.
- Compact text fades out and rises 20px; the poll fades in 200ms later. Option buttons rise 15px and fade in, staggered by about 0.6 fast tokens each (vertical) or 0.3 (horizontal).
- Option button: min height 44px, radius `--ql-r-2` (pill in horizontal), 7% on-accent fill, 12% border, hover 16% and scale 1.03 (horizontal lifts 4px and scales 1.05).
- After a pick: poll scales to .95 and fades, success shows (scale .9 to 1), 1.5s later the notch closes and hides.
- Narrow screens (700px): tabs hide, horizontal mode becomes a stacked card.

## States and rules
- Opens on mouse enter, focus, or click. Closes on mouse leave, or when focus leaves the notch. Locked once answered.
- The notch is `tabIndex=0` with `role="group"`; buttons are real `<button>`s with a 2px `--ql-focus` ring. Success text is `role="status"`.
- Clear every timer on unmount (the close timer and the restart timer).
- Reduced motion: transitions become a 200ms fade and the pulse icon stops.
- No emoji and no pictures: answers use a small SVG dial.

Credit: adapted from Cue (cuedesign.space), MIT.
