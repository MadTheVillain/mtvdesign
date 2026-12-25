# EditorialReader: a magazine in one scroll, in the shape of a phone

File: `extras/phone-shaped-magazine-reader/EditorialReader.tsx` (React + TypeScript, no dependencies, default export plus `Demo`).

## What it is
One phone-shaped screen (390 x 844, corners 1.8 x `--ql-r-4`, `--ql-surface-1`, `--ql-lift` shadow when `backdrop`). It holds a magazine in one scroll:
- A cover: a tall narrow uppercase title (two lines, weight 600, squeezed sideways with `scaleX` to fit), a column of facts ("Words by", name, date, kind), a small text intro, a pill Subscribe button, and one big drawing.
- The article: a larger first sentence, body paragraphs, a huge squeezed quote, more text, then a zoomed detail of the cover drawing.
- The end: title, writer, date, and two round buttons (like, share).
- The next title sits below, cut in half by the screen edge. Pull the page up past it and that title travels to the top and becomes the next cover.
A thin bar on top shows minutes left and a progress line.

## When to use
Long reading in a narrow column: stories, release notes, journal entries, onboarding tours. Not for dense tables or forms.

## Pictures
The drawings come from `<Cover seed>`, a generative SVG on a 100 x 125 grid in ink tones: seed 0 is tall flowers, 1 is a horizon with a pale disc, 2 is rows of rounded shapes like a flock. Each article has `art` (a number) and an optional `detail` crop (`{zoom, x, y}`, 0 to 1 point in the middle). Pass `renderArt(article, crop, {w, h, room})` to draw your own. Writers and text are made up.

## Props
| Prop | Default | Notes |
|---|---|---|
| articles | 3 samples | `{id, title[], by, date, kind[], minutes, art, imageAlt, detail, intro, lead, body[], quote[], after[]}` |
| defaultIndex | 0 | |
| text | English | every word on the screen |
| width, height | 390, 844 | px |
| fill | false | fill the parent, square corners |
| radius | 1.8 x `--ql-r-4` | |
| topInset | 54 | room for a status bar |
| parallax | 100 | px the drawings drift while crossing |
| pullToOpen | 72 | px to pull at the end to open the next article |
| defaultSubscribed, showSubscribe | false, true | |
| titleSqueeze | 0.66 | 1 = no squeeze |
| onSubscribe, onLike, onShare, onArticleChange, onFinish, shareUrl | none | onSubscribe may be async; a throw shows an error line |
| autoplay, autoplayIdle | false, 6000 | demo tour; stops on touch; never calls your callbacks |
| backdrop | false | page color around the phone, scaled to fit the height |

## Scroll model
The scroll lives outside React: a position `y`, limits, a drag with 0.3 resistance above the top and 0.55 below the end, a fling with decay 0.9965 per ms, wheel and keys (arrows 120px, page keys 70% of the height, Home, End). Drag over 5px is not a tap. Parallax moves a drawing by up to `room` px depending on where its frame is on screen. The title and quote fonts are measured and squeezed after fonts load.

## Rules
- The screen is `role="region"` with arrow-key scrolling and a 2px `--ql-focus` inset outline. Buttons are 44px or more. Subscribe uses `aria-pressed` and `aria-busy`; share shows "Link copied" in a status region.
- Everything uses `--ql-*` tokens: ink `--ql-text`, paper `--ql-surface-1`, muted `--ql-text-3`, soft `--ql-surface-2`, hairline `--ql-hairline`. Only the error line uses `--ql-down`.
- Reduced motion: no tour, no transitions, jumps instead of eased scrolls.
- Cancel rAF, timers and window listeners on unmount. The next cover is `inert` until it takes over.

Credit: adapted from Cue (cuedesign.space), MIT.
