# DynamicNotch

File: `components/dynamic-notch-activity-indicator/DynamicNotch.tsx` (default export `DynamicNotch`, named `Demo`). CSS prefix: `qlnotch-`.

## What it is
A dark notch that hangs from the top bar of a window. It shows what is running: a short detail line on top (for example "ES fills.csv, 166 rows") and a shimmering label below ("Import running"), with a flickering 3 x 3 pixel icon. When the activity changes the text fades, the notch springs to the new width, and the text fades back in. The done state uses the up color.

## When to use
Background work the person should see but not manage: imports, sync, a session timer, a rule check.

## When not to use
Errors that need action (use a banner), or anything with buttons.

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| activities | `NotchActivity[]` | import, timer, sync, rule, done | see below |
| current | string | none | id of the activity to show. When set, nothing cycles by itself |
| open | boolean | true | false hides the notch above the edge |
| top | number | 0 | height in px of the bar it hangs from |
| onCycle(index, activity) | fn | none | fired when the demo cycle moves on |
| className, style | | | on the root |

`NotchActivity`: `{ id, label, detail(tick), widest, ms?, every?, tone? }`. `detail` gets a counter that goes up every `every` ms. `widest` is the longest text `detail` can return; the notch is sized to it so it does not jitter. `ms` is how long the activity stays when cycling (default 3000). `tone: "up"` makes the glow, label and icon use `--ql-up`.

## Exact values
- Notch: 60px high (56px under 480px), radius 0 0 22px 22px, padding 0 28px, background `--ql-accent`, text `--ql-on-accent`. In dark theme it turns ivory.
- Ears: two 20px pseudo elements with `box-shadow: 10px -10px 0 10px` in the notch color, so the notch flows into the bar.
- Width: 600ms `cubic-bezier(.34,1.4,.5,1)`. Drop in and out: 700ms, same curve, after a 500ms delay on mount.
- Text swap: fade out 200ms, wait 220ms, swap, fade in.
- Detail: `--ql-t-13`, 500 weight, tabular numbers, 62% opacity. Label: `--ql-t-14`, 600 weight, gradient text, shimmer 3s linear.
- Icon: 14px grid of 9 cells, flicker 1s alternate with staggered delays. Center cell is empty.
- Shadow: two soft layers, the second tinted by the glow color.
- Tokens: `--ql-accent`, `--ql-on-accent`, `--ql-text`, `--ql-up`, `--ql-t-13`, `--ql-t-14`, `--ql-m-move`.

## States
- Cycling: moves through `activities`, each for its `ms`. Controlled: follows `current`.
- Hidden: `open={false}` slides it up behind the bar.
- Done: `tone: "up"` stops the shimmer and shows the label in the up color.
- Screen readers hear only the label (`role="status"`, polite). The ticking detail is `aria-hidden` so it does not spam.
- Reduced motion: no flicker or shimmer, text swap is instant, fast tickers slow to once a second.

## How to rebuild it in another stack
1. Put the notch in a container with `position: relative`, at its top edge, centered with `left: 50%; transform: translate(-50%, 0)`. Hidden is `translate(-50%, -100%)`.
2. Width trick: render a hidden copy of the content with the widest text, measure its `offsetWidth` in a layout effect, and set the notch `width` in px. CSS transitions the width with an overshoot curve.
3. To change activity: set a fade flag, after 220ms swap the data and clear the flag. The hidden copy is re-measured because the label changed.
4. A counter runs with `setInterval` per activity and is cleared on change and unmount. The cycle uses one `setTimeout` per activity.
5. Gradient text: `background-clip: text`, background size 200%, animate `background-position`.
