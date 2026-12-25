# PillNav

File: `components/expanding-pill-navbar-system/PillNav.tsx` (default export `PillNav`, named export `Demo`). CSS prefix: `qlpn-`. No dependencies.

## What it is
A capsule navbar at the top centre of its parent. Closed it is 280px wide: burger and "Menu" on the left, a round "new entry" button and a live clock on the right. Open, it widens to 360px and a panel grows out of it with page links, a week streak row and account links.

## When to use
The main navigation of a dashboard or journal on desktop and phones: Journal, Stats, Plan, Learn, Rules.

## When not to use
Apps with more than about 8 top level pages (use a sidebar). Navigation that must always show every item.

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| links | PillNavLink[] | Journal, Stats, Plan, Learn, Rules | `{id?,label,href?,icon?}`; with `href` it renders an `<a>` |
| account | PillNavLink[] | Settings, Help, Sign out | second group |
| active | string | first link | id or label of the current page |
| menuLabel, closeLabel | string | Menu, Close | burger text |
| navTag, accountTag | string | Navigate, Account | group titles |
| actionLabel | string | "New entry" | aria-label of the round button; "" hides it |
| week, weekLabel | boolean[], string | 5 of 7 done, "5 day streak" | streak row; `[]` hides |
| showClock | boolean | true | HH:MM, local time |
| defaultOpen | boolean | false | |
| autoplay | boolean | false | demo: opens and closes every 4.2s until the first touch |
| fixed | boolean | false | pin to the window instead of the parent |
| onToggle, onNavigate, onAction | callbacks | none | `onNavigate(link, "nav" or "account")` |
| className, style | | | on the nav |

The parent must be `position: relative` (the nav is absolute, `top: 24px`, centred).

## Exact values
- Shell: padding 6, radius 30, `--ql-surface-1`, ring `--ql-hairline-strong`, shadow `--ql-lift`, z-index 50. Width 280 to 360, `--ql-m-move` with `cubic-bezier(.22,1,.36,1)`.
- Bar: inverted pill (`--ql-text` background, `--ql-bg` text), radius 24, controls 44px high.
- Burger: two 18px lines, 1.5px thick, rotate 90 degrees and cross into an X. "Menu" and "Close" slide vertically in a clipped 18px box.
- Panel: `max-height` 0 to 700px (560ms). Inner content fades up 6px with a .1s delay.
- Links 44px high, radius 14, 16px type; the current page gets a `--ql-surface-2` fill and a dot. Hover moves a link 3px right.
- Week dots 30px circles; done ones are filled with `--ql-text`.
- Under 400px wide the open nav is `100% - 24px`.

## States
- Closed: panel `aria-hidden`, links out of the tab order.
- Open: `aria-expanded` true on the burger, which is labelled Close.
- Active link: `aria-current="page"`.
- Hover, focus (2px `--ql-focus`, offset 2px; the bar uses `--ql-bg`), pressed (action button scales .94).
- Reduced motion: transitions are cut to .01ms and the autoplay tour is off.

## How to rebuild it
1. One element holds the bar and the panel; its width transitions between two values and `overflow: hidden` clips the panel.
2. The panel animates `max-height` (CSS cannot animate to `auto`); content inside fades and slides separately.
3. Burger lines are two absolutely placed bars; the open class moves both to the middle and rotates them +45 and -45.
4. Escape closes and returns focus to the burger. A document pointerdown outside the nav closes it; add both listeners only while open.
5. Clock: set the time in an effect (never during render, for SSR) and update every 15s; clear the interval on unmount.
6. Autoplay toggles open on an interval and stops for good on the first pointer or key event on the nav.
