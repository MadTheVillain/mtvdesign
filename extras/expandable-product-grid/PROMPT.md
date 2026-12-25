# ProductGrid: a calm grid where the picked card grows in place

File: `extras/expandable-product-grid/ProductGrid.tsx` (React + TypeScript, no dependencies, default export plus `Demo`).

## What it is
Soft cards (`--ql-surface-1`, `--ql-r-4` corners, 1px hairline) with one small drawing in the middle and a lot of empty space. Click a card and it grows in place; the other cards line up in a column beside it, so the next one is one click away. No popup, no new page. The price is the button: point at it and it says "Add". Filters move the cards and they always fill the space again.

## When to use
A short catalog (3 to 8 items fits one screen, more makes the grid taller): a shop, a template gallery, a plan or tool picker. Not for long searchable lists.

## Pictures
The drawings are made in code by `<Art kind="notebook|set|timer|pouch|lamp">`: SVG shapes in ink tones, so there are no picture files. Pass `renderArt={(item) => <YourPicture />}` to draw anything else. It gets a box of the right proportions (`item.ratio` = height / width). The sample names and prices are made up.

## Props
| Prop | Default | Notes |
|---|---|---|
| items | 5 samples | `{id, name, category, price, note, art?, ratio?, alt?, sizes?, defaultSize?, tall?, small?, big?}` |
| brand | "quantlab" | "" hides it |
| categories | from items | filter order |
| showFilters, showCart, cartCount | true, true, 0 | |
| openId | uncontrolled | item id or null |
| height | `min(720px, 100dvh)` | any CSS height for the wide layout, header included |
| formatPrice | `$` + number | |
| text | English | all labels |
| renderArt | none | your own drawing |
| onAddToCart | none | may be async; throw to show "Could not add it." and Retry |
| loadTime | 700 | minimum ms of the spinner |
| onOpenChange, onSizeChange, onFilterChange, onCartClick | none | callbacks hear people, never the demo tour |
| autoplay, autoplayIdle | false, 6000 | demo tour, stops on touch, resumes after idle |
| backdrop | false | adds page color and padding |

Set `--pgd-page` (default `--ql-bg`) to the color of the page behind the grid. It paints the 6px gap between cards.

## Layout rules (computed in JS, moved by CSS transforms)
- Gap 8px (6px on phones). Up to 3 items: one row of equal cards. 4 to 8 cells: two rows, `ceil(cells/2)` columns. More: four columns.
- One `tall` item gets a card two rows high in the middle column.
- Open card: fills the width minus a side column of small cards (each at most 150px square, in as many columns as needed). The text block (264px wide, bottom right) holds title, note, size pills (44px) and a pill Add to cart button with the price.
- Under 760px of its own width (container query): two columns, the open card is full width and about 1.6 x tall, the others become a row of four squares below.
- Drawing size: min(width x factor, height x factor / ratio). Factors: `small` (default .46), `big` (.82), others while open .72. A closed card nudges the drawing up 12px.

## Motion
Cards: transform, width and height over 1.9 x `--ql-m-move` with `cubic-bezier(.32,.72,0,1)`. Filter pill slides the same way. Hover on a closed card scales the drawing to 1.06. Price pill flips to "Add" with a slide (`--ql-m-move`), fill `--ql-accent`, text `--ql-on-accent`. Add shows an 8 tick spinner, then a drawn tick, then resets after 1.6s. On resize the new sizes apply at once (class `pg-now` turns transitions off for 80ms).

## Rules
- Real buttons everywhere, at least 44px tall, `aria-expanded` on the card button, `role="tablist"` filters with arrow keys. Escape closes and returns focus to the card; Left and Right move to the next card while one is open.
- Hidden panels use `inert` and `visibility`, so keyboard users never reach them.
- 2px `--ql-focus` outline on `:focus-visible`.
- Reduced motion: no tour, transitions about 0.
- Clean up the ResizeObserver, IntersectionObserver and timers on unmount. Fonts, colors, radii and durations come from `--ql-*` tokens.

Credit: adapted from Cue (cuedesign.space), MIT.
