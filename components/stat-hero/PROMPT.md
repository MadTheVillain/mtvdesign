# Stat Hero

A card with one big count-up number, a small label above, one plain sentence and a row of small stats. Number is the loudest thing on the card.

## When to use
- The top of a stats page: one number that answers "how am I doing".
- A summary card where one figure matters more than the rest.

## When not to use
- Several equal numbers. Use Sparkline Tile.
- Live ticking prices. The count-up plays on load and on a new value only.

## File
`components/stat-hero/StatHero.tsx`. Copy that one file and `tokens/tokens.css`.

## Props
| Prop | Type | Notes |
| --- | --- | --- |
| value | number | The final number. Non-finite shows "n/a", never 0 |
| format | {prefix?, suffix?, decimals?} | prefix like "$" (small, raised), suffix like "R" or "%" (small). decimals 0 to 6 |
| label | string | Small text above |
| sentence | string | One line under the number, max 54ch |
| kpis | {label, value, note?}[] | 4 columns wide, 2 columns when the card is under 560 px |
| tone | "up" \| "down" \| "neutral" | Colors the number and adds a "+" on gains. Neutral is ink |
| duration | number | Count-up ms, default 900 |
| error | boolean | Shows "Could not load" (role alert) in place of the number |

## Exact values
- Card: `--ql-surface-1`, `--ql-ring`, `--ql-sheen`, radius `--ql-r-4` (24), padding 24 24 8, max-width 880.
- Number: display font 600, line-height 1, tracking -0.058em, tabular-nums, no wrap. Size `clamp(3.75rem, 1.6rem + 10.4cqw, 8rem)`, capped by `150cqw / chars` so it always fits. Under 560 px of card: `clamp(3.25rem, 21cqw, 5.25rem)`.
- Suffix: 0.34em, weight 500, `--ql-text-2`. Prefix: 0.5em, raised.
- Sentence: `clamp(1rem, .86rem + 2cqw, 1.3125rem)`, `--ql-text-2`.
- KPIs: top hairline, value 28 px (20 px narrow) weight 600 tabular-nums, label 13, note 12 `--ql-text-3`.
- Count-up: ease-out quartic, `requestAnimationFrame`, 900 ms (`--ql-m-draw`).

## States
- First load: counts from 0. New value: counts from what is shown now to the new value. The old animation is cancelled before the new one starts, so no stale frame draws.
- `prefers-reduced-motion`: the final number shows at once.
- Negative zero and values that round to zero show "0", never "-0".
- Screen readers get the final number in hidden text. The animated digits are `aria-hidden`.

## Rules to rebuild
1. Make the card a size container so `cqw` works on the number. The number is inside the container, not the container itself.
2. Count the characters of the final text and cap the size with `150cqw / chars`.
3. Keep one animation handle. Cancel it on every new value and on unmount.
4. Round first, then decide the sign. Zero has no sign.
5. Color only the number for tone. Never add a colored card.
