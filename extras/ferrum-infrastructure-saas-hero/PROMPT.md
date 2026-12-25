# Ink Infrastructure Hero

File: `extras/ferrum-infrastructure-saas-hero/Ferrum.tsx` (React + TypeScript, no dependencies).

## What it is
A self-contained scrolling landing section. An ink hero (accent fill, inverts in dark theme) with a faint vertical rule pattern and a slow light sweep, a character-by-character blur-in H1 with a softer second line, and a trust row. A big rounded card (top corners 1.5x to 2x `--ql-r-4`) scrolls up over the hero. Inside the card: a word-by-word revealed intro paragraph, two pill CTAs, a hairline divider with dots, a mission paragraph (also word reveal) and a 4-column stat strip.

## Use it for
The top of a product landing page. Not for apps with their own scroll container nesting rules: it scrolls inside itself (give it `height`).

## Props
| Prop | Default |
|---|---|
| logo | "quantlab" (drawn with a period) |
| nav | Platform, Solutions, Docs, Changelog (hidden under 768px) |
| accessLabel, eyebrow, titleLine1, titleLine2, trustText | demo copy |
| introLabel, intro, sub, primaryLabel, secondaryLabel | demo copy |
| missionLabel, mission | demo copy |
| stats | [{ value, label }] x4, fake numbers |
| height | "100vh" |
| onNavClick(label, index), onGetAccess, onPrimary, onSecondary | callbacks |

## Exact values
- Root is a size container (`container-type: size`); hero height = 85% of root height (`100cqh`), the scroller starts with a spacer of the same height so the card begins at the bottom 15%.
- H1: `--ql-t-28` under 420px, `--ql-t-40` default, `--ql-t-56` from 768px, 1.25x that from 1024px. Weight 500, letter-spacing -0.045em, line-height 1.02.
- Chars: each letter fades from opacity 0, translateY 14px, blur 8px; delay `0.06s + index * 0.022s`; duration 1.75x `--ql-m-move`; easing `cubic-bezier(.16,1,.3,1)`.
- Words: translateY 10px, blur 4px, delay `index * 0.02s`; start when the paragraph is 25% visible (IntersectionObserver).
- Sweep: a 105deg highlight band, 9s loop, starts after 5s, `cubic-bezier(.6,0,.4,1)`.
- Hero colours come from `--ql-accent` and `--ql-on-accent`; card from `--ql-surface-1`; text `--ql-text`, `--ql-text-2`, `--ql-text-3`. Status dots use `--ql-up`.
- Buttons are pills, 44px high. Access button: on-accent fill with an ink round icon.
- Wheel and touch moves on the hero are forwarded to the scroller, because the hero sits under it.

## Rules
- Clean up timers, observers and listeners on unmount. "Get access" smooth-scrolls to the CTAs (instant under reduced motion).
- Reduced motion: no reveals (everything visible), no sweep.
- Focus ring 2px `--ql-focus`. Scroller is focusable for keyboard scrolling.

Credit: adapted from Cue (cuedesign.space), MIT.
