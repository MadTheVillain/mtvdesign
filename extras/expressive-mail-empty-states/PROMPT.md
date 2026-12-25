# Expressive Mail Empty States

File: `extras/expressive-mail-empty-states/MailEmptyScreen.tsx`. React + TypeScript, no deps.

## What it is
A small mail app shell (folder list, New Message button, storage ring) whose empty screens are alive. One drawn envelope plays every state: letters stick out when the inbox is full, it shuts when there is room, it stands open and empty in Sent and Trash. A round bubble on its corner changes glyph per state (alert, tick, star, up arrow, box, bin).

## Flows that really work
- Clear Space: letters fly out one at a time (190ms apart), the ring drains, the number counts down over 1s, the screen swaps to "Room for new mail" with Undo.
- Get 50 GB: spinner on the button, then "You have 50 GB now" with Undo.
- New Message: compose card slides up, Send shows a spinner then a tick, the letter leaves the envelope and the message lands in the Sent list. Each row has a delete button.

## When to use
Empty states with an action, storage or quota screens, onboarding for inbox-like tools.
## When not to use
A real mail client list view. Pass your own list through `content` instead.

## Props (all optional)
`storage`, `clearedStorage`, `upgradedStorage` ({ used, total }), `warnAt` (0.9), `unit` ("GB"), `folders`, `folder` / `defaultFolder`, `inbox` / `defaultInbox` ("full" | "clear" | "upgraded"), `content` (your node per folder), `defaultSent`, `screens` (title and line per screen), `text` (other words), `onClearSpace`, `onUpgrade` (may be async, throw to fail), `onUndo`, `onSend`, `onDeleteSent`, `onFolderChange`, `onCompose`, `loadTime` (700, minimum spinner time), `followPointer` (true), `height` (700), `autoplay` (false), `autoplayDelay` (1600), `autoplayIdle` (6000).

## Look and values
- Card `--ql-surface-1`, radius `--ql-r-4`. Selected folder pill `--ql-surface-2`. Primary buttons are ink pills (`--ql-accent` with `--ql-on-accent`). Warn ring uses `--ql-down`, healthy ring `--ql-up`.
- Envelope colors are `color-mix` of `--ql-text` over `--ql-surface-1`; dark theme has its own mix set under `[data-theme="dark"]`.
- Title is `--ql-t-28` times 1.15, weight 600. Springy easing `cubic-bezier(.3,1.32,.45,1)`; calm easing `cubic-bezier(.2,.9,.25,1)`. All times are multiples of `--ql-m-move`.
- Under 760px of its own width (container query) it becomes a phone layout: floating folder pill and a round New Message button at the bottom.
- Rows, folder buttons and icon buttons are at least 44px. Focus ring 2px `--ql-focus`.

## Rules for rebuilding
- Callbacks may be async; keep spinners up for at least `loadTime` so quick answers do not flicker.
- The tour never calls your callbacks and stops on any touch or key.
- Reduced motion: no tour, no letter flights, no count animation, transitions about 0.
- Clean up the pointer-follow loop and all timers on unmount.

Credit: adapted from Cue (cuedesign.space), MIT.
