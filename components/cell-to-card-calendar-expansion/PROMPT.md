# Calendar Expansion

File: `components/cell-to-card-calendar-expansion/CalendarExpansion.tsx` (default export `CalendarExpansion`, named `Demo`, helpers `sumR`, `fmtR`). Class prefix: `qlcx-`.

## What it is
A month calendar of trading results. Tap a day and its cell grows, in place, into a centered card with that day's trades and total. A month switcher (Oct, Nov, Dec) slides a thumb.

## When to use
Showing results by day in a journal, a streak view, any grid where a cell opens into more detail.

## When not to use
Dense data tables, ranges longer than a month, or anything that mixes units in one total.

## Props
| name | type | default | meaning |
|---|---|---|---|
| months | Month[] | 3 generated demo months | `{label, startOffset, days, results}`; startOffset = empty cells before day 1, Monday first |
| results | Record<day, {trades:{sym,setup,r}[], note?}> | | inside a month; a missing day or empty trades means "no trades" |
| defaultMonth | number | 2 | starting tab |
| onOpenDay / onCloseDay | (monthLabel, day) => void | none | |
| className, style | | | on the root |

## Money rules
- Every figure is in R. Dollars are never shown and never added to R.
- A day total is the sum of its trades, a month total the sum of day totals. Sums run in tenths of R to avoid float noise. `fmtR` prints +1.5R, a minus sign (U+2212) then 1R, 0R and never "-0R".
- Color only on results: `--ql-up` above zero, `--ql-down` below, plain text at exactly 0R. Cell washes follow the same sign.
- A day without trades shows "no trades" in a quiet outlined cell. It is not 0R and is not counted as up, down or flat. Weekends are dim and not tappable.

## Exact values
- Root: width 660px in the demo, radius `--ql-r-4`, padding 22px 20px, `--ql-ring` + `--ql-lift`.
- Cells: 7 columns, gap 4px, radius 14px, ratio 1 : 0.92, min height 44px. Enter animation: 500ms, 8ms stagger per cell.
- Hover (pointer only): up 2px. Press: scale .95 in 150ms.
- Card: width min(360px, root width minus 32px), radius 14px growing to 24px, grows in 560ms `cubic-bezier(.22,1,.36,1)`. Content fades in after 160ms.
- Veil: surface at 62% with blur(8px), z-index 4. Card z-index 5.
- Tabs: pill track, 44px high, thumb moves 320ms.
- Big numbers use `--ql-font-display`, 2.5rem, letter spacing -0.02em, tabular numbers.

## States
- Cell: idle, hover, active, focus-visible (2px outline), up, down, flat, no trades, weekend (inert).
- Card: opening, open, closing. Close with the x, a click on the veil, or Esc. Focus moves to the close button on open and back to the cell on close.
- Reduced motion: no transitions, the card just appears.

## Rules (how the expansion works, FLIP)
1. On tap, remember the cell, render the card absolutely inside the root (root is `position: relative; overflow: hidden`).
2. Before paint, set the card's left/top/width/height to the cell's box relative to the root, with transitions off. Force a reflow.
3. Next frame, turn transitions on and set the box to the centered target. Measure the target height from the inner content (give the inner box its final width first).
4. Fade the inner content in with a short delay and show the veil.
5. To close, write the cell's current box back, fade out, and unmount after about 420ms.
6. A `busy` ref blocks a second open or close while one is running, so a fast double tap never opens two cards. Clear the timer on unmount.
7. Tab inside the card stays on the close button (it is the only control).
