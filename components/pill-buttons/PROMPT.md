# Pill Buttons

The quantlab button set. Flat ink primary, quiet outline, text button, icon button, each in two sizes, with disabled and busy states.

## When to use
- Any action: save, cancel, export, open. One primary per view, the rest quiet or text.
- Use the text variant for low weight actions like "Skip for now". Use icon for toolbars.

## When not to use
- Navigation tabs or filters (use Segmented Switch). Destructive confirmations need their own wording, not a red button.

## Where
`components/pill-buttons/PillButtons.tsx`. Copy that one file and `tokens/tokens.css`.

## Props
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| variant | primary, quiet, text, icon | primary | |
| size | md, sm | md | sm has a smaller font and padding, same 44 px target |
| busy | boolean | false | shows three bobbing dots, hides the label, ignores clicks |
| disabled | boolean | false | opacity 0.45, ignores clicks |
| onClick | (e) => void | none | not called while busy or disabled |
| href | string | none | renders an anchor (inactive while busy or disabled) |
| label | string | none | aria-label, required for icon |
| children | node | none | text or an inline SVG |

## Exact values
- Shape: pill (`--ql-r-pill`), min-height 44 px, padding 0 18 px (sm: 0 14 px), gap 8 px.
- Type: 550 weight, `--ql-t-14` (sm `--ql-t-13`).
- Primary: `--ql-accent` fill, `--ql-on-accent` text, inset top highlight rgba(255,255,255,.18), soft neutral drop shadow. Hover mixes 14% of `--ql-bg` into the fill.
- Quiet: transparent, inset 1px `--ql-hairline-strong`. Hover fills `--ql-surface-2`.
- Text: min 44 x 44, `--ql-text-2`, underline 4 px offset with `--ql-hairline-strong`, hover goes to `--ql-text`.
- Icon: 44 px circle, `--ql-text-2`, hover `--ql-surface-2`.
- Press: scale 0.96 over `--ql-m-press` (150 ms). Color and shadow changes `--ql-m-fast` (160 ms).
- Busy dots: 5 px, 1000 ms loop, 120 ms stagger, rise 3 px, `--ql-ease-move`.
- Focus: 2 px `--ql-focus` outline, 2 px offset.

## States
default, hover (pointer only), pressed, focus-visible, disabled, busy. Busy keeps the button width so nothing jumps. Busy also sets aria-busy.

## Reduced motion
No transitions, no press scale. The dots stand still with the middle one brighter.

## Rules to rebuild
1. Keep tokens and the 44 px target. Never use color other than ink on the primary.
2. A busy or disabled button must not fire its handler. Do not rely on the visual state alone.
3. Keep the label in the layout when busy (hide with opacity) so the width does not change.
4. Icons are inline SVG, 18 px, stroke 1.8, currentColor.
