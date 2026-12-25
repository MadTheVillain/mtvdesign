# Minimal AI Dev Workspace

File: `extras/minimal-ai-dev-workspace/DevAgentWorkspace.tsx`. React + TypeScript, no deps, scoped `aidw-*` classes.

## What it is
A quiet app shell with a 260px sidebar and five views, switched without routing:
1. Code Assistant (default): welcome screen, four dashed context pills (toggle on and off), three recommended workflow cards, and a chat box.
2. Repositories: search field, "New Repository" button, grid of repo cards with a language dot.
3. Pipelines: three rows with a status icon (running spins, success, failed), branch, hash, message and duration.
4. Build History: table with success and failed badges.
5. Documentation: grid of folder cards.

## Chat behavior
Send (Enter, or the round button) switches to chat mode. The AI reply shows a "Reasoning..." block that pulses, adds lines at 1000ms, and at 2500ms becomes "Thought Process (2.5s)" with the final HTML answer below it. Replies come from `mockResponder(prompt)` (HTML string). Shift+Enter makes a new line. The textarea grows to a 250px max.

## When to use
An agent or copilot product shell, an internal dev tool, a docs-and-chat hybrid.
## When not to use
Anything that needs real routing or auth, since views are local state.

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| initialView | 'view-copilot' | One of view-copilot, view-repositories, view-pipelines, view-history, view-documentation |
| orgName | "Example Labs" | Shown in the sidebar; initials make the small logo tile |
| mockResponder | built-in | `(prompt) => html`; inserted as is, so return trusted markup only |
| onLogout | none | Called by the Logout item |

The component fills its parent (width and height 100%, min height 520px). Give the parent a height.

## Look
- Sidebar `--ql-bg`, main area `--ql-surface-1`, chat top bar `--ql-surface-2`, hover and active nav `--ql-surface-3`.
- Primary buttons are ink pills (`--ql-accent` / `--ql-on-accent`). Status colors only for success (`--ql-up`) and failure (`--ql-down`) with their wash tokens.
- Code uses `--ql-font-mono` with a system mono fallback. Titles use `--ql-font-display`.
- All nav rows, pills, icon buttons and cards are at least 44px tall. Focus ring 2px `--ql-focus`.
- Below 900px: sidebar 220px, workflow cards stack to one column.

## Rules for rebuilding
- Keep every view mounted and hide inactive ones with display none so the chat is kept when switching.
- Clear the reply timers on unmount and on New Chat.
- Reduced motion: no slide-in on messages, no pulse, no spin, no hover lift, smooth scroll becomes instant.
- No pictures, no brand names; logo tile is text initials.

Credit: adapted from Cue (cuedesign.space), MIT.
