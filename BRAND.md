# quantlab brand

Near monochrome ink on warm ivory. Real depth, quiet movement, pill buttons, big rounded cards, tight display type. Color is only for up and down. Simple, but never empty.

Values below are the tokens in `tokens/tokens.css`. Use the token, never the raw value.

## Voice

- Plain, short English. Say what happened and what to do next.
- Calm. No hype, no exclamation marks, no emoji in the interface.
- No em dashes. Use a period or a comma.
- The wordmark is a text wordmark: `quantlab`, always lowercase, tight tracking (-0.04em), display weight 700. No logo mark.
- A failed read says "Could not load". An empty list says "Nothing here yet". They are never the same state.

## Color

| Token | Light | Dark | Job |
| --- | --- | --- | --- |
| --ql-bg | #f3f2ee | #060606 | the page |
| --ql-surface-1 | #faf9f6 | #0d0d0d | cards |
| --ql-surface-2 | #eeede8 | #141414 | tiles inside cards, inputs |
| --ql-surface-3 | #e5e3dc | #1b1b1b | chips, keys, tracks |
| --ql-text | #111110 | 94% white | main text |
| --ql-text-2 | #4a4944 | 66% white | second text |
| --ql-text-3 | #6d6b64 | 46% white | hints, captions |
| --ql-accent | #111110 | #f2f1ee | the solid button, the selected chip |
| --ql-up / --ql-down | #0b6e4d / #b3261e | #63d2a7 / #f0857d | gains and losses. Nothing else is colored |
| --ql-focus | #3b5bdb | #8fa4ff | keyboard focus ring |

Rules: ink is the accent. Never use green or red for decoration. Never show up or down by color alone; add a sign (+ or -) or an arrow. Washes (`--ql-up-wash`, `--ql-down-wash`) tint a row or a cell, never a whole card.

## Type

- UI: `--ql-font` (Inter, then the system font). Display: `--ql-font-display` (Inter Tight), used for headings and big numbers with tracking from -0.015em (headings) to -0.058em (hero number).
- Scale: 11, 12, 13, 14, 16, 20, 28, 40, 56 px (`--ql-t-11` to `--ql-t-56`). Body is 14. Captions 12.
- Numbers use `font-variant-numeric: tabular-nums`. Money and R never wrap.
- Weights: 400 body, 500 labels, 550 buttons, 600 headings and figures.

## Space and shape

- Page gap 12 to 16. Card padding 20. Row height 56.
- Radius: 8 control (`--ql-r-1`), 12 tile (`--ql-r-2`), 16 card (`--ql-r-3`), 24 panel (`--ql-r-4`), pill 999 for buttons, chips, tabs and nav.
- Depth: a card is `--ql-surface-1` plus `--ql-ring` (a 1px hairline ring), and in dark mode a faint top sheen (`--ql-sheen`). A floating thing uses `--ql-lift`. No colored shadows.
- Touch targets are at least 44 px. A 36 px control gets 44 px of hit area.

## Motion

| Token | Value | Use |
| --- | --- | --- |
| --ql-m-press | 150ms | a finger goes down: scale 0.97 |
| --ql-m-fast | 160ms | color, hover, anything leaving |
| --ql-m-base | 260ms | things arriving |
| --ql-m-move | 400ms | a pill, card or bar changing place or size |
| --ql-m-draw | 900ms | a chart drawing itself, once |

Curves: `--ql-ease-out` cubic-bezier(0.23, 1, 0.32, 1) for entrances, `--ql-ease-move` cubic-bezier(0.2, 0, 0, 1) for moves. Only transform, opacity, clip-path and filter move. With `prefers-reduced-motion: reduce` everything stands still and shows its end state.

## Do

- Put a number big and a label small. Let the number be the loudest thing on the card.
- Use hairlines to separate rows, not boxes.
- Give every control a visible focus ring and a text label or `aria-label`.
- Test in light and dark and at 390 px wide.

## Do not

- Do not add a third accent color, a gradient button or a colored card.
- Do not use real names, emails, photos, logos or real trade results in a demo.
- Do not use em dashes.
- Do not hide a failed load behind an empty state or a zero.
