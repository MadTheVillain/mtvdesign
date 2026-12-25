# Sidebar Item

## What it is
A short sidebar card: the lowercase text wordmark on top, then nav rows. A row is an icon, a label and an optional count badge. The active row sits on a raised chip. The card can collapse to icons only.

## When to use it
- Desktop and tablet app navigation with 4 to 10 pages.

## When not to use it
- Phones. Use Phone Nav.
- Deep trees. This piece has one level.

## Where the file is
`components/sidebar-item/SidebarItem.tsx`. Copy that one file. Tokens are in `tokens/tokens.css`.

## Props
| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| items | { id, label, icon, badge?, section? }[] | required | Rows. icon is a built-in name (home, journal, chart, stats, calendar, plan, settings) or a ReactNode. section adds a small label above that row |
| activeId | string | required | The current row. Gets aria-current="page" |
| collapsed | boolean | false | Icon-only mode. Labels stay for screen readers |
| onSelect | (id) => void | none | A row was pressed |
| wordmark | string | "quantlab" | Text at the top. Collapsed shows its first letter |

## Exact values
- Card: 285px wide (84px collapsed), radius 28px, padding 14px 16px 16px, --ql-surface-1 with --ql-ring and --ql-sheen, soft drop shadow.
- Wordmark: 20px, weight 700, tracking -0.04em, display font.
- Row: min 44px tall, radius 10px, gap 10px, 14px weight 500, 20px icon. Inactive --ql-text-2. Hover --ql-surface-2. Active --ql-surface-3 with a 1px --ql-hairline-strong ring.
- Badge: ink pill, min 20px, 11px weight 700. Collapsed it moves to the icon corner at 16px.
- Section label: 11px caps, tracking 0.06em, --ql-text-3. Collapsed it turns into a hairline.
- Motion: width, color, background --ql-m-fast 160ms. Press scale 0.98 in --ql-m-press 150ms.

## States
Default, hover (hover devices only), active, focus-visible (2px --ql-focus ring), pressed, collapsed, reduced motion (no transitions).

## Rules to rebuild it in another stack
- Use nav with buttons or links. Mark the current row with aria-current="page".
- In collapsed mode keep an accessible name (label plus count) and a title.
- Badges are ink, never red or green.
- Colors, radii and motion come from the --ql- tokens, always with a fallback.
