# Cloth Card

A print on a piece of woven cloth hanging from two pins. It is a real cloth simulation in WebGL (three.js): it sags between the pins, sways in soft wind, ripples when the pointer sweeps over it and stretches when grabbed. Tap or press Enter and the pins let go, the cloth falls away and the next print drops in on new pins. File: `extras/cloth-card/ClothCard.tsx`. Dependency: `three`.

## When to use
- A hero or showcase moment where one object should feel physical and playful.
- Cycling through a few prints, posters or product art.

## When not to use
- Lists or dense UI. Pages that must work without WebGL (the component renders nothing if WebGL fails, so provide a fallback).

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| items | 3 built-in prints | `{ art?: number, draw?: (ctx, w, h, colors) => void, alt?: string }` |
| startIndex | 0 | First item |
| hint | "Tap" | Small label at the bottom, "" hides it |
| widthShare / narrowWidthShare | 0.4 / 0.7 | Cloth width vs box width (narrow under 700px) |
| heightShare | 0.58 | Max cloth height vs box height |
| aspect | 0.78 | Width over height |
| pinInset | 0.2 | Pins pulled in from corners, top sags |
| stiffness | 0.12 | 0 silk, 0.3 canvas |
| gravity, wind, gusts | 1500, 380, 900 | Simulation forces |
| mouseWind | 1 | Pointer push strength |
| grabRadius | 38 | Pixels |
| weave, weaveSize, sheen, roughness | 0.22, 12, 0.85, 0.86 | Fabric look |
| showPins, pinColor, pinSize | true, text token, 5 | Pin color is any CSS color |
| dropDuration | 900 | ms for the new cloth to drop in |
| simulate, simulateInterval | false, 4200 | Auto advance until touched |
| backdrop | false | true fills with `--ql-bg` |
| height | 640 | Box height, number or CSS string |
| onChange, onTap, onGrab, onRelease | none | Callbacks |

## How it is built
- Grid of 34 x 44 points, verlet integration at a fixed step of 1/60, 16 constraint passes per frame. Structure and shear links at full strength, bend links (two apart) scaled by `stiffness`. Two pinned points on the top row (third from each end).
- Camera: perspective, 30 degrees, placed so one world unit equals one CSS pixel at z = 0.
- Material: physical, double sided, sheen, plain-weave normal map made on a 128px canvas (8 threads, seeded) and tiled.
- Prints are canvas textures, 768px wide. Colors come from tokens: ink `--ql-text`, paper `--ql-surface-1` to `--ql-surface-3`, label `--ql-text-3`. Read once at mount.
- Press near a point grabs it, a quick press under 6px of travel and 320ms is a tap. Arrow right, Space and Enter also advance.
- Resize rebuilds the cloth after 90ms and pre-settles it.

## Rules to rebuild it elsewhere
- Cleanup: cancel rAF, timers, observers, listeners, dispose textures, geometry, materials and the renderer.
- Reduced motion: no wind, pre-settle 900 steps, and the render loop idles until the pointer or keyboard touches it.
- Focus ring: 2px `--ql-focus`. The whole box is the button, so it is far over 44px.
- Never use outside pictures. Draw prints in code.

Credit: adapted from Cue (cuedesign.space), MIT.
