# Equity Line

A pure SVG line chart of a running result. Ink line, soft wash under it, a dashed baseline, a crosshair with a tooltip on hover or by keyboard.

## When to use
- An equity curve or any running total over ordered points.

## When not to use
- Many series or a time axis with gaps. This one spaces points evenly by index.
- Bars or distributions.

## File
`components/equity-line/EquityLine.tsx`. Copy that one file and `tokens/tokens.css`.

## Props
| Prop | Type | Notes |
| --- | --- | --- |
| points | {label, value}[] | Ordered. Non-finite values are dropped |
| unit | "R" \| "$" | Display only. R shows 1 decimal, $ shows 0 |
| height | number | px, default 220, min 120 |
| onPointChange | (point \| null, index) => void | Fires on hover or arrow key. null and -1 on leave |
| error | boolean | Shows "Could not load" instead of the empty text. With finite points the chart stays |
| ariaLabel | string | Name of the chart |

## Exact values
- Width follows the container (ResizeObserver). The SVG uses real pixels, so text and dots never stretch.
- Padding: top 14, bottom 22, sides 8. Line 2 px, round joins, color `--ql-text`.
- Wash: gradient `--ql-text` from 10% to 0% opacity down to the bottom.
- Baseline: dashed 3 4, `--ql-hairline-strong`. It is 0 when the data crosses zero, else the first value, labelled "0" or "Start".
- End dot r 4: `--ql-up` if the last value is above 0, `--ql-down` below, ink when the value rounds to zero (R 1 decimal, $ 0). Beside it a text label with the signed end value, so sign never rests on color. It hides while a point is active. The tooltip value is colored the same way and always carries its sign.
- Crosshair: 1 px line plus a 5 px dot (ring in ink). Tooltip: `--ql-lift`, radius `--ql-r-2`, 120 px wide, clamped inside the chart, flips below the point near the top.
- Draw-in: `stroke-dashoffset` 1 to 0 on `pathLength=1`, `--ql-m-draw` 900 ms `--ql-ease-out`, once. The wash fades in over the same time.

## States
- 0 points: "No data yet" in a quiet tile (`role=status`). `error`: "Could not load" (`role=alert`). They differ.
- 1 point: a dot, no line. 2 points: a straight line. Flat data gets a padded range, no divide by zero.
- Keyboard: the plot is one focus stop (`role=slider`). Left and Right move a point, Up and Down too, Home and End jump. Focus ring 2 px `--ql-focus`.
- `prefers-reduced-motion`: no draw-in, no fade. The full line shows at once.

## Rules to rebuild
1. Map index to x evenly and value to y with the baseline inside the range.
2. Draw the line with one path and animate only its dash offset.
3. Use one focus stop and arrow keys, not one stop per point.
4. Show sign with the tooltip value (+ or -), never color alone.
