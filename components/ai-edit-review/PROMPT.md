# AI Edit Review

File: `components/ai-edit-review/AIEditReview.tsx` (default export `AIEditReview`, named `Demo`, helper `resultText`). Class prefix: `qlaer-`.

## What it is
A journal note card with AI suggested edits inside the text. Each edit is a phrase with a thin underline. Pick one and a review card shows old words struck through, new words in green, a short reason, and Reject / Accept. A bar at the bottom has previous/next, Reject all, Accept all, Undo and Save note.

## When to use
Reviewing a rewrite of a plan, a trade note or a weekly review, one change at a time, with the author in control.

## When not to use
Free text editing, long documents with hundreds of edits, or when the AI should simply replace the text.

## Props
| name | type | default | meaning |
|---|---|---|---|
| title | string | "Tuesday plan" | note title |
| tag | string | "Day plan" | chip next to the title |
| paragraphs | (string or Edit)[][] | demo plan | plain strings and `{id, from, to, title, why}`. `from` or `to` may be "" |
| readingMs | number | 1100 | length of the "Reading your note" phase, 0 skips it |
| onAccept / onReject | (edit) => void | none | once per edit that really changed |
| onAcceptAll / onRejectAll | (edits) => void | none | the edits that changed |
| onUndo | (edits) => void | none | edits put back to pending |
| onSave | (text) => Promise<void> | 700ms fake | throw to show "Not saved, retry" |
| className, style | | | on the root |

## Exact values
- Root: width min(760px, 100%), radius `--ql-r-4`, shadow `--ql-ring` + `--ql-lift`, surface `--ql-surface-1`.
- Review card: radius `--ql-r-3`, surface `--ql-surface-2`, padding 16px 18px.
- Buttons: pill (`--ql-r-pill`), min height 44px, font `--ql-t-13`. Primary uses `--ql-accent` / `--ql-on-accent`.
- Old words: `--ql-down` on `--ql-down-wash`. New words: `--ql-up` on `--ql-up-wash`. This is the only color.
- Underline draw: background-size 0 to 100%, `--ql-m-move` (320ms). Word flow: each word fades in from blur(5px) and 3px down, 320ms, 20ms stagger.
- Reading spinner: 12px ring, 800ms linear.
- Tokens: text, text-2, text-3, surface-1..3, hairline, accent, focus, up, down, washes, font sizes t-12 to t-20.

## States
- Pending edit: underlined. Selected: shows old and new inline. Accepted: new words flow in. Rejected: old words fade back.
- Decided edit: the review card shows "Accepted" or "Rejected" instead of buttons.
- No pending edits: status says "All reviewed", bulk buttons are disabled.
- Undo disabled until something was decided. Save: idle, saving (disabled), saved, error. Any new decision resets it to idle.
- Focus: 2px `--ql-focus` outline, offset 2px. Reduced motion: no animation or transition.

## Rules (how it works, for another stack)
1. Keep `status[id]` as pending, accepted or rejected. Everything starts pending.
2. A decision may only change an edit that is pending. Read the status from a ref (not from stale render state) so a double tap, a late tap or Accept all after Accept does nothing and fires no callback.
3. Every decision that changed something pushes its list of ids on an undo stack. Undo pops one entry and sets those ids to pending again.
4. Final text = paragraphs joined by a blank line, where accepted edits use `to` and all others use `from`. The visible note, the "Final text" panel and the text sent to `onSave` all come from this one function, so they cannot disagree.
5. After a single decision, select the next pending edit.
6. Save uses a counter: only the latest call may set the result, and nothing is set after unmount. Ignore a tap while saving.
7. Keys: arrows or j/k move, a accepts, r rejects. A polite live region announces each change.
8. Inline marks are buttons with an invisible 10px hit area around them (a `::before`).
