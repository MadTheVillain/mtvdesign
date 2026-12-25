# Helix Ribbon

File: `extras/helix-ribbon-portfolio-scroll/HelixRibbon.tsx` (React + TypeScript + `three`).

## What it is
A full-height WebGL section. A giant word (default "PORTFOLIO") sits behind a looping, twisting ribbon of poster cards that passes in front of and behind it. Scroll, drag or press arrow keys and the ribbon flows; moving the pointer turns it. A pill button top right switches to "double roller" (two rolling cylinders of posters). Four hairline vertical grid lines and a hint sit behind.

## Use it for
A portfolio or showcase landing section. Not for content that must be read (poster text is decoration), and keep to one per page (one WebGL context).

## Props
| Prop | Default |
|---|---|
| word | "PORTFOLIO" |
| hint | "Scroll or drag to explore" |
| toRollerLabel, toRibbonLabel | "Switch to double roller", "Switch to ribbon" |
| renderPoster | (ctx, index 0-6, w, h, palette) => void, replaces the seven drawn posters |
| initialMode | "ribbon" or "roller" |
| idleSpeed | 0.002 (texture drift per frame) |
| height | "100dvh" |
| onModeChange(mode), onFlow(delta, source) | callbacks (source: wheel, drag, key) |

## Exact values
- Camera: fov 45, z = max(1500, 1250 / (0.8284 * aspect)). Helix group rotation z -0.15 (ribbon) or -0.05 (roller, plus y 0.2). Pointer sets target rotation `y = (x - .5) * 2PI`, `x = (y - .5) * .6`, eased by 0.05 per frame.
- Ribbon: 600 segments, centre curve `(sin 2t * 100, cos t * 380, sin t * 300)`, width 280, binormal twisted by `sin t * 90deg`. Texture atlas 512 x (512 * 7), UV v runs 0 to 2.
- Roller: plane 650 x (2 PI * 400) bent into a cylinder of radius 400, two copies at x -350 and +350, atlas 1024 x 2048.
- Flow: `vel += (idleSpeed - vel) * 0.05`; wheel adds `deltaY * 0.0001`, drag adds `dy * 0.001`, keys add 0.03. Texture offset moves by vel.
- Lights: ambient 0.2PI, key 2PI with soft shadow 2048, fill 0.3PI, rim 1.2PI. ACES tone mapping.
- Seven posters are drawn on canvas from resolved tokens (`--ql-text`, `--ql-bg`, surfaces, `--ql-up`, `--ql-down`, `--ql-accent`, `--ql-on-accent`, `--ql-font-display`). Tokens are read with getComputedStyle, and the scene rebuilds when `data-theme` changes.
- Button: pill, 44px high, `--ql-accent` fill, uppercase `--ql-t-12`.

## Rules
- Pause rendering while off screen (IntersectionObserver). Cancel rAF, observers and listeners; dispose geometries, textures, materials and the renderer on unmount.
- Reduced motion: no idle drift or inertia, the ribbon only moves from direct input.
- Stage is focusable (arrow keys) with a 2px `--ql-focus` ring.

Credit: adapted from Cue (cuedesign.space), MIT.
