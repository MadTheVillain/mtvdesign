# NotificationCenter

File: `components/bell-notification-panel/NotificationCenter.tsx` (default export `NotificationCenter`, named exports `Demo`, `ITEMS`, `TABS`). CSS prefix: `qlnc-`. No dependencies.

## What it is
A bell button with a count badge. It opens a panel under it with tabs (All, Alerts, Rules, Reviews) that show counts, rows grouped by day, and small answers on the row. A check on a row marks it done: the row folds away, a small copy flies into the bell, the bell rings and the count drops. "Mark all as done" sends rows one by one and ends on an empty state.

## When to use
Header notifications for a journal or trading tool: trade alerts, rule warnings, review reminders.

## When not to use
For toasts (short lived), for a full inbox page, or for chat.

## Props
| name | type | default | meaning |
|---|---|---|---|
| items | Notice[] | demo rows | id, source, badge, action, target, preview, time, group, kind, unread, tone (up or down), answer (choice, note, open) |
| tabs | {id,label,kinds?}[] | All, Alerts, Rules, Reviews | a tab with no `kinds` shows every row |
| defaultOpen | boolean | false | panel open at start |
| onOpenChange, onTabChange | fn | | |
| onDone(id), onDoneAll(ids), onRead(id) | fn | | save state on your side |
| onAnswer(id, kind, text?) | fn, may return a promise | | kind is acknowledge, snooze, note or open. A throw shows "Did not go through" |
| doneAfterAnswer | boolean | true | row is marked done 800ms after acknowledge, snooze or note |
| width, maxHeight | number px | 400, 520 | panel size, the list scrolls inside |
| text | Partial<TEXT> | English | every label, for translation |
| className, style | | | on the root |

## Exact values
- Bell: 44x44, radius `--ql-r-2`. Badge: 18px high pill, fill `--ql-accent`, text `--ql-on-accent`, tabular numbers, scales to 0 at count 0 (spring `cubic-bezier(.34,1.56,.64,1)`).
- Panel: absolute, right 0, top 100% plus 8px, z-index 20, width `min(width, 100vw - 48px)`, radius `--ql-r-4`, shadow `--ql-lift`, fill `--ql-surface-1`. Origin near the bell.
- Open: opacity and `scale(.96) translateY(-6px)` to none, 320ms `cubic-bezier(.32,.72,0,1)`; closed panel is `visibility: hidden` and `inert`.
- Badge circle: 34px, gradient of `--ql-text` tints. Tone up uses `--ql-up-wash` and `--ql-up`, tone down uses the down pair.
- Buttons: pill, 32px high (44px on coarse pointers), primary is `--ql-accent`.
- Tab underline: 2px, slides with `transform` and `width` over 320ms, measured with `offsetLeft` and `offsetWidth`.

## Motion
- Done: add the id to `out`, which animates the row wrapper `grid-template-rows: 1fr` to `0fr` plus opacity (320ms). After 520ms the row is removed and the bell rings (rotate 14, -10, 5 degrees over 550ms, pivot 3px from the top) and the badge pops.
- Flying copy: a pill is placed over the row (position from `getBoundingClientRect`), then after two animation frames given a transform to the bell with `scale(.3)` and opacity 0, 550ms.
- Reduced motion: no transitions or animations, rows are removed at once.

## States
- Unread row: darker text, target in weight 600. Click marks it read and calls `onRead`.
- Hover: row fill `--ql-surface-2`, the check button appears (always visible on touch).
- Busy: spinner of 8 spokes and a disabled button. Second taps are ignored while busy or done.
- Fail: red line "Did not go through", buttons come back.
- Empty: bell outline with a check, title and one line.
- Focus: `outline: 2px solid var(--ql-focus)`, offset 2px. Escape closes and returns focus to the bell. Click outside closes. Left and right arrows move between tabs.
- Roles: bell has `aria-haspopup="dialog"` and `aria-expanded`; panel is `role="dialog"`; tabs use `role="tablist"` and `tab` with `aria-selected`.

## How to rebuild in another stack
1. Keep one state set: gone ids, read ids, leaving ids, open, tab, per row answer state.
2. Rows leave in two steps (fold, then remove) so the height can animate.
3. Measure the row and the bell only at the moment of "done", never during render.
4. Guard timers with an "alive" flag and clear them on unmount.
