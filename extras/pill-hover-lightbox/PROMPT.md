# Pill Hover Lightbox

File: `extras/pill-hover-lightbox/ImageLightbox.tsx`. React + TypeScript, no deps, classes prefixed `phl-`.

## What it is
A picture card. Hover it and a soft glass pill fades in at the top right with two 44px round buttons: Share (copies the link, tooltip turns to "Link copied") and Bookmark (fills in, tooltip "Saved"). Click the card and the picture grows out of the card into the middle of the screen while the page behind turns to frosted glass. A top bar has an "Image" menu (copy link, open original, download) on the left and Zoom, Download, Share, Close on the right. Pictures are drawn in code from a number (`art`), six compositions in ink tones.

## When to use
Galleries, moodboards, report figures, any image that should open large with zoom.
## When not to use
Video, or pictures that must stay as exact photos you load yourself (swap `Art` for your own element then).

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| images | 4 demo pictures | `{ art, alt?, title?, source?, href?, width?, height? }`; width and height set the aspect ratio (default 4 by 5) |
| index | 0 | Image shown on the card |
| width | 300 | Card width in px |
| zoomSteps | [50,75,100,150,200] | Zoom menu; 100 fits the screen |
| showActions, pinned | true, false | Hover pill; `pinned` keeps it visible |
| showCount, showHint | true, true | Count badge and the small hint line |
| bookmarked | none | Which images start saved |
| nativeShare | false | Use the share sheet when present |
| labels | English | All texts |
| autoplay | false | Cursor demo that loops until a click or key |
| onOpen, onClose, onNavigate, onZoom, onShare, onBookmark, onDownload, onCopyLink | none | Callbacks |

## Behavior and values
- Open animation 460ms, close 380ms, easing `cubic-bezier(.2,.8,.2,1)`. The picture flies from the card's rectangle to its fitted rectangle (measured with getBoundingClientRect), veil fades in 80% of that time, bar fades in from 35% of it.
- Fit area: width minus 76px each side (12px under 640px), height minus 60px bar and 60px footer.
- Zoom: wheel multiplies by `exp(-deltaY * 0.0015)`, keys + and - by 1.25, 0 resets, double click toggles 200%. Drag pans when zoom is over 100, clamped so the picture edge never leaves the frame.
- Glass: `--ql-surface-1` at 74% with `backdrop-filter: blur(18px) saturate(.35)` and a `--ql-hairline-strong` rim. Veil is `--ql-bg` at 78% with blur(22px). Tooltips are ink pills.
- Keys: Esc (closes menu first), left and right arrows, focus moves to Close when opened and back to the card when closed.

## Rules for rebuilding
- Lock page scroll while open and restore it after.
- All buttons are at least 44px. Focus ring 2px `--ql-focus`.
- Reduced motion: open and close take 1ms, no hover transitions.
- Clear the "Link copied" timer on unmount; do side effects (onBookmark) outside state updaters.
- Download only calls `onDownload` (or opens `href`); never fetch remote files by default.

Credit: adapted from Cue (cuedesign.space), MIT.
