# CohortRetention

File: `components/cohort-retention-chart/CohortRetention.tsx`. Style prefix: `qlcr-`. No dependencies.

## What it is
A retention card. A smooth curve sits above a triangle grid. Each row is a weekly cohort (members who started journaling that week). Each column is the number of weeks since they started. A cell is the share of that cohort still journaling. The heatmap uses one ink colour at different opacity, so it works in light and dark.

The heading reads the chart out loud and changes with the pointer:
- rest: the main story ("Newer cohorts keep journaling longer"), worked out from the data;
- on a cell: one cohort against the average;
- on a column header: every cohort at that age, best and lowest;
- two cohorts picked: "The Nov 10 cohort kept 5 points more".

## When to use
Any "are people staying?" view: habit streaks, weekly review adoption, course completion.

## When not to use
Fewer than 3 cohorts, or data that is not cohort shaped. Use a plain line chart.

## Props
| name | type | default | meaning |
|---|---|---|---|
| data | Cohort[] | demo | `{ label, name?, size, kept: number[] }`, oldest first. `kept[k]` = members still journaling after k+1 weeks. Must not grow, must not exceed `size`. |
| title | string | "Weekly retention" | small title top left |
| headline, summary | string | from data | override the heading at rest |
| mode, defaultMode | "pct" or "num" | "pct" | percent or member counts in cells (controlled or not) |
| tour | boolean | false | self-guided demo until the first touch (Demo turns it on) |
| labels | object | English | all fixed words |
| className, style | | | on the root |
| onFocusChange | ({cohort, week} or null) | | pointer or keys moved |
| onSelect | (cohorts: number[]) | | picked cohorts changed (0 to 2 indexes) |
| onModeChange | (mode) | | switch used |

## Exact values
- Card: radius `--ql-r-4`, bg `--ql-surface-1`, shadow `--ql-lift`, padding 24 28 20 (14 sides when the card is 600px wide or less).
- Heading 28px (`--ql-t-28`), weight 500, letter-spacing -0.02em. Narrow: 20px.
- Grid: columns `64px 64px repeat(N, 1fr)`, gap 3px. Rows and cells 44px high, radius `--ql-r-1`. Narrow: first column 46px, members column hidden.
- Curve box 132px high. Gridlines every 20 points, `--ql-hairline`. Average line 2px ink. Other cohorts 1.25px `--ql-hairline-strong`.
- Cell shade: `color-mix(in srgb, ink P%, transparent)` with `P = 6 + t * 76`, where t = (value - min) / (max - min). Text is `--ql-bg` when t > 0.6, else ink.
- Cells fade in over `--ql-m-move`, 24ms stagger per column.
- Tokens: `--ql-text`, `--ql-text-2`, `--ql-text-3`, `--ql-hairline`, `--ql-hairline-strong`, `--ql-surface-1/2`, `--ql-bg`, `--ql-ring`, `--ql-lift`, `--ql-focus`, radii, type sizes.

## States
- hover or arrow keys: the cell gets a 2px ink ring, other cells drop to 40% opacity;
- picked: row label shows a line swatch, solid for the first, dashed for the second;
- focus: the grid takes a 2px `--ql-focus` outline; arrow keys move, Enter picks, Escape clears;
- reduced motion: no fade, no tour.

## How it works (to rebuild elsewhere)
1. Average per column = sum of kept / sum of sizes, over cohorts old enough to have that column.
2. The grid is a CSS grid. The curve is an SVG whose left edge is aligned with the first data column by a left margin equal to the label columns plus gaps. It measures only its own width (ResizeObserver) and puts column j at `j * (cw + gap) + cw / 2`, with `cw = (w - (N - 1) * gap) / N`.
3. Curves are cubic paths with tangents from neighbouring points, so a falling line never overshoots.
4. The pointer sets `cur = {cohort, week}`. Picked cohorts live in `pins` (max 2, a third pick restarts). The lit set is `pins` or the hovered cohort. Heading text is a pure function of (lit set, week).
5. Keep the numbers honest: every cell, headline and legend is derived from `kept` and `size`, never typed in.
