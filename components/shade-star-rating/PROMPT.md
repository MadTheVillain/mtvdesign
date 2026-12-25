# StarSlider

File: `components/shade-star-rating/StarSlider.tsx` (default export `StarSlider`, named export `Demo`). CSS prefix: `qlss-`. No dependencies.

## What it is
A one to five star rating on a pill bar. Tap a star or drag along the bar: the fill follows the pointer smoothly and settles on the nearest star on release. The fill is a gradient of ink: one star is a light grey, five stars is near black (near white in dark mode). Lit stars turn into the surface color and pop to 1.15x.

## When to use
End of day review ("how well did you follow your plan?"), setup quality, lesson rating, any 1 to 5 self score.

## When not to use
For numeric entry (use a number field) or for half steps.

## Props
| name | type | default | meaning |
|---|---|---|---|
| value | number | none | controlled rating, 0 to 5 |
| defaultValue | number | 0 | uncontrolled start |
| onChange | (n) => void | none | called with 1 to 5 when someone picks |
| shade | [number, number] | [26, 100] | ink strength in percent for one star and five stars |
| height | number px | 56 | bar height (never under 44) |
| width | number px | 400 | max width, it shrinks on small screens |
| lowLabel, highLabel | string | "Off plan", "Fully on plan" | under the bar, "" hides both |
| ariaLabel | string | "Plan rating" | name of the slider |
| descriptions | string[5] | five names | read out in `aria-valuetext` |
| className, style | | | on the root |

## Exact values
- Bar: radius `--ql-r-3`, fill `--ql-surface-2`, shadow `--ql-ring`. Stars: 22px, spread with `space-around`.
- Unlit star `--ql-hairline-strong`; lit star `--ql-surface-1`.
- Fill color for value v: `color-mix(in srgb, var(--ql-text) P%, var(--ql-surface-2))` where P runs from shade[0] at v=1 to shade[1] at v=5. The gradient goes from the shade at v minus 1.6 (left) to the shade at v (tip).
- Lit star pop: scale 1.15, 320ms `cubic-bezier(.3,1.8,.5,1)`.

## Mechanism
1. Keep `v` (shown value), `target` and `drag` in a ref, not in state.
2. Each animation frame: `v += (target - v) * 0.22`, stop when within 0.002, then write the width and gradient straight to the fill element.
3. Pointer down captures the pointer and sets target from x: `clamp((x - left) / width * 5, 0.35, 5)`. Move does the same while dragging.
4. On release the pick is `clamp(ceil(target - 0.15), 1, 5)`. While dragging a star is lit when `ceil(v - 0.15)` covers it, otherwise `round(v)`.
5. Controlled `value` changes call the same easing.

## States
- Hover: pointer cursor. Focus: `outline: 2px solid var(--ql-focus)`, offset 2px.
- Keyboard: arrows change by one, Home is 1, End is 5. `role="slider"`, min 0, max 5, `aria-valuetext` like "4 of 5, Mostly on plan".
- Empty (0): no fill, all stars unlit, valuetext "Not rated".
- Reduced motion: no easing, the fill jumps; star transitions off.
- Touch: `touch-action: none` on the bar so dragging does not scroll.
