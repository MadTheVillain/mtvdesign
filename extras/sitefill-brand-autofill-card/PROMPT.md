# Site Fill Profile Card

File: `extras/sitefill-brand-autofill-card/SiteFill.tsx`. React + TypeScript, no dependencies, CSS inside the file under `.sf`.

## What it is
A form card that fills itself from a website address. Type an address and press "Fill it for me". Every field turns into a soft moving shimmer while the site is read. Then the identity lands first (a round mark that sharpens out of big pixel blocks, the name and handle fade in), and the fields fill one by one, each fading up out of a light blur with "from site" beside its label. Fields that were not found stay empty with "Not found, add it yourself". Every field stays editable and a click on a colour swatch removes it.

Use it in onboarding or profile setup. Do not use it where the lookup result must be trusted without review.

## Props
| Prop | Default | Meaning |
|---|---|---|
| fields | 8 fields | `{ key, label, placeholder?, type? "text" / "area" / "colors", full? }` |
| labels | text map | title, subtitle, buttons, status lines (`{host}`, `{got}`, `{total}` are replaced) |
| defaultUrl | "" | starting address |
| simulate | true | made-up demo data from the domain when there is no `onFetch` |
| onFetch(url) | none | your real lookup, returns `SiteData` (name, category, tagline, about, email, handle, colors, link, logo seed) |
| readDuration, fieldDelay | 1300, 220 | simulate wait and gap between fields, ms |
| autoFill | false | fill `defaultUrl` on mount |
| autoplay, demoUrl, autoplayHold | false, "quiet-desk.example", 3500 | demo loop, stops on the first click or key |
| onFill, onFieldChange, onClear, onContinue, onCancel, onClose | none | callbacks |

## Exact values
- Card: max width 640px, surface-1, radius `--ql-r-4`, shadow `--ql-lift`. Footer is separated by a hairline.
- URL bar: pill on surface-2, 44px input and a 44px ink pill button. The bar shows a 2px `--ql-focus` ring when focused inside.
- Fields: two columns (one under 560px), inputs 44px tall, radius `--ql-r-2`, hairline-strong border. Colours field holds swatches; each is a 44px button with a 24px dot.
- Sequence: shimmer on all fields while reading, then identity lands, wait 360ms, then each field lands with `fieldDelay` between them.
- Shimmer: gradient surface-2 to surface-3 to surface-2, 200% wide, 1.1s linear loop. Landing: `opacity 0, blur 6px, translateY 3px` to clear, 560ms, `cubic-bezier(.2,.7,.2,1)`.
- Mark: drawn in code from a seed number on a 128px canvas (ink gradient plus one shape), then painted at 3, 5, 8, 13, 21, 34 and 128 px, 85ms apart, scaled up without smoothing until the last step.

## Rules
- A run counter cancels stale runs: every step checks it after each wait. Clear all timers on unmount.
- The status line is `aria-live="polite"`. Labels are tied to inputs. Reduced motion: no shimmer, no landing animation, no waits, mark paints at once.

Credit: adapted from Cue (cuedesign.space), MIT.
