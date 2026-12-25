# NotificationStack

File: `components/notification-pile-drop/NotificationStack.tsx` (default export `NotificationStack`, named export `Demo`). CSS prefix: `qlns-`. No dependencies.

## What it is
Notifications as one pile. Folded: the newest card shows, two more peek out underneath (smaller, blurred). "Show all" spreads the pile into a full list, card by card, with a soft drop and a small overshoot. "Show less" folds it back.

## When to use
Inbox summaries, alerts after a session (rule warnings, streaks, review ready), anywhere several short items should take little room until asked for.

## When not to use
Long feeds that need scrolling or paging. Toasts that must disappear by themselves.

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| items | NotificationItem[] | 4 demo items | `{id,title,subtitle?,meta?,icon?,tone?}`; tone is "up" or "down" |
| open, defaultOpen | boolean | none, false | controlled and initial state |
| width | number | 520 | max width px (it shrinks to its parent) |
| cardHeight | number | 92 | px |
| gap | number | 6 | px between spread cards |
| peek | number | 2 | cards peeking out when folded |
| edgeBlur, edgeWidth | number | 3, 10 | soft edge blur strength and band width px (0 = off) |
| labels | {showAll?, showLess?} | Show all, Show less | button words |
| duration, stagger | number | 560, 45 | ms; delay per card |
| simulate, interval | boolean, number | false, 2600 | demo loop until the first touch |
| onOpenChange, onSelect | callbacks | none | |

## Exact values
- Card: radius `--ql-r-3`, `--ql-surface-1`, ring `--ql-hairline` plus `--ql-lift`. Icon square 56px (48px under 420px wide), radius 18, gradient from `--ql-surface-1` to `--ql-surface-3`, or up and down washes by tone.
- Folded: card i sits at translateY(min(i, peek) * 10px), scale 1 - 0.05 * min(i, peek + 1), blur i * 0.7px. Cards beyond the peek are opacity 0.
- Stack height animates between `cardHeight + peek * 10` and `n * cardHeight + (n - 1) * gap`.
- Spread easing `cubic-bezier(.3,1.35,.5,1)`, fold easing `cubic-bezier(.32,.72,0,1)`. Delay: i * stagger when opening, (n - 1 - i) * stagger * 0.6 when closing. A blur keyframe (to 3px at 35%) plays on each card.
- Button: 44px high, pill, ring `--ql-hairline-strong`. Chevron turns 180 degrees. Labels cross-fade.
- Z-index: n - i, so the newest is on top.

## States
- Folded: only the top card is focusable; the others are `aria-hidden`. Clicking the top card opens.
- Open: every card is a button (calls `onSelect`). Escape folds.
- Hover: none on cards; pressed: body scales .985.
- Focus: 2px `--ql-focus` outline, offset 2px.
- One item: no button, no pile. Empty list: renders nothing useful, pass at least one item.
- Reduced motion: transitions, animations and the simulate loop are off.

## How to rebuild it
1. All cards are absolutely positioned in one box, each with the same height.
2. A card's transform is computed from its index and the open flag (translateY and scale). A transition on transform does the move; `transition-delay` staggers it.
3. The blur "drop" is a CSS animation on `filter`, started by toggling a class on the stack (`is-open` or `is-shut`). The first render uses `is-still` so nothing plays on load.
4. Edge softness: each card has an `::after` with `backdrop-filter: blur()` masked to the border band (two linear-gradient masks).
5. The stack height is a plain transition on `height`.
6. The simulate loop toggles open on an interval and stops on the first pointer or key event; clear it on unmount.
