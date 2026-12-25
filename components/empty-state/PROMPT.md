# Empty State

## What it is
The block shown where a list or page has nothing to show. A ghost skeleton of rows that fades out, a big tight display heading, one calm sentence and an optional pill button. With `loadFailed` it becomes a different state: "Could not load" with a Retry button.

## When to use it
- A list, day or chart with no data yet ("Nothing here yet").
- A read that failed ("Could not load"), so a failure never looks like an empty list.

## When not to use it
- While loading (use a skeleton that animates or a spinner).
- For one small inline hint. Use a plain line of text.

## Where the file is
`components/empty-state/EmptyState.tsx`. Copy that one file. Tokens are in `tokens/tokens.css`.

## Props
| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| title | string | "Nothing here yet" | The heading |
| body | string | calm sentence | One sentence under it |
| actionLabel | string | none | Pill button text. No button when empty |
| onAction | () => void or Promise | none | Called on press. A second tap is ignored until a returned promise settles |
| loadFailed | boolean | false | Shows the failed state and a Retry button |
| failedTitle | string | "Could not load" | Heading when failed |
| failedBody | string | calm sentence | Sentence when failed |
| retryLabel | string | "Retry" | Button text when failed |

## Exact values
- Block: grid, gap 8, max width 46ch, padding clamp(24px, 5vh, 48px) 0, left aligned.
- Skeleton: 5 bars, 12 px high, radius 6, width 92, 64, 78, 50, 70 percent of 360 px max, `--ql-track`, gap 10, mask fades to transparent downward, margin below 18.
- Heading: 28 px, 600, line height 1.15, tracking -0.03em, `--ql-font-display`. Body: 16 px, `--ql-text-2`.
- Button: pill, min height 44, padding 0 20, `--ql-accent` fill, 14 px 550. Press scale 0.97 in `--ql-m-press` 150ms.

## States
- Empty, failed (role alert), busy (aria-disabled so focus stays, aria-busy, taps ignored), action rejected (inline "Did not work. Try again." in role status, button usable again), focus-visible (2px `--ql-focus` ring).
- Empty and failed never share text or looks.
- Reduced motion: no transitions, no press scale.

## Rules to rebuild it in another stack
- Keep two separate states. A failure must never read "Nothing here yet", and an empty list must never offer Retry.
- Lock the action with a ref while it runs, so a double tap fires once.
- Colors, radii, type sizes and motion come from the --ql- tokens with fallbacks. Plain, short English, no exclamation marks.
