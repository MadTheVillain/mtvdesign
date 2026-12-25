# Kept Broke Row

## What it is
One line for a plan rule: the rule text on the left and two small pill choices, Kept and Broke it, on the right. It starts undecided. A chosen pill gets a color wash, a small mark and its text, so color is never the only cue.

## When to use it
- Ending a day by answering each rule of a plan.
- Any two-way self check that can still be unanswered.

## When not to use it
- A yes or no that must be answered (use a plain switch).
- More than two answers (use a segmented control).

## Where the file is
`components/kept-broke-row/KeptBrokeRow.tsx`. Copy that one file. Tokens are in `tokens/tokens.css`.

## Props
| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| label | string | required | The rule |
| value | "kept" or "broke" or null | required | null means undecided |
| onChange | (v: "kept" or "broke") => void | required | Called when the answer changes |
| keptLabel | string | "Kept" | Text of the first pill |
| brokeLabel | string | "Broke it" | Text of the second pill |
| busy | boolean | false | True while saving. Taps and arrow keys change nothing, pills are aria-disabled. Choosing the value already set never calls onChange |

## Exact values
- Row: min height 56, padding 6 0, label 14 px 600, wraps under 390 px so the pills drop below.
- Pill: min height 44, padding 0 14, radius `--ql-r-pill`, 13 px 550, 1px inset ring `--ql-hairline-strong`, gap 6 between pills.
- Kept chosen: `--ql-up-wash` fill, 1px `--ql-up` ring, check mark in `--ql-up`. Broke chosen: `--ql-down-wash`, `--ql-down`, cross in `--ql-down`. Text stays `--ql-text`.
- Press: scale 0.97 in `--ql-m-press`. Color changes in `--ql-m-fast`.

## States
- Undecided, kept, broke, hover (surface-2), focus-visible (2px `--ql-focus` ring), pressed.
- A hidden live line says "Not answered", "Kept" or "Broke it" for screen readers.
- Reduced motion: no transitions, no press scale.

## Rules to rebuild it in another stack
- Use radio group semantics: a `radiogroup` named by the label, two `radio` buttons with `aria-checked`.
- Roving tab stop: one Tab stop (the chosen pill, else the first). Arrow keys move and choose.
- Colors, radii and motion come from the --ql- tokens with fallbacks. Wash only, never a solid red or green fill.
