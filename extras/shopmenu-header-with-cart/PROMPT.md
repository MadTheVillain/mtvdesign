# Shop Menu Header With Cart

A shop header: a left pill of menus and a right pill with a ZIP field and Cart (n). Three kinds of hover menu, a cart with quantities, a total and a two step checkout, and an Add to Cart flight where a copy of the box lifts off and lands on the cart. File: `extras/shopmenu-header-with-cart/ShopMenu.tsx`. No dependencies.

## When to use
- Small shops, galleries and brand sites with a short catalogue.

## When not to use
- Large catalogues that need search and filters. Real payments: it never asks for card details, send people to your payment page from `onCheckout`.

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| brand | quantlab | First button of the left pill |
| menus | three samples | `{ label, kind: "groups" | "places" | "notes", ... }` |
| products | six sample prints | `{ id, name, kind?, price, image }` |
| featured | three ids | Products in the demo page boxes |
| defaultCart | three items | `{ id, quantity }[]` |
| maxQuantity, delivery | 9, 6 | Limits and flat delivery fee |
| zip, showZip | 12345, true | ZIP field in the cart pill |
| formatPrice | `$` + 2 decimals | |
| openDelay, closeDelay, flightTime | 90, 320, 950 | ms |
| apiRef | none | Gives `add(id, fromElement)`, `open(panel)`, `clear()` |
| demoPage | false | Adds a tagline and three product boxes under the header |
| initialPanel | none | A menu index, or "cart", open on first render |
| autoplay, autoplayIdle | false, 6000 | Tour of every menu and the cart, stops on touch |
| text | English | Labels such as Cart, Add to Cart, Quick Checkout |
| onBrand, onLinkSelect, onAdd, onCartChange, onZipChange, onCheckout, onOpenChange | none | Tour never calls them. `onCheckout` may throw to show an error |

Image values like `art:0` to `art:5` draw a built-in print in the page colors. Any other string is used as an image address.

## Behaviour and values
- Header row 42px high, pills are 42px with 5px padding and 32px buttons (44px hit area through padding on a pseudo element). A soft pill (`--ql-surface-3`) slides under the open button over 400ms, cubic-bezier(.165,.84,.44,1).
- Menu panels are 282px (groups), 460px (places), 430px (notes) wide, open under the button, cards stagger in at 45ms. The cart is 383px wide, right aligned, and scrolls with a fade mask.
- Menus open after 90ms of hover, close 320ms after leaving. Click also opens, Arrow Down moves focus in, Escape and outside click close. Menu and cart never show together.
- Notes menu: five SVG lines morph between figures (rings, sheets, arrows, return), 620ms each, 35ms apart.
- Cart: quantity 1 to 9, going under 1 removes the row and shows "Put it back". Checkout steps: Quick Checkout, Pay (total), Placing order, Keep Looking. View Total opens a summary.
- Tokens: page `--ql-bg`, boxes `--ql-surface-1`, cards `--ql-surface-2`, picked `--ql-surface-3`, text `--ql-text`, muted `--ql-text-3`, pay button `--ql-accent` on `--ql-on-accent`. Cards carry `--ql-ring`. Radii `--ql-r-4` and pill.
- Under 760px of width the panels span the row and the cart hides the left pill when open. With reduced motion the flight is skipped and transitions are near zero.

## Rules to rebuild it elsewhere
- Keep timers and the tour in refs, clear them on unmount, and make callbacks fire only for real user actions.
- Every control is a real button or input with a visible 2px `--ql-focus` ring.

Credit: adapted from Cue (cuedesign.space), MIT.
