# Calendar Month

A 7 column month grid. Each day shows its number and a result in R, with a green or red wash and a sign. Optional week totals column.

## When to use
- A trading or habit calendar where each day has one number.

## When not to use
- Events with times, or a date picker. This is a results view.

## File
`components/calendar-month/CalendarMonth.tsx`. Copy that one file and `tokens/tokens.css`.

## Props
| Prop | Type | Notes |
| --- | --- | --- |
| year | number | Full year |
| month | number | 0 to 11 |
| results | Record<string, number> | Key "YYYY-MM-DD", value in R |
| today | string | "YYYY-MM-DD". Gets a 2 px ink ring |
| weekTotals | boolean | Default true |
| weekStart | 0 \| 1 | 1 = Monday first (default) |
| onSelectDay | (date: string) => void | Click or Enter |
| onMonthChange | (year, month) => void | Prev and next, and arrow keys past the edge |
| loading | boolean | Quiet skeleton cells, no results and no empty look, `aria-busy` |
| error | boolean | "Could not load" (role alert) in place of the grid. Month buttons still work |
| onRetry | () => void | Adds a "Try again" button to the error state |

## Exact values
- Card: `--ql-surface-1`, `--ql-ring`, radius 24, padding 20. Title 20 px display 600.
- Prev and next: 44 px circles, `--ql-surface-2`, `--ql-ring`, press scale 0.97 in `--ql-m-press`.
- Grid gap 4. Day cell: min-height 64, radius 12 (`--ql-r-2`), padding 8. Day number 12 px `--ql-text-2`. Result 13 px display 600 tabular-nums, bottom right.
- Up: `--ql-up-wash` and `--ql-up` text. Down: `--ql-down-wash` and `--ql-down`. Zero: no wash, `--ql-text-2`. Tone, wash and sign follow the ROUNDED shown value (-0.04 shows "0.0R", neutral), for days and week sums. No result: transparent with a hairline.
- Under 520 px of card: gap 3, cell min-height 52, radius 8, padding 5 4, text 11 px, week label hidden. Still 8 columns at 390 px.
- Day cells are at least 44 px wide and tall. The grid columns are `minmax(44px, 1fr)` and the grid scrolls sideways inside its own container when the card is too narrow. Cell text of 100R or more drops the decimal, 1000R or more shows "1.2kR" (the aria-label keeps the full value).

## States
- Date math uses only numbers (`Date.UTC(y, m, d)`). No string parsing, no local time, so no time zone shift.
- Roving tabindex: one day is the tab stop. Arrows move 1 or 7 days, Home and End go to the first and last day. Past the edge the month changes and focus follows.
- Each cell has an aria-label like "Wed 9 December 2026, +3.1R". Today has `aria-current="date"`.
- `prefers-reduced-motion`: no scale or transition.

## Rules to rebuild
1. Leading blanks = (weekday of the 1st - week start + 7) mod 7.
2. Pad to full weeks. Sum each week from the results that exist.
3. Show sign as text (+ and -) as well as color.
4. Keep every day a real button, one tab stop.
