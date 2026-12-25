# BookSearchPalette

File: `components/expandable-book-search-palette/BookSearchPalette.tsx` (default export `BookSearchPalette`, named `Demo`). CSS prefix: `qlbsp-`. No dependencies.

## What it is
A pill search bar that expands into a panel. The panel has topic chips and a two column list of results, each with a small generated "book cover" (a pattern over an ink gradient, picked from a hash of the id). It is a combobox: type to filter, arrow keys move, Enter selects, Escape closes.

## When to use
Lesson libraries, doc search, any list that is better browsed than typed, with a few topics to narrow it.

## When not to use
Searching thousands of rows (filtering is a plain substring match in memory), or server search without adding your own async handling.

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| title | string | "Search the library" | Heading and input label |
| placeholder | string | "Lesson, guide or topic" | Input placeholder |
| items | LibraryItem[] | 10 demo items | `{id,title,topic,minutes,kind?}` |
| topics | string[] | topics found in items | Chips after "All" |
| onSelect | (item) => void | none | Result chosen. Panel closes and the field clears |
| defaultOpen | boolean | false | Start expanded (gallery demo) |
| emptyText | string | "Nothing matches that search." | Shown when no result |
| className, style | | | Passed to the root |

## Exact values
- Root width 680 px, max 100%. Entry: scale .96 to 1 and fade, 480 ms cubic-bezier(.16,1,.3,1).
- Search bar: min height 56 px, pill radius, `--ql-surface-1`, ring plus lift; focus-within shows a 2 px `--ql-focus` ring.
- Expansion: wrapper `display: grid` with `grid-template-rows: 0fr` to `1fr`, 560 ms cubic-bezier(.16,1,.3,1), plus opacity 360 ms and translateY(-10px) to 0. `visibility` flips after the close transition (delay 560 ms) so hidden results cannot take focus.
- Panel: radius `--ql-r-4`, scroll area max height 360 px. Grid 2 columns (1 under 560 px), gap 4 px 8 px. Rows min 64 px, radius `--ql-r-2`.
- Cover: 40 x 52 px, radius 6 10 10 6, four pattern types (dots, stripes, rings, lines) and four ink strengths from the id hash.
- Chips and toggle: 44 px high. Tokens: surface-1, text, text-2, text-3, ring, lift, accent, on-accent, focus, r-2, r-4, r-pill, t-12..t-20, m-fast, m-move.

## States
- Closed, open, focus (outline 2 px), hover row (light fill), current row (`aria-selected`, same fill), selected chip (accent fill), empty (message in a `role="status"` block).
- Outside pointer down closes it. The chevron button toggles it.
- Reduced motion: no entry animation and no transitions.

## How to rebuild it
1. State: `open`, `query`, `topic`, `cursor`. Results = items filtered by topic and a lowercase substring match on title, topic and kind.
2. Input has `role="combobox"`, `aria-expanded`, `aria-controls` (the listbox id) and `aria-activedescendant` (the current option id). Options are `role="option"`.
3. Typing, focus and click open the panel. ArrowDown/Up move the cursor with wrap and scroll the option into view. Enter picks the current one.
4. The accordion is pure CSS: grid rows `0fr` to `1fr` around a child with `min-height: 0; overflow: hidden`.
5. Register the outside listener only while open, and remove it on close and unmount.
6. Cover art is plain CSS backgrounds: a pattern layer (radial or repeating gradients) over a linear gradient made with `color-mix` of the text token, so it works in light and dark.
