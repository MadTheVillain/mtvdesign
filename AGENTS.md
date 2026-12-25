# For AI agents: find, use and add a piece

## Find a piece

1. Read `registry.json` (made by `npm run index`). Each entry has name, summary, category, tags, `file` and `path`.
2. Open `<path>/PROMPT.md` for what it is, props and exact values. Open `<path>/<Name>.tsx` for the code. `preview-light.png` and `preview-dark.png` show it.
3. Or run `npm run gallery` and search in the browser. It reads `components/` and `extras/` by itself.

## Use a piece

- Copy ONE file: `components/<slug>/<Name>.tsx`. Also copy `tokens/tokens.css` once and import it in your app root.
- Put `data-theme="dark"` on any parent for dark mode. Light is the default.
- Rebuilding in another stack (Vue, Swift, plain CSS)? Paste `PROMPT.md` and follow its "rules to rebuild" section. Keep token names and values.
- `extras/` holds pieces adapted from Cue. They keep more of their own look. Use `components/` first.

## Add a piece

1. `npm run new -- my-piece "My piece" Cards`. It makes `components/my-piece/` with the four files.
2. Fill in the contract below. Keep the file self contained.
3. `npm run preview -- my-piece` takes the two previews (1200x800, under 200 KB each). Open both and look at them.
4. `npm run index` updates `registry.json` and the README grid.
5. `npm run check` must pass. It is the release check.

## The contract

- One React 18/19 + TypeScript file. No Tailwind. No import from any app. Default export. Named export `Demo` with example props.
- Styles inside the file (a `<style>` string). Every class name starts with the slug, for example `plan-steps-row`.
- All colors, radii, type sizes and motion come from tokens with a fallback: `var(--ql-text, #14130f)`. Token list: `tokens/tokens.css`.
- Props for text, data and callbacks. Nothing is fetched. Demo data is made up.
- Works in light and dark, at 390 px and wide, by keyboard, with a visible focus ring, with 44 px touch targets, and stands still under `prefers-reduced-motion`.
- A failed load and an empty list are two different states. Show both if the piece shows data.
- No photo, logo, font file or video. Make art in code: gradients, dot patterns, simple SVG. Companies get neutral shapes. The quantlab logo is not included, only the text wordmark `quantlab`.
- No em dashes. No web address inside a piece folder.
- `meta.json`: `{"name","slug","summary","category","tags":[],"origin":"quantlab"|"cue","from","deps":[],"added":"YYYY-MM-DD"}`. Categories: Backgrounds, Cards, Charts, Navigation, Forms, Lists, Feedback, AI, Landing, Motion. `summary` is one sentence.
- `PROMPT.md` under 120 lines: what it is, when to use it, when not, props, exact values, states, rules to rebuild. Say where the file is; do not paste it.
- A file adapted from Cue starts with the line `Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue` (origin `cue`, folder under `extras/`).

## The check

`npm run check` fails on: a missing file or meta field, a hotlinked picture or web address in a piece, a font file, an em dash, a private word or email or key pattern, a Cue file without its header, a missing default export or `Demo`, no `--ql-` tokens, no reduced-motion rule, wrong class prefix, a PROMPT over 120 lines, a preview that is not 1200x800 or is over 200 KB. Fix what it says. Do not edit the check to pass.
