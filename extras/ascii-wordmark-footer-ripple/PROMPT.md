# AsciiFooter: a footer with a giant ASCII wordmark

File: `extras/ascii-wordmark-footer-ripple/AsciiFooter.tsx` (React, no dependencies, default export plus `Demo`).

## What it is
A footer card (max 1280px, `--ql-r-4` corners, `--ql-ring` shadow, `--ql-surface-1` fill). Top row: brand name and tagline, then four link columns. Bottom row: copyright on the left; socials, "Back to top" and a sun / moon toggle on the right. Under it, the brand wordmark spans the full width, drawn from monospace characters (` .:-=+*#%@`) on a canvas, dense where the letter is solid. Its lower 40% melts into a progressive blur (four stacked backdrop-blur layers: 1, 2.5, 6, 9px, each masked to a lower band).

## When to use
The last section of a landing page or docs site that wants one memorable, calm moment. Not for dense app footers, and not where the brand name is very long (the wordmark shrinks to fit the width).

## Props
| Prop | Default | Notes |
|---|---|---|
| brand | "quantlab" | wordmark and name top left, always lowercase |
| tagline, columns, socials, copyright | sample data | columns are `{title, links:[{label, href?, onClick?}]}` |
| backToTopLabel | "Back to top ↑" | "" hides it |
| showThemeToggle | true | |
| defaultTheme / theme / onThemeChange | follow parent | with no value the footer follows the nearest `data-theme` parent until the toggle is used |
| onLinkClick, onBackToTop | scroll to top | |
| ramp | " .:-=+*#%@" | empty to dense |
| stretch | 1.38 | wordmark is drawn 38% taller than the font |
| hoverRadius | 0 | px; 0 means 13% of width, min 120 |
| transitionMs | 1600 | the theme ripple |
| autoplay, autoplayThemeEvery | true, 7000 | demo: invisible pointer glides over the wordmark and the theme flips; stops for good on the first hover, tap or click. Set `autoplay={false}` in an app |
| maxWidth | 1280 | |
| backdrop | false | paints `--ql-bg` around the footer |
| onAutoplayStop | none | Called when the demo autoplay stops |

## Motion, exact values
- Canvas: width of the footer, height 32% of width. Cell width max(5, W/210), cell height 1.5x. A cell is kept when glyph coverage is at least 4%.
- Rest alpha per cell: 0.2 + coverage x 0.34 (light) or x 0.3 (dark), in `--ql-text`.
- Hover: cells within the radius heat up one by one, each after its own random delay (up to 0.35s), cycle through the ramp at 14 steps per second, and go to full ink. A soft shimmer wave (sin power 6) dims some in passing. Leaving cools them back at 1.4 to 3 per second. No color on hover.
- Theme toggle: pill 58x32, knob 26px springs across in `--ql-m-move` with cubic-bezier(.34,1.3,.5,1); sun rotates out, moon rotates in. At the same time a ring spreads from the toggle through the wordmark over 1.6s with a cosine ease in and out; characters within 140px of the ring rotate up to about 0.7 rad and go to full ink, then settle.
- Draw only while something moves (hover, ripple, color fade). Glyphs come from a pre-drawn atlas so a frame only copies small glyph tiles.

## Colors and type
Only tokens: `--ql-surface-1`, `--ql-text`, `--ql-text-3`, `--ql-hairline`, `--ql-surface-3` (toggle track), `--ql-focus` (focus ring). The wordmark uses `--ql-font-display`, weight 800. Glyphs use the system monospace stack. Canvas colors are read from computed styles, so a theme change must re-read them.

## States and rules
- Links and the toggle are at least 44px tall, with a 2px `--ql-focus` outline on `:focus-visible`.
- Toggle has `aria-pressed` and a label that names the action. The canvas has `role="img"` and the brand as label.
- Under `prefers-reduced-motion: reduce`: no autoplay, no hover scramble, no ripple, and the canvas is drawn once (redrawn only on resize or theme change).
- Under 760px: two link columns, the brand row spans both, bottom row stacks.
- Clean up on unmount: cancel the rAF, disconnect the ResizeObserver, remove pointer listeners.
- SSR safe: window, canvas and fonts are touched only in effects. Rebuild the cells when `document.fonts.ready` resolves.

Credit: adapted from Cue (cuedesign.space), MIT.
