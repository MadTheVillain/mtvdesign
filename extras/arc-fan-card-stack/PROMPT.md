# Arc Fan Card Stack

File: `extras/arc-fan-card-stack/ArcFan.tsx`. React + TypeScript, no dependencies, CSS inside the file under `.afan`.

## What it is
A stack of art cards. At rest only the centre card shows. On hover or focus the others come out of a blur and spread on a gentle arc. Click a card to raise it along its tilt and show its number above it.

Use it for a small set of featured items, a gallery teaser, or a hero object. Do not use it for more than about 7 cards or for content that must always be readable at once.

## Props
| Prop | Default | Meaning |
|---|---|---|
| cards | 5 seeds | `{ seed, alt? }`, art is drawn from the seed |
| cardWidth | 200 | px, height is 4/3 of it |
| angle | 8.5 | degrees per step from centre |
| pivot | 4.5 | arc centre below the card, in card heights |
| restScale / leadScale / sideScale | .95 / 1.04 / .03 | sizes |
| blur | 6 | px, hidden cards at rest |
| lift | 26 | px a raised card rises |
| duration | token move x 2 (800ms) | open and close |
| stagger | 50 | ms per step outwards |
| openOn | "hover" | "hover", "click" or "always" |
| open, selected, defaultSelected | none | controlled state |
| showNumbers, pad | true, 2 | "01" label |
| autoplay | false | demo loop, stops on any touch, off for reduced motion |
| backdrop, height | false, 420 | page colour behind, box height |
| onOpenChange, onSelect, onCardClick | none | callbacks |

## Exact behaviour
- Every card rotates around one shared point: `transform-origin: 50% (pivot x 100)%`. That makes the arc: outer cards sit lower and lean more.
- Open: card i turns `(i - mid) x angle` degrees. Centre scales 1.04, each step out loses .03. Size lives on an inner face element so it never moves the arc.
- Rest: non-centre cards scale .95, blur 6px, opacity 0, no pointer events. Centre stays on top, then inner pair, then outer pair (z-index).
- Easing `cubic-bezier(.16,1,.3,1)`. Transform and face scale take 800ms, blur 75% of that, opacity one move token, stagger 50ms per step beyond the first.
- Raised card: `translate: 0 -26px` over 1.25 move tokens. Number: 14px token size, weight 500, text-3 colour, 14px above the card, fades in with a 6px rise.
- ResizeObserver scales the whole fan down when its box is narrower than the open span, so there is never sideways scroll.
- Autoplay: open, raise each card for 1.1s, drop, close, loop. Clear every timer on unmount.

## Look
Cards: radius `--ql-r-4`, face `--ql-surface-2`, shadow `--ql-lift`. Art: SVG tile from a seeded random function, a gradient between ink and ivory mixes (`color-mix` of `--ql-text` and `--ql-surface-2`), one of three shapes (circle pair, wave lines, rotated rounded squares) and a dot grid. No images are used.

## Accessibility
Each card is `role="button"`, `tabIndex=0`, `aria-pressed`. Enter or Space raises it. Focus ring is 2px `--ql-focus`, 3px offset. A polite live region announces the raised card. Reduced motion: transitions drop to near zero and blur is removed.

Credit: adapted from Cue (cuedesign.space), MIT.
