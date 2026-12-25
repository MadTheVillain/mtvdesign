# Retainer Pricing and Reserve Modal

File: `extras/lime-retainer-pricing-reserve-modal/LimePricing.tsx`. React + TypeScript, no dependencies, CSS inside the file under `.lmp`.

## What it is
An editorial pricing section: a big heading and short quote on the left, and on the right a pill tab switch with a plan card. Tab one is a fixed monthly plan with a price. Tab two is a team plan with a seats slider (live total), need chips and a notes box. Both main buttons open one reserve modal (phone and email, inline checks, then a thank-you).

Use it for a waitlist or "talk to us" pricing page. Do not use it for real checkout: nothing is sent anywhere, `onReserve` hands you the values.

## Props
| Prop | Default | Meaning |
|---|---|---|
| tag, heading, quote, trust | text | left column copy, heading splits on "\n" |
| avatars | 4 | count of generated avatar circles (max 6) |
| monthly | object | title, desc, price, period, cta, note, features[] |
| custom | object | title, desc, cta, note, features[] |
| tabs | Monthly / Team | tab labels |
| seats | 2..30, value 5, price 12 | slider range and made-up price per seat |
| tiers, chips | arrays | label under the slider, need chips |
| modal | object | eyebrow, title, desc, submit, footer, doneTitle, doneText |
| defaultPlan | "monthly" | starting tab |
| onPlanChange, onSeatsChange, onChipsChange, onOpen, onClose, onReserve | none | callbacks |

## Exact values
- Layout: container 1100px max, two columns 340px and 1fr, gap 72px, page padding 56px 40px. Below 860px of container width it is one column and the heading drops to the 40 size token. Features go to one column.
- Heading: 56 token, weight 500, line height 1.04, letter spacing -.04em.
- Tabs: a pill track (surface-2) holding two 44px pills; the active one is ink (`--ql-accent`) with `--ql-on-accent` text. Arrow keys switch tabs.
- Card: surface-1, radius `--ql-r-4`, padding 44px, shadow `--ql-ring`. It fades in and rises 6px on tab change (move token).
- Slider: 44px tall hit area, 4px track drawn with a gradient (ink up to the value, hairline-strong after), 24px round ink thumb with a surface ring. Total = seats x price.
- Buttons: 48px pill, ink fill. Chips: 44px pills, active chip is ink. Inputs: 48px, radius `--ql-r-2`, error uses `--ql-down` and its wash.
- Live dot uses `--ql-up` and pulses.
- Modal: fixed overlay (35% text colour mix, 6px blur), card 420px max, radius `--ql-r-4`. It enters from -60px, rotated -4 degrees, scale .94 and settles over 700ms with `cubic-bezier(.22,1,.36,1)`, then drifts 6px forever. Closed overlay is `visibility: hidden` so it cannot be tabbed into.

## Behaviour rules
- Phone needs at least 7 digits, email a basic pattern. Errors clear as you type.
- Opening remembers the focused element and focuses the phone field; Escape or the backdrop closes and returns focus. After a good submit the thank-you shows for 2.6s, then closes. Clear all timers on unmount.
- Reduced motion: no drift, no entry animation, no pulse.

Credit: adapted from Cue (cuedesign.space), MIT.
