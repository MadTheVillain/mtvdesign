# MagneticTabs

File: `components/magnetic-pill-tab-bar/MagneticTabs.tsx` (default export `MagneticTabs`, named `Demo`). CSS prefix: `qlmt-`. No dependencies.

## What it is
A navigation / tab bar. A soft pill springs to the item under the pointer, stretches a little on the way, leans a few pixels toward the pointer like a magnet, and plays a short "thock" when it lands on a new item. The active item has an underline that slides.

## When to use
Section nav inside a page (Today, Plan, Trades, Review, Lessons), docs headers, filters with 3 to 7 items.

## When not to use
Long lists that need a menu, or touch-only screens where hover does not exist (it still works by tap and keyboard, but the pill effect is lost).

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| items | `{id,label,tag?,href?}[]` | 5 demo items | Items with `href` render as links |
| value / defaultValue | string | first item | Controlled or starting active id |
| onChange | (id, item) => void | none | Item chosen |
| onHover | (id or null) => void | none | Hovered or focused id |
| sound | boolean | true | Thock starts on |
| soundToggle | boolean | true | Show the speaker button |
| onSoundChange | (on) => void | none | Speaker toggled |
| volume, pitch | number | 0.35, 160 | Thock level (0 to 1) and body Hz |
| magnet | number | 3 | Lean toward the pointer in px |
| stiffness, damping | number | 620, 44 | Leading edge spring |
| stretch | number | 0.5 | 0 to 0.85: how late the trailing edge follows |
| underline | boolean | true | Active underline |
| label | string | "Sections" | `aria-label` of the nav |
| autoplay, autoplayEvery | boolean, ms | false, 1100 | Demo: an invisible pointer visits items until the first real hover |
| className, style | | | Passed to the root |

## Exact values
- Bar: padding 4 4 8, gap 2 px, hairline bottom border (`--ql-hairline`), scrolls sideways when narrow.
- Item: 44 px high, padding 0 18 px, pill radius, 14 px / 500, letter-spacing -0.01em. Rest color `--ql-text-3`, hot or active `--ql-text`.
- Pill: 44 px high, `color-mix(text 8%, transparent)`. Underline 2 px, slides 320 ms cubic-bezier(.2,.8,.2,1).
- Tag: 22 px high pill, `--ql-accent` bg, `--ql-on-accent` text. Speaker button 44 x 44 with a thin divider before it.
- Spring: two edges, each integrated in 2 sub-steps per frame, dt capped at 1/30 s. Trailing edge stiffness = stiffness * (1 - stretch), min 0.15x.

## States
- Hover or focus: pill moves, label darkens. Leaving the bar fades the pill (0 opacity) where it is; coming back grows it in at 0.94 scale on the entered item.
- Active: `aria-current="page"`, underline under it. Active press: scale .97.
- Focus: 2 px `--ql-focus` outline, offset 2 px. Arrow keys, Home and End move focus (and the pill).
- Sound: muted icon until the browser allows audio (first click or key press anywhere), then on. The speaker click is itself a valid gesture.
- Reduced motion: the pill jumps with no spring, underline does not animate, no lean.

## How to rebuild it
1. Keep the pill outside React state: write `transform`, `width`, `opacity` straight to the element in a requestAnimationFrame loop.
2. State per frame: left edge `l`, right edge `r` with velocities. Targets are the item's rect (relative to the bar, plus scroll) plus the lean offset.
3. If the target is to the right, the right edge uses the full stiffness and the left edge the reduced one; the reverse when going left. That difference is the stretch. Do not scale the pill, so its ends stay round.
4. Stop the loop when velocity and distance are tiny; restart it on any new target.
5. Lean: on pointer move set `lean = clamp((x - center) / half, -1, 1) * magnet`.
6. Sound: a triangle oscillator dropping from 1.6x to 1x pitch in 18 ms, gain decaying in about 45 ms, plus 8 ms of band-passed noise. Create the AudioContext lazily and play only when its state is `running`.
7. Clean up: cancel the frame, remove window listeners, and ignore a resolved audio promise after unmount.
