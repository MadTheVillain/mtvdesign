# Split Panel Synced FAQ

File: `extras/split-panel-image-synced-faq-features/FaqAccordion.tsx`. React + TypeScript, no deps, classes prefixed `spfaq-`.

## What it is
Two equal panels in a rounded frame. Left: a small mono label at the top and five accordion rows at the bottom. Right: a big soft blurred picture that cross-fades to match the open row. One row is open at a time; click the open row to close it. The pictures are blurred shapes drawn in code from a seed (`art`), in ink tones, so no image files are needed.

## When to use
FAQ, feature tour, any list where each item has a mood or visual.
## When not to use
Long answers with links or forms, or lists over about 8 items.

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| eyebrow | "questions" | Small label above the list |
| items | 5 demo items | `{ num, question, answer, art }` |
| defaultOpen | 0 | Index open at first, -1 for none |
| height | fills parent | px number or CSS length |
| className, style | none | |

## Exact values
- Layout: grid 1fr 1fr. Left padding 56px 64px (28px 20px under 900px). Under 900px it stacks: list on top, picture 32% tall below.
- Row: grid `40px 1fr 22px`, gap 24px (14px on small), min height 64px. Closed rows are 45% opacity, hover 75%, open 100%. Number is mono, 12px, bold. Question is 18px.
- Plus icon is two 1.5px bars; open turns the vertical bar 90 degrees and the horizontal one 180, leaving a minus.
- Answer opens with `grid-template-rows: 0fr` to `1fr` over 1.25x `--ql-m-move`, ease `cubic-bezier(.22,1,.36,1)`. Closed answers are `visibility: hidden` so they leave the tab order.
- Picture: 7 circles, radius 60 to 170, tones `--ql-text`, `--ql-text-3`, `--ql-surface-1`, `--ql-text-2`, then `filter: blur(28px)`. Inactive scale 1.18 and opacity 0; active scale 1.1 and opacity 1, fading over 2x and scaling over 3x `--ql-m-move`.
- Colors: frame `--ql-surface-1` with `--ql-ring`, right panel base `--ql-surface-3`.

## Rules for rebuilding
- Each row is a button inside an h3, with `aria-expanded`, `aria-controls`, and a region for the answer.
- Rows are at least 44px tall. Focus ring 2px `--ql-focus`.
- The picture is decorative (`aria-hidden`).
- Reduced motion: all transitions drop to 1ms.

Credit: adapted from Cue (cuedesign.space), MIT.
