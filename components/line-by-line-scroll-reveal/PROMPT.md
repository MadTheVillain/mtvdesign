# LineReveal

File: `components/line-by-line-scroll-reveal/LineReveal.tsx` (default export `LineReveal`, named export `Demo`). CSS prefix: `qllr-`. No dependencies.

## What it is
A large paragraph that is split into the lines the browser really wraps. Each line sits in its own clipped slot and rises into it, one after another, fading from a pale tint to full ink. A small caption fades up after the last line. Scroll back above it and the lines drop away again so it can replay.

## When to use
Statements, manifestos, section intros, "our method" paragraphs on a landing page.

## When not to use
Body copy people need to scan fast, text that changes often, very short labels.

## Props
| name | type | default | meaning |
|---|---|---|---|
| text | string | demo sentence | the paragraph |
| caption | string | demo line | small line under it, "" for none |
| align | "center" or "left" | "center" | |
| fontSize | CSS size | `clamp(1.75rem, 4.2vw, 4rem)` | the Demo uses cqw units inside its screen |
| fontWeight | number | 500 | |
| tracking | string | -0.035em | letter spacing |
| lineHeight | number | 1.06 | |
| maxWidth | string | `min(88%, 52rem)` | |
| stagger | ms | 110 | delay between lines |
| duration | ms | 1000 | one line rising |
| threshold | 0 to 1 | 0.4 | share in view needed to play |
| replay | boolean | true | hide again when scrolled back |
| autoplay | boolean | false | reveal, hold, hide, repeat until the first touch or key |
| holdMs | ms | 2600 | autoplay hold |
| onReveal, onHide | fn | | |
| className, style | | | set `--qllr-ink` and `--qllr-soft` in style for other colors |

## Exact values
- Ink `--ql-text`, tint `color-mix(--ql-text 22%, transparent)`. Caption `--ql-t-14`, 80% opacity, 2.6rem above, max width 26rem.
- Line slot: `display:block; overflow:hidden; padding-bottom:.1em; margin-bottom:-.1em` so descenders are not cut.
- Line inner: `translateY(110%)` to none, `transform` over `duration` with `cubic-bezier(.19,1,.22,1)`, `color` over 1.2x duration, delay `index * stagger`.
- Hide: 0.6x duration, delay `reverse index * 60ms` (bottom line first).
- Caption: opacity and translateY(8px), delay `lines * stagger + 350ms`.
- The Demo screen: radius `--ql-r-4`, shadow `--ql-lift`, three pages (surface, dotted, ink).

## Mechanism
1. Render the whole text first (invisible), then measure: put a hidden copy in the same width and font where every word is a span; group words by `offsetTop`. Each group is a line. Measure again when the width changes (ResizeObserver) and when fonts are ready.
2. An IntersectionObserver on the nearest scrolling ancestor (or the viewport) sets state `in` when enough is visible. When it leaves through the bottom edge and `replay` is on, set `out`.
3. State is a class on the root; all motion is CSS transitions driven by `--i`, `--r`, `--n` custom properties.
4. The full text stays in a visually hidden span so screen readers get one sentence; the animated lines are `aria-hidden`.

## States
- Reduced motion: text is simply there, no transforms, no tint.
- Before measuring: the text is hidden, never shown in pieces.
- No focus targets inside; the Demo screen is focusable and scrollable by keyboard.
