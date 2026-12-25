# DualCopyButton

File: `components/dual-copy-button/DualCopyButton.tsx` (default export `DualCopyButton`, named export `Demo`). CSS prefix: `qldc-`. No dependencies.

## What it is
A copy button that asks one question: copy the text only, or the text with its images. Tap the icon and a small menu drops under it with two rows: "Text only" (shows the text) and "Text and images" (shows a 2 x 2 of the pictures and how many come along). One tap copies. The icon turns into a filled tick and the time label ("1 hour ago") swaps for a note ("Copied with 4 images") for 1.8s.

Example use: copy a trade note as text only, or as text plus its chart images. With no `images` prop it draws four invented chart pictures on a canvas.

## When to use
Messages, notes or reports that carry pictures and where the person may want either version on the clipboard.

## When not to use
Content with no images (use a plain copy button). Copying very large files.

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| text | string | demo note | what gets copied (plain text) |
| html | string | text in a paragraph | trusted rich HTML version |
| images | (string or {src,alt})[] | drawn demo charts | images that come along; URLs or data URIs |
| when | string | "1 hour ago" | grey label before the button; "" for none |
| labels | Partial<DualCopyLabels> | see file | all words, incl. `imagesCount(n)`, `copiedAll(n)`, `failed` |
| align | "end" or "start" | "end" | which button edge the menu lines up with |
| noteMs | number | 1800 | how long the tick and note stay |
| simulate | boolean | false | demo loop: open, point at row 2, show copied, repeat; stops on first touch |
| children | ReactNode | none | extra buttons after the copy button in the row (use class `qldc-ib` for the same look) |
| onOpen, onClose, onCopy, onError | callbacks | none | `onCopy({mode,text,html,images})` |
| className, style | | | on the root |

## Exact values
- Button: 44px circle, icon 18px. Done state: `--ql-text` fill, `--ql-bg` icon, icons cross-fade with a small spring scale (`cubic-bezier(.3,1.3,.4,1)`).
- Menu: 288px wide (max viewport minus 24), 50px below the row, radius `--ql-r-3`, padding 6, ring `--ql-hairline-strong` plus `--ql-lift`, z-index 20. Rows 56px min, radius `--ql-r-2`, thumbnails 40px.
- Open motion: opacity 0 to 1, translateY(-6px) scale(.97) to none, `--ql-m-move`; origin is the button side. Closed menu is `visibility: hidden`.
- Picture canvas: 480 x 300, fixed light palette so a pasted image reads on any page.

## States
- Closed, open (`aria-expanded`), hot row (demo or hover), done (tick plus note), failed ("Couldn't copy"), busy (a second tap while writing is ignored).
- Keyboard: Enter or Space opens and focuses the first row; Up and Down move; Enter picks; Escape closes and focuses the button; Tab closes.
- Focus: 2px `--ql-focus` outline, offset 2px. Reduced motion: transitions and the demo loop are off.
- The note sits in an `aria-live="polite"` region.

## How to rebuild it
1. State: `open`, `done`, `note`. Build a payload per mode: HTML is the rich text, plus one `<img>` per image for "all".
2. "Text and images": `navigator.clipboard.write([new ClipboardItem({"text/html": blob, "text/plain": blob})])`. "Text only": `writeText`. Fallback: a hidden textarea and `execCommand("copy")`. Plain-text apps always get the text only.
3. Call the clipboard from the click handler, guard with a busy flag, and ignore results after unmount. Clear the note timer on unmount.
4. Close on outside pointerdown and Escape (listeners only while open).
5. Demo pictures: draw candles with canvas 2D from a seeded sine walk, then `toDataURL("image/png")` after mount, so server rendering does no canvas work.
6. The simulate loop uses four timeouts (open 0.9s, point 1.7s, copied 2.7s, repeat 6.2s); any real pointer event sets a flag that stops it.
