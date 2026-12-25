# Portal Card

File: `extras/portal-card-flythrough/PortalCard.tsx` (React + TypeScript + `three`, no images).

## What it is
A rounded card that is a window into a 3D world. Behind the glass is a dusk landscape at real depth: sky gradient, sun with a glow, stars, five soft hill layers (far to near) and a tree. When the pointer moves, the card turns, and the near hills slide past the far ones. Click the card (or press Enter): the camera flies through the glass, the world fills the screen and you look around with the pointer. Click again or press Esc to fly back out.

## Use it for
A hero card, a featured item or a "step inside" teaser. Not for several on one page (one WebGL context each) and not for text-heavy cards: the title is baked into a texture.

## Props
| Prop | Default |
|---|---|
| title, label | "Dusk", "portal" (title bottom left, label top right) |
| palette | { sky, sun, glow, stars, hills, tree } as CSS colors. Default is built from theme tokens |
| frameColor, textColor | from tokens (`--ql-surface-3`, light end of the ramp) |
| open / defaultOpen | controlled or uncontrolled |
| clickToEnter | true |
| turnX, turnY | 0.42, 0.3 rad |
| lookX, lookY | 0.32, 0.18 rad |
| duration | 1700 ms |
| showStars, showTree | true |
| simulate | true (the card sways by itself until the pointer moves) |
| height | "100vh" |
| onEnter, onExit, onToggle(open) | callbacks |

## How it is built
- Card 1.66 x 2.58 units, corner 0.15, frame 0.042, camera fov about 32 at z 6. The glass is a stencil mask; every world material uses `stencilFunc: Equal` until the camera passes the glass (z below 0.02), then `Always`.
- Layers sit at z -18 (sky), -12 (sun), -10, -7.5, -5.2, -2.6 and -1.0 (hills). A layer at depth z is scaled by `(6 - z) / 6` so it fills the same part of the window. Hills have a feathered top edge made with a vertex alpha ramp.
- Fly-in: `inside` goes 0 to 1 over `duration` with a cubic in-out ease; camera z = `6 + (-0.55 - 6) * ease`. The card squares up (`turn = 1 - min(1, ease * 2.2)`) and looking around starts at 70% of the way.
- Colours: a dark end and a light end are read from the tokens (they swap with the theme). Sky and hills are mixes between them; the scene rebuilds when `data-theme` changes. Stars use a fixed seed so they never move.

## Rules
- Dispose every geometry, material and texture and the renderer on unmount; cancel rAF, remove window listeners and the observer.
- The root is `role="button"`, focusable, with a 2px `--ql-focus` ring; Enter or Space toggles, Esc exits.
- Reduced motion: no self sway, the fly happens instantly.

Credit: adapted from Cue (cuedesign.space), MIT.
