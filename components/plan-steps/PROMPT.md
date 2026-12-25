# Plan Steps

## What it is
A list of plan steps in a card. Steps you tick are numbered and open to their detail. A second group, "Checked for you", lists rules the app checks by itself, each with a check mark. Rows are separated by hairlines, not boxes.

## When to use it
- Reviewing a plan or routine made of a few steps.
- Showing which rules a person does by hand and which are automatic.

## When not to use it
- A long table or a task manager. This is for about 3 to 10 rows.
- Editing text in place. This piece only reads.

## Where the file is
`components/plan-steps/PlanSteps.tsx`. Copy that one file. Tokens are in `tokens/tokens.css`.

## Props
| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| steps | `{id, title, detail, checked?}[]` | required | `checked: true` puts the row in "Checked for you" |
| onToggle | (id, open) => void | none | A row opened or closed |
| onOpen | (id) => void | none | A row opened |
| defaultOpenId | string or null | null | Row open at the start |
| stepsHeading | string | "Steps you tick" | First group heading |
| checkedHeading | string | "Checked for you" | Second group heading |
| checkedHint | string | calm sentence | Line under the second heading |

## Exact values
- Card: `--ql-surface-1`, `--ql-ring`, `--ql-sheen`, radius `--ql-r-4`, padding 20 16 (28 32 from 640 px).
- Heading: 13 px, 650, tracking 0.02em, `--ql-text-3`.
- Step row: min height 64, padding 10 0, hairline on top. Checked row: min height 48.
- Number: pill 22 px, `--ql-surface-2`, 12 px 650. Check mark: 14 px drawn SVG.
- Title 14 px 600 (checked rows 500, `--ql-text-2`). Closed preview: one line of detail, 13 px `--ql-text-3`, ellipsis.
- Open: grid rows 0fr to 1fr in `--ql-m-base` 260ms with `--ql-ease-move`; caret rotates 180deg. Detail has a 2px hairline left rule, indented 32 px, 14 px `--ql-text-2`.

## States
- Closed, open (one at a time), hover (none needed), focus-visible (2px `--ql-focus` ring).
- No steps in the first group: "No steps yet." Second group is hidden when nothing is checked.
- Reduced motion: no transitions, the end state shows at once.

## Rules to rebuild it in another stack
- Each row title is a button with `aria-expanded` and `aria-controls` pointing at its panel. Closed panels are `aria-hidden` and `visibility: hidden` (hidden after the close transition, shown at once on open), so they are not read or focusable. `inert` is not used, React 18 drops it.
- Checked rows say "Checked for you" to a screen reader, so the check mark is never the only cue.
- Keep one row open at a time. Colors, radii and motion come from the --ql- tokens with fallbacks.
