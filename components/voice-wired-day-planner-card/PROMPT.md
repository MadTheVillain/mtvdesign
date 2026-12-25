# DayPlanner

File: `components/voice-wired-day-planner-card/DayPlanner.tsx`. Style prefix: `qldp-`. No dependencies. Nothing is recorded, played or sent.

## What it is
A trading day plan card, 380px wide at most. Header with date, big title, filter pills, a vertical timeline, and under the card a floating voice note pill. A day picker opens over the card.

Each timeline row is Done, Current, Draft (ghost) or Upcoming. Tapping a row makes it current: every row before it becomes done, and a dashed connector joins the last done dot to the current one.

## When to use
Pre-market plans, session checklists, any ordered list of moments in one day.

## When not to use
Long lists or multi-day boards. The voice pill is a visual demo: it has no mic, no speech API and no audio.

## Props
| name | type | default | meaning |
|---|---|---|---|
| date, title | string | "Mon, Dec 28", "Today's plan" | header text |
| filters | string[] | All, Prep, Session, Review | first entry means all |
| items | PlanItem[] | demo | `{ id, time, category, text, faded?, action? }` |
| defaultActiveId | string | "d" | current row at start |
| actionLabel | string | "Repeat" | label of the row action (opens the picker) |
| voiceStart, voiceLength, voicePlaying | number, number, boolean | 4, 24, true | demo clock in seconds |
| calendarTitle, confirmLabel, cancelLabel | string | | picker words |
| month | "YYYY-MM" | "2026-12" | month shown first (fixed, so it is SSR safe) |
| markedDays | number[] | [30] | days with a dot |
| className, style | | | on the root |
| onBack, onFilterChange, onItemClick | | | header and rows |
| onPlayChange, onSeek, onDeleteVoice, onSendVoice(seconds) | | | voice pill callbacks |
| onCalendarOpen, onConfirm({start, end}), onCancel | | | picker. Dates are "YYYY-MM-DD", `end` is null for one day |

## Exact values
- Card: radius `--ql-r-4`, bg `--ql-surface-1`, shadow `--ql-lift`, padding 12 18 20.
- Title 28px, weight 600, letter-spacing -0.02em. Pills 44px high, `--ql-r-pill`; selected pill is `--ql-accent` on `--ql-on-accent`.
- Row: grid `48px 16px 1fr`, gap 12, min height 44, node 16px. Line at left 67px, 1px `--ql-hairline-strong`.
- Rows enter with a 10px rise, 480ms `cubic-bezier(.16,1,.3,1)`, 70ms stagger. The current node pops (scale 1.3, 300ms).
- Pill bar: `--ql-r-pill`, buttons 44px, waveform 112 x 24 (28 bars).
- Picker: absolute overlay on the root (blur 3px, scrim from `--ql-bg`), modal max 340px, day cells 44px high.
- Tokens: text, text-2, text-3, hairline-strong, surface-1/2/3, accent, on-accent, bg, focus, lift, ring.

## States
- pill: selected, hover (surface-2), focus ring; row: hover tint, current, done (struck through), draft (italic, dim);
- empty filter: "Nothing planned here yet.";
- voice: playing (dot blinks), paused, ended (stops at the end, Play restarts), deleted (shrinks out, then removed), saved (check, buttons disabled);
- picker: open, closed, Confirm disabled until a day is picked.

## How it works
1. State per row comes from the index of the active row inside the visible (filtered) list.
2. The dashed connector is a pseudo element on the last done row that reaches down to the next node (`top: 30px; bottom: -14px`).
3. The voice clock is a 1s interval while playing. The played part of the waveform is a second copy of the bars, clipped with `clip-path: inset(0 X% 0 0)` where X = 100 - progress, with a linear 1s transition. The wave is a slider: click or arrows seek, Home and End jump.
4. Send runs once (a ref guards a second tap). Delete plays the exit, then removes the pill after a timer that is cleaned up.
5. Picker: Monday first grid from `new Date(y, m, 1)`. First tap sets the start, second sets the end (order does not matter), third restarts. Focus moves in on open, Tab is trapped, Escape closes and focus returns to the opener.
