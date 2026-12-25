# Interactive Card Sphere

A field of cards on a transparent sphere. Each card's edges melt into a soft blur. Drag, flick, scroll or use the arrow keys to turn it. It coasts, then settles one large "hero" card at the front. File: `extras/interactive-card-sphere/CardSphere.tsx`. No dependencies (DOM and CSS transforms, no canvas rendering).

## When to use
- A landing or showcase section that lets people browse a set of items in a playful way.

## When not to use
- Where the cards need real text or links (the art is an image). Small boxes under 320px high.

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| designs | 6 | Number of different card designs, repeated round the sphere |
| draw | built-in art | `(ctx, w, h, index, colors) => void`, paints one 420x525 card |
| edgeBlur | 26 | Px of blur at the very edge of a card at base size, 0 = sharp |
| label | "quantlab" | Small text on each card |
| onSettle | none | Called with the hero index 0 to 7 when one settles in front |
| className, style | none | The root fills its parent, so give the parent a height |

## Build
- 8 hero cards at about 390 to 420 x 495 to 533 px, placed on a Fibonacci sphere. Up to 64 small cards, 110 to 230 px wide, seeded so the field is identical every time. Small cards that sit within 0.9 dot product of a hero are skipped.
- Sphere radius 1, camera distance 2, scale unit `u = min(width, 0.8 * height) / 720`. The sphere is stretched into an ellipsoid so it fills wide boxes.
- Rotation is a quaternion. Each card gets a perspective transform plus a small tilt toward the centre and its own rotation (up to 4 degrees on small cards, 1.5 on heroes). Heroes only grow near the front.
- Each card is two layered images: sharp, plus a blurred copy masked to show only near the edges.
- Colors come from the tokens at mount: ink `--ql-text`, paper `--ql-surface-1`, paper 2 `--ql-surface-3`.

## Motion
- Drag follows the pointer with eased steps. Release flicks with the last 90ms of speed, decaying by 0.915 per 1/30 s.
- When speed falls under 1.6, it snaps to the nearest hero with the curve cubic-bezier(0.25, 0.75, 0.2, 1) over 620ms plus 340ms per radian.
- Click a hero (move under 6px) to bring it to the front. Hover grows a card 4%.
- Arrow keys give a push. Wheel turns it, and the page does not scroll while the pointer is over it.
- Reduced motion: no coasting, snaps in one frame, and the loop draws only while something changes.

## Rules to rebuild it elsewhere
- Write styles straight to DOM nodes from one rAF loop, no React re-renders. Skip frames when nothing moves or the tab is hidden.
- The box has `tabIndex=0`, a 2px `--ql-focus` ring and an aria-label. Clean up listeners, the observer and rAF on unmount.
- No outside pictures: draw the card art on a canvas.

Credit: adapted from Cue (cuedesign.space), MIT.
