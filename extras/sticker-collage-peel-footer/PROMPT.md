# Sticker Collage Peel Footer

A scroll-peel footer. Your page covers the first screen. As you scroll it slides up and uncovers a footer panel that was sitting underneath: three contact columns, a giant wordmark whose letters pop in one by one, and playful stickers that wiggle on hover. File: `extras/sticker-collage-peel-footer/StickerFooter.tsx`. No dependencies.

## When to use
- The last section of a marketing or portfolio page, where the ending should feel like a reveal.

## When not to use
- Pages that need a normal footer in the document flow, or that have content after it (the footer is `position: fixed` to the viewport). Use `autoplay` to contain it in a box instead.

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| wordmark | quantlab | The giant word, one span per letter |
| mainChildren | a "scroll down" note | Your page above the footer |
| navLogo, navCenter | quantlab, journal | Top bar of the page section |
| contactEmail | hello@example.com | Mailto link |
| location | two example lines | Two text lines |
| mapsUrl | none | Adds an "Open map" link when set |
| socials | three links labelled 01 to 03 | `{ label, href }[]` |
| headline | let's build something good together | Left column |
| onStickerClick | none | Gets "star", "smiley", "heart", "hands", "100" or "camera" |
| autoplay | "auto" | true: peels up and back by itself inside a box. "auto": only where the page cannot scroll |
| autoplayHold, startOpen | 3200, false | Hold time on the footer, begin uncovered |
| height | 100vh | Box height in autoplay mode |

## Values
- Page section: `--ql-bg`, min height 100vh, soft shadow underneath. Footer panel: `--ql-accent` fill (ink in light, ivory in dark), text `--ql-on-accent`, radius `--ql-r-4`, 8px from the screen edges, `--ql-lift` shadow.
- Pills are inverse (on-accent fill, accent text). Contact links and the round social buttons are 44px high.
- Wordmark font size is `100cqw / (letters * 0.56)`, so any word fits the panel width. Weight 800, tracking -0.05em, rotated -3deg. Each letter fades and rises from translateY(100px), scale .8, rotate 10deg, over twice `--ql-m-move`, 80ms apart, with overshoot easing cubic-bezier(.175,.885,.32,1.275).
- Six stickers, all from tokens: star, smiley, heart, hands, 100 tile, camera. Hover scales 1.15 and tilts 5deg. They are real buttons with labels.
- Scroll mode: a spacer of 100vh keeps the page tall, an IntersectionObserver (threshold 0.1) shows the letters when the spacer is in view.
- Autoplay loop: rest 1400ms, peel up 1700ms, hold, slide back 1500ms, cubic ease in out.
- Under 900px the columns stack, under 600px stickers scale to 0.75. Reduced motion: letters are visible at once, no hover motion, autoplay holds on the footer.

## Rules to rebuild it elsewhere
- Stack the page above the fixed footer with z-index, never animate the footer itself.
- Colors from tokens only, focus ring 2px `--ql-focus`. Clean up the observer and rAF on unmount.

Credit: adapted from Cue (cuedesign.space), MIT.
