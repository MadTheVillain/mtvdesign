# Notice With Retry

## What it is
A calm banner for a failed read. It says "Could not load", gives a short reason, and has a Retry pill and a dismiss button. Retry shows a small spinner and the word "Retrying" while it works, and a second tap is ignored until the first finishes.

## When to use it
- A read failed and trying again may work.
- Also as a quiet info or warning line (tone info or warn).

## When not to use it
- An empty list. Use Empty State. A failed read and an empty list are different states.
- Form field errors. Put those next to the field.

## Where the file is
`components/notice-retry/NoticeWithRetry.tsx`. Copy that one file. Tokens are in `tokens/tokens.css`.

## Props
| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| title | string | "Could not load" | Bold first line |
| message | string | required | One short sentence on what to do |
| tone | "error" or "info" or "warn" | "error" | Error uses the down wash. Others use neutral surfaces |
| onRetry | () => void or Promise | none | Retry button shows only when set. Busy lasts until the promise settles |
| onDismiss | () => void | none | Dismiss button shows only when set |
| retryLabel | string | "Retry" | Button text |

## Exact values
- Card: radius --ql-r-3 16px, padding 12px 12px 12px 16px, max-width 560px.
- Error: --ql-down-wash fill, 1px ring of --ql-down at 30%, the mark icon uses --ql-down. Info: --ql-surface-2. Warn: --ql-surface-3 with --ql-hairline-strong ring.
- Retry: ink pill, 44px tall, 14px weight 550. Busy: opacity 0.6, spinner 14px, 700ms linear.
- Dismiss: 44px round, 16px cross.
- Motion: --ql-m-press 150ms press scale 0.97, --ql-m-fast 160ms for hover.
- Under 520px the actions drop to their own row.

## States
Default, hover, focus-visible (2px --ql-focus ring), busy (aria-disabled, taps ignored), retry rejected (inline "Did not work. Try again." in role status, button usable again, focus kept on the button), reduced motion (spinner stands still as a dotted ring).

## Rules to rebuild it in another stack
- role="alert" for error, role="status" otherwise.
- Use a lock (a ref), not only state, so a fast double tap cannot start two retries. Always release it when the promise settles.
- Keep the busy button focusable (aria-disabled, not disabled) so focus is not lost.
- Color is only the down wash on error. Never green here.
- Colors, radii and motion come from the --ql- tokens, always with a fallback.
