# Morphing Pop Like Heart

A like button. At rest it is a quiet outline heart. Point at it and a round halo grows behind it, the heart turns ink and a small tip appears. Click: a tiny filled heart squeezes into a drop (one lobe tucks in), opens back into a heart while swelling past full size and leaning, then settles. The count rolls up beside it and the circle stretches into a pill. Click again and it all reverses. File: `extras/morphing-pop-like-heart/LikeHeart.tsx`. No dependencies.

## When to use
- Like, save or favorite actions on cards, posts and list rows.

## When not to use
- Destructive or high stakes toggles (the pop is playful). Pages that must stay silent by default (turn `sound` off).

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| liked | uncontrolled | Controlled state |
| defaultLiked | false | Start state when uncontrolled |
| count | 0 | Likes from others. Shown number adds 1 while liked, 0 shows no number |
| size | 2 | 1 = 36px button with a 20px heart |
| label, likedLabel | Like, Unlike | Tip text and accessible name |
| showTip, tipDelay | true, 350 | Tip on hover or focus after the delay (ms) |
| popDuration | 640 | ms of the pop |
| swell | 1 | 0 to 1, how much of the swell to keep (peak 1.85x) |
| drop | 1 | 0 to 1, how far it squeezes into a drop |
| colors | tokens | `idle`, `heart`, `halo`, `tip`, `tipText`, `focus` (any CSS color) |
| autoplay, interval, simulate | false, 2400, false | Demo loop that stops on first touch unless `simulate` |
| sound, volume | true, 0.9 | Synthesized pop and shine, on human clicks only |
| disabled | false | |
| onChange, onLike, onUnlike | none | Receive the new liked state and total |

## Exact behaviour
- Heart and drop are the same six cubic curves with different points, so the path can blend between them (blend 0 is heart, 1 is drop). The blend follows the CSS pop animation clock, read from `getAnimations()`, keyframes at 19 frames: 0, 0, .45, .85, 1, .75, .4, .15, 0, 0.
- Pop keyframes: scale from 0.12 up to 1.85 at 45%, back through 0.95 at 90% to 1, with a lean of up to 16deg. Transform origin 50% 84%. Every other like flips the lean and the tucked lobe.
- Button: min 44px, height 2.25em, radius pill. Halo scales from 0.7 to 1 with a small overshoot (400ms). Count column opens with `grid-template-columns: 0fr to 1fr`, 400ms, cubic-bezier(.22,1,.36,1). Numbers slide 100% up or down.
- Colors: outline `--ql-text-3`, filled heart and count `--ql-text`, halo `--ql-surface-3`, tip `--ql-accent` with `--ql-on-accent` text. Focus ring 2px `--ql-focus`, offset 2px.
- Reduced motion cuts the animations to 1ms.

## Rules to rebuild it elsewhere
- Real button with `aria-pressed` and a label that includes the count.
- Clear all timers and the rAF that follows the pop on unmount. Start audio only inside the click handler.
- Give the wrapper enough width for the count: the button never shrinks below its content.

Credit: adapted from Cue (cuedesign.space), MIT.
