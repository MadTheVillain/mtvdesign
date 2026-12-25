# ProfileMenu

File: `components/upward-profile-menu/ProfileMenu.tsx` (default export `ProfileMenu`, named `Demo`). CSS prefix: `qlpm-`.

## What it is
An account card (avatar initials, name, a small tag, a quiet line) that opens upward into a menu. The menu melts out of the card like a drop of liquid and settles just above it. A soft highlight slides from row to row. A Light, Dark, System switch sits at the bottom; the card follows the theme you pick.

## When to use
At the bottom of a sidebar, where there is room above and none below.

## When not to use
In a top bar (it opens upward only). For long menus (it does not scroll).

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| name | string | Demo Trader | bold name. The avatar shows its initials on a gradient circle |
| subtitle | string | Evaluation, day 12 | quiet line. "" hides it |
| badge | string | 6 day streak | tag with an up-colored dot. "" hides it |
| sections | `{label,icon?,onSelect?,danger?}[][]` | 7 demo rows | groups, a divider between groups |
| defaultTheme / theme | light, dark, system | system | "system" follows the page: no `data-theme` is set on the card |
| onThemeChange(theme) | fn | none | |
| defaultOpen / open | boolean | false | uncontrolled or controlled |
| onOpenChange(open) | fn | none | |
| onItemSelect(item) | fn | none | any row chosen |
| closeOnSelect | boolean | true | |
| width | number | 280 | card width in px |
| className, style | | | on the root |

## Exact values
- Card radius `--ql-r-4` (24). Rows 44px high, radius `--ql-r-2`. Theme buttons 44px high.
- Open: grid row `0fr` to `1fr`, 500ms `cubic-bezier(.16,1,.3,1)`. Rows fade and rise 6px with a stagger of 26ms per row (30ms per group). Gap between menu and card: 0 to 10px, 550ms `cubic-bezier(.34,1.4,.5,1)`.
- Highlight: 320ms `cubic-bezier(.22,.8,.24,1)` on transform and height. First show has no slide.
- Theme thumb: 400ms, same curve. Chevron turns 180 degrees, 400ms.
- Goo: blur 7, alpha matrix `22 -9`. Shadow is drawn after the goo: `drop-shadow` filters on the parent.
- Tokens: `--ql-surface-1`, `-2`, `--ql-text`, `--ql-text-3`, `--ql-hairline`, `--ql-ring`, `--ql-up` (badge dot), `--ql-down` and `--ql-down-wash` (danger row), `--ql-focus`, `--ql-on-accent`, motion tokens.

## States
- Hover or focus on a row: the highlight moves there. Danger rows get the red wash.
- Focus: 2px outline `--ql-focus`. Arrow keys, Home and End move through rows. Escape closes and returns focus to the card button. Opening with the keyboard focuses the first row.
- Closed: the menu is `visibility: hidden` so rows cannot be tabbed to.
- Click outside closes. Choosing a row closes (unless `closeOnSelect` is false).
- Reduced motion: transitions are 1ms.

## How to rebuild it in another stack
1. Stack: a grid row (menu) above a button (card). The grid row animates `grid-template-rows` from `0fr` to `1fr`; its child has `overflow: hidden`.
2. Liquid: behind both, draw two plain rounded shapes in the card color. Each frame for 900ms after a toggle, copy the position and size of the menu box and the card button onto them (`getBoundingClientRect`, relative to the card).
3. Put the shapes in a layer with `filter: url(#goo)` (gaussian blur, then an alpha contrast matrix). While the shapes are close they merge, and they pull apart as the menu rises.
4. Draw the shadow on a parent of that layer with `drop-shadow`, so the goo does not eat it.
5. Highlight: one absolutely placed div. On pointer enter or focus, set its `translateY` to the row's offset and its height to the row height.
6. Theme: a 3 option radio group with a sliding thumb (`translateX(index * 100%)`). Setting light or dark puts `data-theme` on the root; system removes it.
7. The goo id must be unique per instance (`useId`).
