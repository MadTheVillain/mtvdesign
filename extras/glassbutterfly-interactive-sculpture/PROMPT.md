# Glass Butterfly

File: `extras/glassbutterfly-interactive-sculpture/GlassButterfly.tsx`. React + TypeScript + three. Everything is made in code: no model files, no textures.

## What it is
A 3D glass butterfly that floats, beats its wings and answers your hand. On a dark page it is clear glass with refraction. On a light page it turns into glossy black glass. It follows the theme by reading `--ql-bg`.

Use it as a hero object or a quiet delight on an empty state. Do not use it where the page must be fast on low-end phones, or as the only way to convey information.

## Props
| Prop | Default | Meaning |
|---|---|---|
| background | "auto" | "auto" reads the page token; or force "dark" / "light" |
| interactive | true | lean toward pointer, drag to spin, tap to flutter |
| speed | 1 | wingbeat multiplier |
| turn | .45 | slow self-turn, radians per second |
| size | 1 | scale |
| hint | text | small caption at the bottom, "" hides it |
| onFlutter | none | called on a flutter |
| backdrop | false | paints the page colour behind |

The component fills its parent (width and height 100%), so give the parent a height.

## How it is built
- Renderer: alpha on, ACES tone mapping, exposure 1.15, pixel ratio max 2. Camera: fov 32 at z 6.
- Environment: a black studio scene of white emissive planes (a big soft panel, two thin side strips, top and bottom strips) turned into an environment map with PMREM. The glass reflects only these, so curves and rims catch light.
- Glass material: MeshPhysicalMaterial, transmission 1, ior 1.6, thickness .22, dispersion 4, iridescence .15, clearcoat 1, roughness .04, envMapIntensity 1.8 (dark). Light mode: transmission 0, near-black colour, envMapIntensity .8. The scene background is set to the page colour because the glass refracts it.
- Wings: a closed spline outline, extruded very thin (depth .006) with a rounded bevel (.018), tessellated finely, then bowed (z += k(x^2 + .35 y^2), k .32 fore, .28 hind). Two fore and two hind wings, mirrored on x. Hind wing has 9 thin tube ribs. Body is a capsule, antennae are two tubes.
- Flight: stroke(phase) = .5 - .5 cos(phase + .42 sin(phase)) gives a quick downstroke and slower upstroke. Hind wings lag .38 rad. Wing hinge rotation.y = side x (.55 + (-.77 + 1.6 k) x amp). The pace drifts, and now and then it glides with wings half open. Wings flex: the tip trails the stroke and a soft wave runs along the wing.
- Hand: pointer position eases (rate 3) into lean and drift. Drag adds yaw with inertia (decay .04 per second). A press under 220ms with little movement is a tap and makes a flutter (fast beats and a small hop).

## Rules
- Dispose everything on unmount: geometries, material, environment, PMREM, renderer, observers, listeners, the theme poll interval (400ms) and the animation frame.
- The loop pauses when the element is off screen (IntersectionObserver).
- Reduced motion: no time passes, so the butterfly is still with wings half open.
- Keyboard: the box is focusable (`role="img"`); Enter or Space makes it flutter. Focus ring is 2px `--ql-focus`.

Credit: adapted from Cue (cuedesign.space), MIT.
