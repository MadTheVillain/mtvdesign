# Sparkline Tile

A small stat tile: label, big value, a change chip with arrow and sign, and a tiny line with a dot on the last point.

## When to use
- Rows or grids of 3 to 6 headline numbers with a trend.

## When not to use
- One hero number. Use Stat Hero.
- A chart people read values from. Use Equity Line.

## File
`components/sparkline-tile/SparklineTile.tsx`. Copy that one file and `tokens/tokens.css`.

## Props
| Prop | Type | Notes |
| --- | --- | --- |
| label | string | Small text, one line |
| value | number \| string | A string is shown as is. A non-finite number shows "n/a" (no unit) |
| delta | number | Change. Sign sets the chip. Omit to hide the chip |
| points | number[] | Empty, 1 or flat data are fine |
| unit | string | "R" and "%" follow the value, "$" goes before it |
| decimals | number | Default 1 |

## Exact values
- Tile: `--ql-surface-1`, `--ql-ring`, `--ql-sheen`, radius 16, padding 16, gap 12.
- Value: display font 600, `clamp(1.75rem, 14cqw, 2.5rem)`, tracking -0.04em, tabular-nums, no wrap. Unit 0.45em.
- Chip: pill, 12 px weight 600. Up: `--ql-up-wash` and `--ql-up`, up arrow, "+". Down: `--ql-down-wash` and `--ql-down`, down arrow, "-". Zero: `--ql-surface-3`, dash, no sign.
- Line: 40 px tall, 1.75 px ink, non scaling stroke, stretched to the tile width. Last dot: 8 px ink with a 2 px halo in the tile color, placed by percent so it never stretches.

## States
- Empty points: a dashed flat line and no dot. One point: a dot in the middle. All equal: a flat line in the middle (range 0 is handled, no divide by zero).
- A delta that rounds to zero counts as flat.
- Direction is always arrow and sign, never color alone.
- Nothing animates, so reduced motion needs no change.

## Rules to rebuild
1. Scale y by min and max of the points. If max equals min, use the middle.
2. Draw the line stretched, but draw the dot as a separate box positioned by percent.
3. Format the delta with a sign, and treat rounded zero as flat.
