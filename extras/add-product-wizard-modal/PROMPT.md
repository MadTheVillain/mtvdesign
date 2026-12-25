# Add Product Wizard Modal

A four step modal for adding a product: General, Pricing, Files, Settings. It saves drafts, takes image uploads, validates the required fields and ends with a success summary. File: `extras/add-product-wizard-modal/AddProductModal.tsx`.

## When to use
- A "New product" or "New item" flow in a dashboard where a short guided form beats one long page.
- Anything that needs draft save and restore.

## When not to use
- One or two fields (use a plain form).
- Flows that need server side validation per step, unless you wire it into `onPublish`.

## Props
| Prop | Type | Default | Notes |
|---|---|---|---|
| open | boolean | required | Renders nothing when false |
| onClose | () => void | required | Called after close or discard |
| onPublish | (p: ProductPayload) => void or Promise | none | Parent decides where the record goes |
| storageKey | string | `ql.addProduct.draft` | localStorage key for drafts |
| inline | boolean | false | true renders in page flow, false is a full screen overlay |
| title, subtitle | string | Add product, Add a new product to your store. | Header text |
| categories | string[] | six sample names | Category select options |
| initial | Partial<ProductPayload> | none | Prefill values |

Payload: name, description, category, price, compare, currency, images (name and data URL), publish, guest, inventory, email.

## Layout (exact values)
- Overlay scrim: text token at 28% mix, padding 20px, z-index 1000.
- Modal: max-width 520px, radius `--ql-r-4`, background `--ql-surface-1`, shadow `--ql-lift`. A 20px grid of hairlines fades out over the top 140px.
- Header: 44px ink square with a bag glyph (`--ql-accent` fill), title `--ql-t-20` weight 600, subtitle `--ql-t-13` in `--ql-text-3`, 44px close button.
- Stepper: pill track in `--ql-surface-2`, four 44px tall pill tabs. Active tab sits on `--ql-surface-1` with `--ql-ring`. The number badge is ink when active and green (`--ql-up`) with a check when done. Under 520px the labels hide and only the numbers show.
- Body panel scrolls on its own (6px scrollbar). Fields sit in a bordered card, radius `--ql-r-3`, padding 16px. Inputs are 44px tall, radius `--ql-r-2`.
- Footer: Back (ghost), Save as draft (soft pill), primary action (ink pill, flex 1). Label is "Next step" and becomes "Publish product" on the last step.

## Behaviour
- Step 1 needs a name. Step 2 needs a price above 0. Failing shows a toast and a red border (`--ql-down`) on the field. Going back is always allowed. Jumping forward runs validation.
- Save as draft writes the form (without images) to localStorage and shows "Draft saved". On open, a saved draft is restored with "Draft restored".
- Publish: button shows "Publishing...", waits 900ms, clears the draft, awaits `onPublish`, then shows the success view (green check pops in, 400ms) with a summary and Add another or View product.
- Close asks "Discard this product?" in the footer when there is typed input. Escape does the same.
- Images: drop or browse, images only, max 10, shown as a thumbnail grid with a remove button.
- Toggles are real switch buttons (`role="switch"`), 44px hit area, 44x24 track.
- Toast: ink pill, bottom centre, auto hides after 1800ms.

## Motion
Panel fade in 400ms (4px rise). Buttons scale to 0.97 on press (150ms). Toggles and tabs 160ms. All of it is off under `prefers-reduced-motion`.

## Rules to rebuild it elsewhere
- Keep draft state in one object. Clear timers on unmount and never set state after unmount.
- Colors only from tokens (ink on ivory), green and red only for done and error.
- Every control is a real button or input with a label, a 44px target and a 2px focus ring in `--ql-focus`.
- Uploaded thumbnails come from the user, so the file contains no pictures of its own.

Credit: adapted from Cue (cuedesign.space), MIT.
