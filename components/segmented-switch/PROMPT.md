# Segmented Switch

The quantlab segmented control: a pill track, text options with optional small counts, and a thumb that slides to the selected option. A radio group with arrow key support.

## When to use
- Choose one of 2 to 5 views or filters: range, status, kind. Short labels.

## When not to use
- Many options (use a menu). Page navigation (use real links or tabs).

## Where
`components/segmented-switch/SegmentedSwitch.tsx`. Copy that one file and `tokens/tokens.css`.

## Props
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| options | { value, label, count? }[] | required | count is shown small and dim, tabular |
| value | string | required | |
| onChange | (value) => void | required | |
| size | md, sm | md | sm uses a 12 px label and tighter padding |
| label | string | Options | aria-label of the group |

## Exact values
- Track: pill, padding 4 px, `--ql-surface-3` (dark: `--ql-surface-1` plus `--ql-ring`).
- Option: min-height 44 px, padding 0 16 px (sm 0 12 px), 13 px weight 550 (sm 12 px), gap 7 px, `--ql-text-2`, selected `--ql-text`.
- Count: 11 px, weight 500, `--ql-text-2` (text-3 is under 4.5:1 on surface-3 in light).
- Thumb: white in light, `--ql-surface-3` in dark, 1 px `--ql-hairline-strong`, soft shadow, height track minus 8 px.
- Slide: transform and width over `--ql-m-move` (400 ms) with `--ql-ease-move`. No slide on the first paint, a ResizeObserver keeps it aligned.
- Press scale 0.96 over 150 ms. Focus: 2 px `--ql-focus` outline.

## States
selected, unselected, hover (pointer only), focus-visible, pressed.

## Reduced motion
No transitions, the thumb jumps.

## Rules to rebuild
1. role radiogroup with role radio buttons, aria-checked, roving tabindex.
2. Arrow keys (and Home, End) move and select, wrapping at the ends.
3. Place the thumb from the selected option's offsetLeft and offsetWidth, animate only transform and width.
4. Keep labels short so the control fits at 390 px. The track does not scroll, it only caps at its container width, so split long sets into two switches.
5. A value that matches no option checks nothing (no thumb); the first option stays the tab stop.
