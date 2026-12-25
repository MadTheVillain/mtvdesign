# FAQCard

File: `components/faq-card-with-contact/FAQCard.tsx`. Style prefix: `qlfq-`. No dependencies.

## What it is
A two column card. Left: a small label, a big heading, and at the bottom "Still have a question?" with a pill button. Right: numbered question rows. A row opens with a smooth height animation and its plus folds into a minus. The button swaps the help text for a small contact form in the same spot.

The form never sends anything itself. It calls your `onSubmit` once per send.

## When to use
Help sections on a landing page or in settings.

## When not to use
Long documentation (use search and pages). Anything that must send mail without your own handler.

## Props
| name | type | default | meaning |
|---|---|---|---|
| items | `{ id, question, answer }[]` | demo | a blank line in `answer` starts a new paragraph |
| defaultOpen | string[] | ["r"] | ids open at first |
| allowMultiple | boolean | false | several answers open at once |
| labels | object | English | all words: eyebrow, title, help text, field labels, button words, messages |
| onSubmit | `({email, message}) => void or Promise` | none | your handler. Reject or throw to show the error state. With no handler the form still shows "sent" (demo) |
| onToggle | (id, open) | | a row opened or closed |
| onContact | () | | the contact button was used |
| className, style | | | on the root |

## Exact values
- Card: max width 1040, radius `--ql-r-4` + 8, padding 52 44 52 52, grid `5fr 7fr`, gap 48, bg `--ql-surface-1`, shadow `--ql-lift`. At 820px or less: one column, padding 32 18, order: heading, questions, contact.
- Heading `clamp(2rem, 4cqw, --ql-t-40)`, weight 500, letter-spacing -0.025em.
- Row: bg `--ql-surface-2`, radius `--ql-r-3`, min height 64, grid `36px 1fr 20px`. Open row gets `--ql-ring`.
- Answer opens with `grid-template-rows: 0fr` to `1fr`, 420ms `cubic-bezier(.16,1,.3,1)`; the vertical bar of the plus scales to 0 in 400ms. Closed answers are `visibility: hidden`, so they cannot be tabbed into.
- Button: 44px high, `--ql-r-pill`, `--ql-accent`. Inputs: 44px min, `--ql-r-2`, `--ql-surface-2`.
- Tokens: text, text-2, text-3, surface-1/2/3, accent, on-accent, down, up, up-wash, ring, lift, focus.

## States
- rows: closed, hover, open, keyboard focus (Up, Down, Home, End move between questions);
- form idle, invalid (per field message, `aria-invalid`, focus goes to the first bad field), sending (fields and Cancel disabled, button says "Sending..."), sent (green note and a Done button), error (message under the fields, button says "Try again", text kept);
- reduced motion: no animation or transition.

## Rules for the form
1. A `busy` ref blocks a second submit (double click, Enter then click) until the first settles.
2. Validate first: message at least 4 characters, email matches `x@y.z`. Nothing is called when invalid.
3. After `await onSubmit`, check the component is still mounted before setting state.
4. On success clear the fields. On failure keep them.
5. Done and Cancel return focus to the contact button.
