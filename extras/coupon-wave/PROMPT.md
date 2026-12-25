# CouponWave: an order card with a discount code field and a soft wave

File: `extras/coupon-wave/CouponWave.tsx` (React, no dependencies, default export plus `Demo`).

## What it is
A checkout card (width 440px by default, `--ql-r-4` corners, `--ql-lift` shadow, `--ql-surface-1` fill). Order lines, a discount code field, a "You save" row, a big rolling total and a pill Pay button. When a valid code is applied, the Apply button opens into the applied code and one ink-colored liquid wave leaves it, crosses the card and fades out.

## When to use
Checkout, upgrade or invoice cards where one small success moment is wanted. Not for long carts, and not as proof of a discount: always check the code again on your server when you charge.

## Props
| Prop | Default | Notes |
|---|---|---|
| items | two sample lines | `{name, price}[]`, fake data |
| currency, locale | "USD", "en-US" | `Intl.NumberFormat` |
| codes | `{WINTER25:{percent:25}, SAVE10:{percent:10}}` | a discount is `{percent?, amount?, label?}` |
| onApply | none | your own check; return a discount, null (wrong) or a string (error text). Replaces `codes` |
| onApplied, onRemove, onPay | none | receive `{code, subtotal, saved, total}` |
| defaultCode | none | a key of `codes` that starts applied, with no wave |
| showPay, uppercase | true, true | |
| waveSpeed, waveStrength | 1, 1 | strength 0 to 1.3 |
| width | 440 | px |
| sound, volume | false, 0.8 | small sounds made with WebAudio, only on what a person does |
| autoplay, idleDelay | false, 6000 | demo tour; stops on any click or key, resumes after idleDelay |
| labels | English | field, apply, save, total, pay, remove, invalid, failed, percentOff, amountOff |
| backdrop | false | paints `--ql-bg` around the card |

## Flow and exact values
1. Type a code, press Apply or Enter. A spinner (8 ticks, 0.8s) replaces the Apply label. The check always lasts at least 550ms.
2. Success: the button shape (a clip-path inset, 88px wide pill at the right) grows to the whole field over 1.4 x `--ql-m-move` with `cubic-bezier(.52,.16,.24,1)`. The tick draws, the code and "25% off" fade in. The card dips to scale .988 for 620ms.
3. The wave: one WebGL fragment shader on a canvas that covers the card. Origin is the right end of the field. The front travels 1080px in 2.4s with a power 1.5 ease out. Noise bends the front. Six colors are mixed from `--ql-text` and `--ql-surface-1` (greys, never a hue). Blend: `multiply` on light surfaces, `screen` on dark ones. The canvas edge fades over about 18px. The canvas exists only while the wave runs, then the WebGL context is released.
4. As the front reaches each text row it is pushed 6px away from the origin and back over 820ms, with a faint offset shadow in `currentColor`. A glint crosses the Pay button.
5. "You save" unfolds (grid rows 0fr to 1fr, `--ql-m-move`) in `--ql-up` color. The total rolls digit by digit (each digit is a column 0 to 9, 40ms stagger, 2.25 x `--ql-m-move`).
6. Wrong code: field shakes (0, -6, 5, -3, 2, 0 px, 360ms), border and wash use `--ql-down` and `--ql-down-wash`, one line of error text, no wave.
7. The cross removes the code and the total rolls back.

## Colors and type
Tokens only: `--ql-surface-1/2/3`, `--ql-text`, `--ql-text-3`, `--ql-hairline(-strong)`, `--ql-accent` and `--ql-on-accent` for Pay, `--ql-up`, `--ql-down`, `--ql-down-wash`, `--ql-focus`. Total uses `--ql-font-display` at `--ql-t-40`. Body text is `--ql-t-16`.

## Rules
- Keyboard: Enter applies, the cross and Apply are real buttons at least 44px tall, 2px `--ql-focus` outline on `:focus-visible`. Result is announced in an `aria-live` region; the total has a screen reader text copy.
- Reduced motion: no wave, no autoplay, no shake, transitions near zero. Everything still works.
- No WebGL: the wave is skipped and the rest works.
- Clean up timers, rAF, the observer and the canvas on unmount. Never set state while rendering. A new submit cancels old timers by a run counter.
- Works from 320px: padding shrinks under 420px and the total gets smaller.

Credit: adapted from Cue (cuedesign.space), MIT.
