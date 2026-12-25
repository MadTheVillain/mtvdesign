# 3D Book Carousel

File: `extras/3d-book-carousel-reading-mode/BookCarousel3D.tsx`. Zero deps, React + TypeScript.

## What it is
A row of upright 3D books seen from the front. Only the centered book faces you with its cover; all others show their spine. Drag, wheel or arrow keys move the shelf. Click the centered book to lift it out and swing the cover open to a reading page. The active title shows above the shelf and a thin progress bar sits at the bottom.

## When to use
A reading list, a library of notes, saved reports, a curated shelf on a landing page.
## When not to use
Long lists (more than about 30 books), or anything that needs search or sorting.

## Props
| Prop | Type | Default | Notes |
|---|---|---|---|
| books | Book[] | 13 demo books | `{ title, tone, spineW, h, rotZ?, seed?, isMain? }` |
| initialIndex | number | 7 | Book centered on load |
| onOpenBook | (i, book) => void | none | Fires when a book is opened |
| brand | string | "quantlab" | Wordmark top left |
| label | string | "Library" | Small label top right |
| pageEyebrow | string | "Selected reading" | Small text on the open page |

`tone` is 0 to 100: how much ink goes into the cover. Cover = `color-mix(in srgb, var(--ql-text) tone%, var(--ql-surface-3))`, laid over an opaque `--ql-surface-3` (the text token has alpha in dark mode). Text on the cover is `--ql-on-accent` when tone is 45 or more, else `--ql-text`. `spineW` is clamped to at least 44px so spines stay tappable. `seed` picks one of five generated cover drawings (rings, bars, curves, dots, hills) drawn in SVG.

## Exact values
- Open book width 240px, gap between books 80px, perspective 3000px (2000px under 600px wide).
- Open amount per book: `smoothstep(max(0, 1 - |index - current|))`. Spine rotates 90deg to 0deg, scale to 1.05, z up to 60px.
- Camera: interpolate the center x of the two books around `current`, so the active book is always centered.
- Easing: `current += (target - current) * 0.08` each frame. Reading mode: `openness += (goal - openness) * 0.06`. First half rises (z +150, y -120), second half swings the cover -140deg.
- Wheel adds 0.3 per tick. Drag moves 0.01 per px. Arrow keys step by 1. Escape closes reading mode.
- Close button 44px circle, top right, fades in during reading. Header fades out.
- Fade timing uses `--ql-m-move` (400ms).

## Rules for rebuilding
- Loop runs only while something moves; stop it when settled and restart on input.
- Reduced motion: ease factors become 1 (jump to target), transitions off.
- Each book is `role="button"` with `tabIndex=0`; Enter or Space activates it. Focus ring is a 2px `--ql-focus` outline.
- Listeners attach to the component root, not the window, except mouse move/up and touch end while dragging. Remove them on unmount.
- Never use pictures; covers are generated art.
- Works in light and dark through tokens only.

Credit: adapted from Cue (cuedesign.space), MIT.
