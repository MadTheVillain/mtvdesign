# Theme Switch

A pill segmented toggle for light, dark and system, with sun, moon and screen icons and a sliding thumb. A radio group: one tab stop, arrow keys move and select.

## When to use
- In appearance settings or a header menu, anywhere the person picks a theme.

## When not to use
- For other options (use Segmented Switch, it has labels).

## Where
`components/theme-switch/ThemeSwitch.tsx`. Copy that one file and `tokens/tokens.css`. The component only reports the value. Your app sets `data-theme` on the root.

## Props
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| value | light, dark, system | required | |
| onChange | (value) => void | required | |
| system | boolean | true | false removes the system option. A value of system then checks nothing (no thumb), the first option is the tab stop and arrows still work |

## Exact values
- Track: pill, padding 4 px, `--ql-surface-3` in light, `--ql-surface-1` plus `--ql-ring` in dark.
- Option: 52 x 44 px, icon 18 px, stroke 1.8, `--ql-text-3`, selected `--ql-text`.
- Thumb: white in light, `--ql-surface-3` in dark, 1 px `--ql-hairline-strong` ring, soft shadow. Height is the track minus 8 px.
- Slide: transform and width, `--ql-m-move` (400 ms), `--ql-ease-move`. No animation on the first paint.
- Press: scale 0.94, 150 ms. Focus: 2 px `--ql-focus` outline.
- Each option has aria-label and title (Light, Dark, System).

## States
three selected states, hover, focus-visible, pressed.

## Demo
Flips `data-theme` on its own wrapper so tokens switch live. System follows `prefers-color-scheme`.

## Reduced motion
The thumb jumps to its place, no transitions.

## Rules to rebuild
1. role radiogroup, role radio, aria-checked, roving tabindex (selected is tabindex 0).
2. Arrow keys wrap and select at once.
3. Measure the selected option (offsetLeft and offsetWidth) and move the thumb with transform.
4. Persist the value in your app. Resolve system with matchMedia.
