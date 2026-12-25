# TeamProgress

File: `components/team-progress-graph/TeamProgress.tsx`. Style prefix: `qltp-`. No dependencies.

## What it is
A weekly plan progress graph. Each track (Prep, Execution, Risk rules, Review, Learning) is one line: the share of its tasks closed, day by day. A dashed "Plan" line shows where the week should be. Lines end at "Today" with a round badge (initials on a gradient) and a percent. The picked track is drawn in ink with a soft fill, the others stay faint.

The right column lists the tracks. Picking one opens its checklist. A task cycles to do, in progress, done. The line, the percent, the counts and the summary all move together. "Add task" appends one.

## When to use
Weekly or sprint style plans with a handful of tracks.

## When not to use
More than about 8 tracks (labels at the line ends will collide), or data without a fixed number of days.

## Props
| name | type | default | meaning |
|---|---|---|---|
| tracks | PlanTrack[] | demo | `{ id, name, note?, initials?, tasks: {id?, title, state}[], daily?: number[] }`. `daily` = tasks closed per day so far |
| week | `{ name, days, today, dayLabels? }` | Week 52, 5 days, 3 done | `today` = days finished |
| selected | string | "exec" | track id picked first |
| title | string | "Weekly plan" | |
| labels | object | English | words for the summary, statuses, buttons |
| className, style | | | on the root; give it a height for the side by side layout |
| onSelect(track) | | | a track was picked |
| onTaskChange(track, task, state) | | | a task moved on |
| onAddTask(track, title) | | | a task was added |

Tracks are read once on mount. Change the `key` to reset.

## Numbers (one place)
- done = tasks with state "done"; total = all tasks; percent = round(done / total * 100).
- The line for a track is the running sum of `daily`, divided by its total. The last day absorbs any difference so the line ends at the real count.
- Summary percent is the sum of done over the sum of total across all tracks, and the text shows both counts.
- Status: expected = today / days. Ahead if share >= expected + 0.08, behind if share < expected - 0.12, else on track.

## Exact values
- Card radius `--ql-r-4` + 4, bg `--ql-surface-1`, shadow `--ql-lift`; side column 330px on `--ql-surface-2`. At 860px or less: one column, chart 300px high.
- Heading 28px, weight 500, letter-spacing -0.02em.
- Chart margins: left 38, right 92, top 14, bottom 30. Gridlines at 0, 50, 100%.
- Selected line 2.5px ink with a gradient fill from 14% to 0%; others 1.5px `--ql-hairline-strong`; hover 2px.
- Badges: radius 11 (14 when picked). Label spacing at least 26px (34 near the picked one).
- Tasks: rows 44px high, checkbox 18px. Checklist opens with `grid-template-rows` 0fr to 1fr over `--ql-m-move`. The check mark draws with `stroke-dashoffset`.
- Colour: only the status words use `--ql-up` and `--ql-down`.

## States
Track row: hover, picked, expanded (`aria-expanded`), focus (Up and Down move between rows). Task: to do (empty box), in progress (half filled, `aria-checked="mixed"`), done (filled, struck through). Hovering the chart shows "Tue · 1 of 10 done" for the picked track. Reduced motion: no transitions.

## How it works
1. Keep rows as `{ tasks, d[] }`. Toggling a task to or from done changes `d[today - 1]` by one, then everything is recomputed from rows.
2. The chart is an SVG sized by a ResizeObserver: x = left + day / days * width, y = top + (1 - share) * height.
3. Paths use tangents from neighbours and flat tangents where the slope changes sign, which gives stairs with soft corners.
4. End labels are sorted by y and pushed apart so they never overlap.
