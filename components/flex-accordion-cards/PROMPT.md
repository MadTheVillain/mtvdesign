# Flex Accordion Cards

File: `components/flex-accordion-cards/FlexAccordionCards.tsx` (default export `FlexAccordionCards`, named `Demo`). Class prefix: `qlfa-`.
Merges two Cue pieces: the flex-grow reveal of one panel (flex-grow-benefits-reveal) and the collapsing card strip with vertical labels and an index (collapsing-cards-accordion).

## What it is
A section header plus a row of five cards. One card is open: it has grown with `flex-grow`, shows generated art, a title, a text, a stat pill and an action. The others are narrow strips with a number, a small pattern and a vertical label.

## When to use
Short lists of 3 to 6 ideas where the reader compares labels and reads one at a time: habits, steps, rules, lessons.

## When not to use
Long content, forms inside panels, or more than six items.

## Props
| name | type | default | meaning |
|---|---|---|---|
| eyebrow | string | "Daily process" | small label above the headline |
| headline | [string, string] | two lines | big title, two lines |
| blurb | string | demo text | short text on the right |
| cards | {wordmark, title, desc, stat?, href?}[] | 5 demo cards | wordmark is the vertical label |
| ctaLabel | string | "Open lesson" | action text |
| defaultActiveIndex | number | 0 | uncontrolled start |
| activeIndex | number | none | control the open card |
| onActiveIndexChange | (i) => void | none | fires only when the card changes |
| onCtaClick | (card, i) => void | none | action tapped; with `href` it is a link, without it a button |
| openOnHover | boolean | true | mouse hover opens, touch and pen do not |
| className, style | | | on the root |

## Exact values
- Root: max width 1100px, gap 32px. Headline 3.5rem desktop, 1.75rem mobile (tokens `--ql-t-56`, `--ql-t-28`), letter spacing -0.02em.
- Row: 400px high on desktop, 540px in a column under 768px. Gap 10px.
- Card: `flex: 1 1 0`; open card `flex-grow: 3.4`. Radius 20px closed, 28px open. Transition 700ms `cubic-bezier(.2,1,.3,1)` on flex-grow, plus background, radius, shadow.
- Open card: surface-1 with `--ql-ring` and `--ql-lift`. Closed: surface-2 with a hairline ring.
- Closed content fades out in 300ms and moves up 8px. Open content fades in 400ms after a 200ms delay and rises from 10px, so text does not reflow visibly while the card grows.
- Art: five inline SVG patterns (dots, bars, rings, lines, steps) in currentColor at low opacity. No pictures.
- Action: pill, 44px high, accent colors. Stat: pill, surface-2.
- Colors are neutral only. No up or down colors are used.

## States
- Closed card, open card, hover (mouse opens), focus (opens), focus-visible: 2px outline, offset -4px inside the card.
- Under 768px the row is a column: closed cards are 44px+ strips with number and label side by side, the art hero is hidden.
- Reduced motion: no transitions.

## Rules (how it works)
1. State is one index. Controlled when `activeIndex` is given, otherwise internal. Only call the callback when the index changes.
2. Each card holds a closed layer, an open layer and one full-size invisible button (z-index 1) with `aria-expanded` and `aria-controls`. The action sits above it (z-index 2) and the open layer gets `inert` when closed so its action cannot be tabbed to.
3. Opening is only `flex-grow` going from 1 to 3.4 on the active card. The browser shares the rest of the row, so no widths are computed.
4. Keyboard: arrows move focus to the next or previous card and open it, Home and End jump to the ends. Only the open card's button is in the tab order.
5. Mouse hover opens through `pointerenter` with `pointerType === "mouse"`, so touch never double fires.
