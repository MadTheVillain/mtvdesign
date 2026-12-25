# Fisheye Chromatic Card Grid

An infinite, draggable grid of cards, rendered in WebGL, bent like a fisheye lens toward the edges of the view with a little red/green/blue color fringing. It drifts slowly by itself. File: `extras/fisheye-chromatic-card-grid/EdgeDistortionGallery.tsx`. Dependency: `three` (plus its `EffectComposer`, `RenderPass`, `ShaderPass` from `three/examples/jsm`).

## When to use
- A gallery, archive or "everything we made" hero where the feel matters more than reading each card.

## When not to use
- Content that must be read or clicked (cards are textures, not DOM). Pages without WebGL.

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| tiles | 6 | How many different tile designs, repeated across the grid |
| draw | built-in art | `(ctx, w, h, index, colors) => void`, paints one 600x750 tile |
| gridSize | 5 | Rows and columns of cards |
| drift | [1, -0.5] | World units per frame, off with reduced motion |
| bend | 0.3 | Fisheye strength, 0 = flat |
| fringe | 0.008 | Color split at the edges, 0 = none |
| height | 720 | Box height, number or CSS string. Width is 100% |
| label | "quantlab" | Small text on each tile |

## How it is built
- Orthographic camera, 2000 world units tall. Cards are 600 x 750 on a 800 x 950 pitch, with a rounded alpha map (radius 40).
- Tiles are canvas textures drawn from the ink, paper and surface tokens. Six designs: disc, arches, rings, stripes, halftone dots, waves.
- One full-screen shader pass: for r = max(|x|,|y|) in clip space, edge = smoothstep(0.75, 1.05, r), position divided by (1 + bend * edge * r^2), and the red and blue channels are sampled one `fringe * edge` step either way along the radius.
- Infinite wrap: each frame any card farther than half the grid from the camera jumps by a full grid width or height.
- Scene background comes from `--ql-bg`, set as a raw (non-converted) color because the pass does no output conversion.

## Interaction
- Drag with pointer events (pointer capture), 1.3 world units per pixel scale, cursor grab and grabbing. Arrow keys move 160 units. The box takes focus with a 2px `--ql-focus` ring.
- Touch scrolling is off inside the box (`touch-action: none`).

## Rules to rebuild it elsewhere
- Resize with a ResizeObserver on the box, not the window. Cap pixel ratio at 2.
- Reduced motion: no drift, and render only when something moved.
- Pause while the tab is hidden. Cancel rAF, remove listeners, dispose textures, materials, geometry, composer and renderer on unmount.
- No outside pictures. Tiles are painted in code.

Credit: adapted from Cue (cuedesign.space), MIT.
