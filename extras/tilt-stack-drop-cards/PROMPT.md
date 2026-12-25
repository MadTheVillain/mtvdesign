# Tilt Stack Drop Cards

File: `extras/tilt-stack-drop-cards/TiltDrop.tsx`. React + TypeScript, no deps, classes prefixed `tdcs-`.

## What it is
Seven portrait cards stacked like a hand of photos. The front card is straight; each card behind peeks 20px higher, is 5% smaller and leans -6 / +6 / -6 degrees in turn. Click the stack (or focus it and press Enter or Space) and the front card drops off the bottom with a 15 degree tumble while fading out, the rest move forward one place, and the dropped card reappears at the back, coming down from above. Each card has a picture drawn in code, a name and status on top, and a handle, time and an "+ Add" button at the bottom.

## When to use
Member or asset pickers, onboarding teasers, "next up" cards.
## When not to use
Lists where people need to see all items at once.

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| cards | 7 demo cards | `{ name, art, handle, status, time }`; `art` is a whole-number seed for the picture |
| ctaLabel, addedLabel | "+ Add", "Added" | Button texts |
| tilt | 6 | Degrees behind the front card |
| peek | 20 | px each card shows above the next |
| scaleStep | 0.05 | Shrink per place |
| dropRotate | 15 | Degrees of the tumble |
| duration | 600 | ms for one deal |
| interval | 2500 | ms between auto deals |
| autoplay | false | Deal on a timer; a real click, wheel, touch or key pauses it for `autoplayIdle` |
| autoplayIdle | 6000 | ms of calm before autoplay resumes |
| onDeal(card, nextFront), onAddMember(card, added) | none | Callbacks |

## Exact values
- Stack 320 by 420px (280 by 380 under 500px, 240 by 330 under 380px), pushed down 70px, `perspective: 1200px`.
- Card: 8px radius, 12px padding, `transform-origin: center 120%`, transition `transform` and `opacity` over `--dur` with `cubic-bezier(.22,1,.36,1)`.
- Place i transform: `translateY(-i*peek) scale(1 - i*scaleStep) rotateZ(+-tilt)`. Dropped card: `translateY(120cqh) rotateZ(dropRotate)` and opacity 0. Returning card: `translateY(-50px) scale(.8)` with no transition for one frame.
- The root is a size container so `cqh` works. Picture is 4 layered wave paths and a pale sun in `--ql-text` at rising opacity over `--ql-surface-3`.
- Button: 44px tall, `--ql-accent` fill, 12px radius. Back cards are `aria-hidden` and their buttons leave the tab order.

## Rules for rebuilding
- A busy flag blocks a new deal while one is running.
- Clear every timer and listener on unmount.
- Reduced motion: no autoplay, transitions drop to 1ms.
- Focus ring 2px `--ql-focus` on the stack and the button.

Credit: adapted from Cue (cuedesign.space), MIT.
