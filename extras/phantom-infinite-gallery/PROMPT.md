# Phantom Infinite Gallery

File: `extras/phantom-infinite-gallery/PhantomGallery.tsx`. React + TypeScript, no dependencies, CSS inside the file under `.pg`. It fills its parent, so give the parent a height (or pass `height`).

## What it is
An infinite grid of art tiles on the page colour, drawn in a gentle horizontal arc (the middle faces you, the sides turn away and fade). A soft veil keeps the area under the cursor clear and dims the rest. Drag to move with throw inertia. Press and hold to zoom out. Click a tile: it lifts out of its slot, lands in the centre at about 1.5x the cell size and types its title, year and note with a blinking caret. The cursor tilts the open card in 3D. Click anywhere to send it back.

Use it for a portfolio or archive browser. Do not use it for content people must scan in order.

## Props
| Prop | Default | Meaning |
|---|---|---|
| items | 19 entries | `{ title, seed, year, desc }`, art is drawn from the seed |
| cellSize | 200 | grid cell in px |
| height | "100%" | box height |
| onSelect(item) | none | a card was opened |

## Exact values
- Grid: 20 x 20 cells rendered around the view, recycled as you move. Cell index = `|(x + 3y) mod n|`. Cell padding 10px, gap under the art 12px. Cells are created in code and removed when out of range.
- Arc: max angle 28 degrees x amount .6. For each cell, dx = (centre - viewport mid) / half width; angle = dx x max; z = -radius (cos(angle) - 1); yaw = -angle. Edge scale = 1 - .25 x dx^2, opacity = 1 - .4 x dx x .6. Stage perspective 1000px.
- Parallax: cells shift by (mid - pointer) x .1, eased .12 per frame, off while dragging.
- Drag: threshold 4px. Throw: friction .92 per 60fps frame, speed limits 80 to 2500 px/s. When speed drops under 1 the throw is folded into the resting offset.
- Press zoom: after 120ms of holding without moving, cell size goes to 70%, pinned on the viewport centre. Release returns it.
- Open card: width min(1.5 x cell, 45% of view, 90% of height / 1.3), height 1.3 x width. Moves from the cell to the centre in .55s `cubic-bezier(.22,1,.36,1)`, scale .6s `cubic-bezier(.34,1.25,.64,1)`. Art on top, caption below (title and year in caps, then note). Typing speeds: title 60ms, year 45ms, note 22ms per letter plus up to 20ms jitter.
- Tilt: up to 10 degrees on each axis from the pointer, eased .14 per frame.
- Look: tiles radius `--ql-r-2` with `--ql-ring`, cell hover `--ql-surface-3`, veil and vignette are mixes of `--ql-bg` (clear radius 340px), card `--ql-surface-1` with `--ql-lift`. Captions in the body font at the 12 size token.

## Rules
- The render loop runs only while something moves (drag, throw, ease, zoom) and sleeps otherwise. Clear all timers, rAF ids, observers and listeners on unmount.
- Keyboard: focusable group; arrows pan, Enter or Space opens the middle tile, Escape closes. A polite live region reads the opened card.
- Reduced motion: no parallax, no inertia, no tilt, caption appears at once, card moves without transition.

Credit: adapted from Cue (cuedesign.space), MIT.
