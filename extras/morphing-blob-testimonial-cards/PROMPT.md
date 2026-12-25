# Morphing Blob Cards

File: `extras/morphing-blob-testimonial-cards/BlobCards.tsx` (React + TypeScript, no dependencies).

## What it is
A heading with supporting text on the right, over a horizontal row of testimonial cards (quote, short text, avatar, name, role). Hover, focus or tap a card: it scales to 1.05 and lifts 10px with a springy ease, and a blurred four-stop gradient blob rises from its bottom edge and keeps morphing. A small toggle at the top switches the blob tone: Ink, Stone, Up (green) or Down (red).

## Use it for
Testimonials, review quotes, short feature cards. Not for long text (cards are fixed height, 420px).

## Props
| Prop | Default |
|---|---|
| title | ReactNode, wrap one word in `<em>` for the dim accent |
| intro | string |
| cards | [{ quote, text, name, role, art? }] (art is the seed of the generated avatar) |
| palettes | partial map tone -> 4 CSS colors |
| toneLabels | { ink, stone, up, down } |
| defaultTone | "ink" |
| initialHot | number or null (card that starts raised; Demo uses 1) |
| showToggles | true |
| cardHeight | 420 |
| height | min height of the section, "100vh" |
| onToneChange(tone, stops), onCardClick(card, index) | callbacks |

## Exact values
- Card: min-width 270px, flex 1, radius `--ql-r-3`, `--ql-surface-1`, `--ql-ring` shadow, hover shadow `--ql-lift`. Transform ease `cubic-bezier(.34,1.56,.64,1)` over 1.2x `--ql-m-move`.
- Blob: absolute, bottom -60px, sides -40px, height 65%, blur 25px (18px under 640px), starts opacity 0 and translateY(60px), reveals over 1.25x and 1.5x `--ql-m-move` with `cubic-bezier(.2,.8,.2,1)`.
- Morph: 3s ease-in-out infinite alternate between three border-radius shapes (`40% 60% 70% 30% / 40% 50% 60% 50%`, `70% 30% 50% 50% / 30% 40% 70% 60%`, `30% 70% 40% 60% / 60% 30% 50% 70%`) while `background-position` slides 0% to 100% on a 250% gradient.
- Tones are built with `color-mix` from tokens: ink uses `--ql-text` at 16 to 44% over `--ql-surface-1`, up and down use `--ql-up` and `--ql-down` at 26 to 70%. Keep blobs light so name and role text stays readable.
- Heading `--ql-t-40` (28px under 640px), weight 500, letter-spacing -0.045em. Layout follows the component width with container queries (900px stacks the header, 640px tightens padding).

## States and rules
- Card is `role="button"` with tabIndex 0 and aria-pressed; Enter or Space toggles the raised state. Touch: tap toggles, `:active` shows the blob.
- Toggle buttons are 44px high pills. Focus ring 2px `--ql-focus`.
- Reduced motion: no scale, no morph, the blob just fades in.

Credit: adapted from Cue (cuedesign.space), MIT.
