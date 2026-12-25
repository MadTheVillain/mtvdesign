# Phone Nav

## What it is
A floating pill bar pinned near the bottom of a phone screen. Tabs sit left and right of a raised center plus button for the main add action. The bar is frosted and lifted off the page.

## When to use it
- Phone width (900 px and below) apps with 2 to 6 daily pages and one main add action.

## When not to use it
- Wide screens. Use a sidebar there (see Sidebar Item).
- More than 6 destinations. Put the rest in a menu sheet.

## Where the file is
`components/phone-nav/PhoneNav.tsx`. Copy that one file. Tokens are in `tokens/tokens.css`.

## Props
| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| items | { id, label, icon }[] | required | Tabs. icon is a built-in name (home, journal, chart, stats, profile, plus) or a ReactNode. Split evenly around the plus |
| activeId | string | required | The current tab. Gets aria-current="page" |
| onSelect | (id) => void | none | A tab was pressed |
| onAdd | () => void | none | The plus was pressed |
| addLabel | string | "Log trade" | aria-label of the plus |
| ariaLabel | string | "Phone navigation" | aria-label of the nav |

The bar is positioned absolute inside its nearest positioned parent. Use position: fixed in a real app.

## Exact values
- Bar: left/right 12px, bottom calc(10px + env(safe-area-inset-bottom)), max-width 520px, padding 6px, radius 26px.
- Fill: --ql-surface-2 at 88% with blur(18px) saturate(1.4). Shadow: --ql-lift.
- Tab: min 48px tall and 44px wide, radius 20px, 11px label weight 550, 20px icon, gap 2px. Active: --ql-text on --ql-surface-3. Inactive: --ql-text-3.
- Plus: 48 x 44 ink block, radius 18px, raised 14px above the tab line, 4px halo ring in the bar color. Hit area 48 x 48.
- Motion: color and background --ql-m-fast 160ms. Press scale 0.97 (plus 0.94) in --ql-m-press 150ms.

## States
Default, active tab, hover (hover devices only), focus-visible (2px --ql-focus ring), pressed, reduced motion (no transitions, no scale).

## Rules to rebuild it in another stack
- Use a nav element with a label. Tabs are buttons or links. Mark the current one with aria-current="page".
- Keep 44 px minimum touch targets and the safe-area bottom padding.
- Color is only ink. No green or red here.
- Colors, radii and motion come from the --ql- tokens, always with a fallback.
