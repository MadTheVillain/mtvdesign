# Paper Fold Showcase

One poster on a quiet stage. Hover and the paper bends toward the pointer while a halftone print shows through. Click and it folds diagonally from the bottom-left corner like cloth, flips over and shows the next chapter. File: `extras/paper-fold-showcase/PaperFold.tsx`. Dependency: `three`.

## When to use
- A landing section that steps through a few featured items (editions, releases, case studies), one at a time.

## When not to use
- Long lists, or content that must be selectable text (the poster is a texture). Pages without WebGL (the canvas stays empty).

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| chapters | 6 sample chapters | `{ title, credit, art? }`. `art` picks a built-in poster 0 to 5 |
| draw | built-in posters | `(ctx, w, h, index, colors) => void`, paints one 600x800 poster |
| brand, brandMark | Prints, quantlab | Top-left wordmark: `quantlab. Prints` |
| meta | three short words | Top-right small caps |
| eyebrow | Featured edition | Small line on the poster label |
| labels | English | `chapter`, `photo` (side label), `hint`, `of` |
| grain | true | Fine noise over the stage |
| autoplay, autoplayIdle | false, 6000 | Demo that hovers and folds by itself, stops on first touch |
| onFold, onChapterChange | none | Real clicks only, not the demo |

The component fills its parent, so give the parent a height.

## Layout and tokens
- Stage background `--ql-bg`, text `--ql-text`, small labels `--ql-text-3` (11px, 0.18 to 0.3em tracking, uppercase). Titles use `--ql-font-display`, weight 600, tight tracking.
- Poster is 3:4 and sized `min(30cqw, 380px, 46cqh)`. Under 700px of stage width it grows to 62cqw, side labels hide and the counter shrinks.
- Poster label and roman numeral are pill shapes in `--ql-surface-1` with `--ql-ring`, so they read on any art. They fade out during a fold.
- Focus ring on the poster: 2px `--ql-focus`, offset 8px.

## How the fold works
- A plane with 90 x 90 segments and a custom vertex shader. Fold progress runs 0 to 1 over 1800ms with a sine ease. Ripples travel ahead of the crease, the plane rotates about a tilted Y axis once progress passes a per-column threshold, and the back face mirrors the texture.
- Pointer bend: a smooth falloff of radius 0.6 in UV space pushes Z up. The halftone (rotated 0.35 rad, 6.5px dots) reveals around the pointer and fades out as the fold starts.
- Ambient waves are tiny (amplitude 0.08). The next texture swaps in when the fold ends.
- Reduced motion: no ambient waves, no autoplay, and the loop only draws while hovering or folding.

## Rules to rebuild it elsewhere
- Posters are canvas textures drawn from the tokens at mount. No outside pictures.
- Clean up rAF, listeners, textures, geometry, material and renderer on unmount. Real clicks only (`isTrusted`) stop the demo.
- The poster is a button: Enter and Space fold it.

Credit: adapted from Cue (cuedesign.space), MIT.
