# Sheen Card

The quantlab card: `--ql-surface-1`, 24 px radius, a 1 px hairline ring, a soft shadow, and in dark mode a faint light from the top edge. Optional header with title and meta, a body, and an optional lift on hover.

## When to use
- Any panel that holds a figure, a list or a note. It is the base surface of the journal.

## When not to use
- A tile inside a card (use `--ql-surface-2` and `--ql-r-2`). Never color a whole card.

## Where
`components/sheen-card/SheenCard.tsx`. Copy that one file and `tokens/tokens.css`.

## Props
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| title | string | none | header title, display font 16 px 600, tracking -0.015em |
| meta | string | none | small right side text, 12 px, `--ql-text-3`, tabular numbers |
| children | node | none | body, 14 px, `--ql-text-2`, line-height 1.5 |
| lift | boolean | false | rises 3 px on hover and on keyboard focus (:focus-visible), deeper shadow. Does not add a tab stop by itself |
| as | element type | section | for example article or a |
| className | string | none | merged after the card classes, never replaces them |
| other props | any | | passed to the element (href, aria-label, onClick). A card with onClick or role (not a link or button) gets tabIndex 0 |

## Exact values
- Padding 20 px. Radius `--ql-r-4` (24 px).
- Surface `--ql-surface-1`, plus `background-image: var(--ql-sheen)`. The sheen token is `none` in light and a 3.5% white gradient over the top 42% in dark.
- Ring `--ql-ring`. Shadow `0 18px 36px -26px rgba(17,17,16,.22)` in light, `-22px rgba(0,0,0,.7)` in dark.
- Header: baseline aligned, 14 px gap below, 1 px `--ql-hairline` rule.
- Lift: translateY(-3px) and `--ql-lift`, 400 ms `--ql-ease-move`. Only on hover capable pointers.
- Focus (lift): 2 px `--ql-focus` outline, 2 px offset.

## States
plain, lift hover, lift focus. The card has no loading or empty state of its own: put those in the body.

## Reduced motion
No transition and no transform on hover. The shadow still changes only if you add it.

## Rules to rebuild
1. Ring first, then shadow. Never a thick border.
2. The sheen is part of the dark surface, do not add a colored glow.
3. Figures in the body are tabular numbers. Gains and losses carry a sign, not color alone.
4. A card that does something (click, role) must be reachable by keyboard. A card that only lifts is not a tab stop.
