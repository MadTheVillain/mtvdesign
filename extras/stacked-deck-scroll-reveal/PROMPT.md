# Stacked Deck Scroll

File: `extras/stacked-deck-scroll-reveal/StackScroll.tsx` (React + TypeScript + `gsap` + `lenis`).

## What it is
A self-contained scroller with three parts: a plain intro screen ("Scroll down"), a pinned section with a deck of cards, and a plain outro ("End, scroll up to replay"). While the deck is pinned, the cards slide up from below into a staggered stack (each 42px lower and 4.5% smaller than the one above). Then the top card flies out to the top left (y -115% of the view, rotate -25deg, scale 0.94) while the cards behind move one place forward. This repeats until the last card is left. Each card: title, index, lede, body, a pill CTA and a generated picture.

## Use it for
A case-study or feature walkthrough where each item gets a full beat of scroll. Not for long text per card, and keep 3 to 7 cards.

## Props
| Prop | Default |
|---|---|
| cards | [{ title, index, lede, body, ctaLabel, ctaHref?, art?, tone: "1" to "5" }]. Without ctaHref the CTA is a button calling onCta |
| introHint, outroHint, sectionTitle | demo copy |
| height | "100vh" (the component scrolls inside this box) |
| initialProgress | 0 to 1 through the pinned deck (Demo uses 0.3) |
| onCta(card, index) | callback |

## Exact values
- Track height = `100cqh * (cards + 1)`; the deck section is `position: sticky; top: 0; height: 100cqh`. No ScrollTrigger needed.
- A paused gsap timeline is scrubbed: `tl.progress((scrollTop - trackTop) / (trackHeight - viewHeight))`.
- Phase 1: each card `to(stackPose(i), { ease: "power3.out", duration: 1.35 })` at `i * 0.06`, then a 0.35 pause. Start pose: `y = 0.72 * viewHeight + i * 42`, `scale = pose * 0.9`, transform origin 50% 0%.
- Phase 2: for card i at `flyAt + i`, duration 1, ease none: front card to `y -1.15 * viewHeight, rotate -25, scale 0.94`; cards behind to `stackPose(index)`. End with a 0.4 pause.
- Deck height `min(62cqh, 540px)` (72cqh under 768px, cards go single column with the picture on top). Card radius `--ql-r-4`, tones from surface tokens (surface-1, 2, 3, and two text-over-surface mixes).
- The pinned section uses `--ql-accent` as ground and `--ql-on-accent` for its title, so it inverts with the theme. Rebuild the timeline whenever the scroller resizes.
- lenis runs on the scroller (`wrapper`, `content`), duration 1.15, easing `min(1, 1.001 - 2^(-10t))`, driven by one rAF loop.

## Rules
- Destroy lenis, cancel rAF, kill the timeline, disconnect the observer, and clear gsap inline styles on unmount.
- Scroller is focusable (`role="region"`) for keyboard scrolling; CTA is 44px high with a 2px `--ql-focus` ring.
- Reduced motion: lenis is off (native scroll), no arrow nudge, no picture drift.

Credit: adapted from Cue (cuedesign.space), MIT.
