# ScrollSpyArticle

File: `components/scrollspy-line-navigation/ScrollSpyArticle.tsx` (default export `ScrollSpyArticle`, named `Demo`). CSS prefix: `qlspy-`.

## What it is
A short lesson to read, with a column of tiny horizontal lines on the left. The line of the section in view grows from 8px to 22px and turns to ink. The active section name is shown quietly beside it. Hover or focus grows a line to 14px and shows its name in full ink. Pressing a line scrolls to the section with an eased 1000ms animation.

## When to use
Lessons, docs and long reviews with 3 to 8 sections.

## When not to use
Pages with more than 8 sections (the lines get long) or sections that are very short.

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| sections | `{id,label,title,paragraphs,note?}[]` | a 5 section lesson | `note` is a boxed example: `{title, rows:[label,value][]}` |
| kicker | string | Lesson 3 | small caps line above the title |
| title | string | Sizing a trade in R | page title |
| meta | string | 4 min read | line under the title |
| height | string or number | 100% | the article scrolls inside this height. The parent must give it a size |
| initialSection | number | none | scroll to this section on first render |
| scrollDuration | number | 1000 | ms |
| offset | number | 100 | px kept above a heading after a jump |
| onNavigate(id) | fn | none | a line was pressed |
| onSectionChange(id) | fn | none | the section in view changed |
| className, style | | | on the root |

## Exact values
- Lines: 44 x 44 px tap area, bar 2px high. Widths 8 (rest), 14 (hover or focus), 22 (active). Width transition `--ql-m-move` (320ms) `cubic-bezier(.25,.46,.45,.94)`.
- Label: `--ql-t-12`, 500 weight, appears 8px to the right with a slide, max 130px.
- Nav sits at 5% of the width from the left, centered vertically.
- Article column: 620px max, padding 72px 28px 120px. Title `--ql-t-40`, letter-spacing -0.03em. Section heading `--ql-t-28`. Body `--ql-t-16`, line height 1.7. Section min height 52% of the scroller.
- Header picture: 200px high, made from a dot pattern gradient and an inline SVG of R bars. Bars use `--ql-up` and `--ql-down`.
- Under 768px of own width the lines become a sticky row at the top (48px, blurred surface), labels are hidden.
- Scroll jump: easeInOutQuart, `requestAnimationFrame`, no animation with reduced motion.
- Tokens: `--ql-text`, `-2`, `-3`, `--ql-surface-1..3`, `--ql-hairline`, `--ql-ring`, `--ql-up`, `--ql-down`, `--ql-focus`, radii and motion tokens.

## States
- Focus: 2px outline `--ql-focus`, offset 2px. Lines are real links with `aria-label` and `aria-current="true"` on the active one. The scroller is a focusable region (arrow keys scroll it).
- Press a line: animated scroll. A wheel, touch or pointer press on the article stops the animation.
- Bottom of the page: within 50px of the end, the last section counts as active.
- Reduced motion: no scroll animation and no line transitions.

## How to rebuild it in another stack
1. Make the scroller a box with `overflow-y: auto` and an explicit height. Put the lines in an absolutely placed nav next to it, not inside the scrolling content.
2. Scroll spy: on `scroll` (passive), take `scrollTop + clientHeight / 3`. The active section is the one whose top and bottom contain that value. Near the bottom, pick the last one.
3. Only call `setState` when the active id changes. Call `onSectionChange` then.
4. Jump: target = section top relative to the scroller + scrollTop - offset, clamped to the scrollable range. Animate `scrollTop` with an easeInOutQuart over 1000ms. Cancel the frame on unmount and on user input.
5. Lines are `::before` bars. Width and color change by state (`aria-current`, `:hover`, `:focus-visible`). The label is an `::after` with `content: attr(data-title)`.
