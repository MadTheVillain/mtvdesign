# LayerMenu

File: `components/layer-context-menu-preview/LayerMenu.tsx` (default export `LayerMenu`, named export `Demo`). CSS prefix: `qlm-`. No dependencies.

## What it is
A board (dotted canvas) holding one chart layer, plus a right-click menu for it. The menu has two tabs (Basics, Pro) on a sliding pill. A small preview card rides beside the highlighted row and loops a tiny animation of that action. Every action really changes the layer: resize, rotate, flip, duplicate, align left, opacity, round corners, hide, lock, blur, outline, mask, export. Every change is one Undo step in a toast.

## When to use
A review board, a journal canvas, any editor where a layer or block has many actions and the user needs to see what an action does before picking it.

## When not to use
A simple 3 to 5 item menu (use a plain popover). Menus that must act on real server data without the user seeing the result.

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| layerLabel | string | "ES 5m, setup A" | title drawn on the demo chart layer |
| layerResult | string | "+2.1R" | result tag on the demo layer |
| tabs | LayerTab[] | DEFAULT_TABS | tabs and their actions `{id,label,description,icon?,shortcut?,preview?}` |
| defaultTab | number | 0 | first tab |
| defaultOpen | boolean | true | menu open on load |
| labels | Partial<LayerMenuLabels> | see file | hint, undo, reset, toast words |
| previewSpeed | number | 2.2 | seconds per preview loop |
| autoplay | boolean | true | highlight walks the list until someone uses it |
| onAction, onChange, onExport, onTabChange, onOpen, onClose, onUndo | callbacks | none | state is a `LayerState` object |
| className, style | | | on the root |

Built-in action ids act on the layer. Any other id only calls `onAction`.

## Exact values
- Root: radius `--ql-r-4`, dotted background (radial-gradient 22px) on `--ql-surface-1`, ring `--ql-hairline`, shadow `--ql-lift`. Stage max 860px wide, 560px high (780px under 640px wide).
- Menu: 284px wide, radius `--ql-r-3`, padding 6, z-index 5. Rows 44px high. Tabs 44px high, pill radius `--ql-r-pill`.
- Ruler panel under a row: 128px high (value row 44, ruler 32, presets 44). One tick = 6px.
- Preview card: 146px wide, preview well 66px high, z-index 4, sits left of the menu (right of it if no room).
- Easing: `cubic-bezier(.3,.7,.2,1)`. Moves use `--ql-m-move`, fades `--ql-m-fast`.
- Colors: only ink tokens. Candles use `--ql-up` and `--ql-down`. Toast is inverted (`--ql-text` background).

## States
- Hover or arrow keys: row highlight slides (translateY on one absolutely placed span).
- Applied toggle: a filled tick on the row. Valued action (opacity, etc.): its value on the right.
- Ruler open: row grows by 128px, Reset button, drag or wheel the tape, five presets.
- Locked: every action except Unlock says "Layer is locked"; handles refuse to drag.
- Menu shut: opacity 0, scale .96, `pointer-events: none`, tabs and list leave the tab order.
- Narrow (stage under 640px): menu sits under the layer, the preview card is left out.
- Focus: 2px `--ql-focus` outline. Reduced motion: all transitions and loops stop, autoplay is off.

## Keyboard
The layer is a button: Enter, Space, Shift+F10 or the menu key opens the menu and focuses the list. In the list (`role="menu"`, `aria-activedescendant`): Up and Down move, Left and Right switch tabs, Enter or Space applies, Escape closes and returns focus to the layer. With a ruler open: Left and Right change the value (Shift = 10), Enter keeps it, Escape puts it back.

## How to rebuild it
1. State is one `LayerState` object. Keep a history array of past states for Undo.
2. Actions are two kinds. Toggles flip a flag. Adjustables (rotate, resize, opacity, round, blur) have min, max, unit, default and presets, and open the ruler.
3. Layer: absolutely positioned box. `transform: rotate() scaleX()`, width and height from state, opacity, `clip-path` (inset with radius, or a circle for mask), `filter: blur()`. Copies are the same box offset by 22px and 16px.
4. Ruler: a wide tape element with a repeating-linear-gradient for ticks, translated by `-(value - min) * 6px`. Pointer capture on drag: value = start value minus dx / 6.
5. Open an adjustable: store a snapshot, show the ruler. Close it: if the state changed, push the snapshot on the history and show a toast. Escape restores the snapshot.
6. After every render measure the active row: move the highlight, keep the row in view, place the preview card at the row's height (clamped to the menu), and size the thin scroll thumb.
7. Preview scenes are small SVG snippets on a 136 x 62 grid. Each shape has a CSS keyframe animation looping `--qlm-speed`.
8. Canvas handles: four corner dots resize (pointer drag on window), a round handle above rotates (angle from the layer centre, Shift snaps to 15 degrees).
9. Outside pointerdown closes the menu and drops the layer's handles. Toast timers and pending timeouts are cleared on unmount.
