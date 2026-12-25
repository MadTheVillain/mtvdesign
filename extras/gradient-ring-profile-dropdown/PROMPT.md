# Ring Profile Dropdown

File: `extras/gradient-ring-profile-dropdown/ProfileDropdown.tsx`. React + TypeScript, no deps.

## What it is
A compact action bar for an app header: a 44px round sun/moon theme toggle and a 48px avatar inside a gradient ring. Hovering the avatar (mouse), tapping it, or pressing Enter / Arrow Down opens a 250px menu. Items slide in one after another. One item carries a small ink "PRO" badge. A hairline divider separates the last group (Help, Sign out).

## When to use
App headers, dashboards, any account menu.
## When not to use
Long menus, nested menus, or menus that need search.

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| avatar | generated art | Any node; fills a circle |
| seed | 3 | Seeds the generated avatar |
| avatarLabel | "Open profile menu" | Button label |
| ring | ink, text-3, hairline-strong tokens | Three CSS colors of the ring gradient (135deg) |
| topItems, bottomItems | demo sets | `{ id, label, icon?, badge?, href? }` |
| themeToggle | true | Show the sun/moon button |
| openOnHover | true | Mouse hover opens; touch and keyboard use click |
| defaultOpen | false | Start open |
| menuWidth | 250 | px |
| onSelect, onThemeChange, onOpenChange | none | Callbacks |

## Exact values
- Menu: top 14px under the avatar, right aligned, radius `--ql-r-3`, shadow `--ql-lift`, padding 8px. Closed state: opacity 0, scale .96, translateY(-10px), origin top right. Open transition `--ql-m-move` with `cubic-bezier(.22,1,.36,1)`. An invisible 14px bridge keeps hover alive while the pointer crosses the gap.
- Items: min height 44px, radius `--ql-r-2`, 18px stroke icons (1.5px) in `--ql-text-3`, label `--ql-t-14` weight 500. Hover fill `--ql-surface-2`. Entrance: each item fades and slides from -6px, delayed 0.19 x `--ql-m-fast` per index.
- Ring avatar scales to 1.05 while open (spring easing). The toggle swaps sun and moon with a 90deg rotate and scale .6 to 1.
- The theme toggle sets `data-theme` on the component's own root, so all `--ql-*` tokens inside flip. It starts from the nearest parent `data-theme`.

## Rules for rebuilding
- Close on outside pointer-down and on Escape (focus returns to the avatar). Arrow keys move between items.
- Reduced motion: no slide-in, no scale, only an opacity fade.
- Focus ring 2px `--ql-focus`.
- Avatar is generated or passed in; never an image URL in the library.

Credit: adapted from Cue (cuedesign.space), MIT.
