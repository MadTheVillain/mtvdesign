# ZoomOnboarding

File: `components/zoom-onboarding-flow/ZoomOnboarding.tsx` (default export `ZoomOnboarding`, named `Demo`). CSS prefix: `qlzo-`.

## What it is
A three step setup card (journal, account, rule). The form is on the left. On the right is a drawing of the journal the person is building. Each step moves a "camera" to the part of the drawing that the answer changes: the name lands in the title bar, the account appears in the sidebar, the rule appears in a rules card. After the last step a ready screen shows the whole window, scaled down, under the title.

## When to use
First run setup of a journal, a workspace or a project where seeing the result helps. Use it when each answer has a visible effect.

## When not to use
Long forms, forms with many fields per step, or anything where the answers have no visible result. Do not use it for sign up.

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| markets | string[] | ES, NQ, CL, GC | choices on step 1 |
| kinds | string[] | Evaluation, Funded, Own capital | choices on step 2 |
| rules | RuleOption[] | 3 demo rules | `{id,label,min,max,start,format(n)}`; the stepper clamps to min and max |
| words | per step `{word,title,text}` | demo copy | pill word, title, line under it |
| text | object | demo copy | every other word, plus `used(f)`, `step(n,total,word)`, `summary(value,rule)` |
| defaultValue | Partial<SetupValue> | empty | `{journal,market,account,kind,rule,limit}` |
| defaultStep | number | 0 | start step |
| onChange(value) | fn | none | every answer |
| onStepChange(step,index) | fn | none | step moved |
| onFinish(value) | fn, may be async | none | after the last step. Throw to stay and show the error text |
| onOpen(value) | fn, may be async | none | the main button of the ready screen. Without it the button does nothing |
| onStartOver() | fn | none | reset pressed |
| loadTime | number | 700 | minimum spinner time in ms |
| height | string or number | 680px | any CSS height |
| className, style | | | on the root |

## Exact values
- Card: radius `--ql-r-4`, shadow `--ql-lift`, background `--ql-surface-1`. Width is 100% of the parent.
- Form column: 440px wide, padding 44px 0 40px 52px, content 348px. Title `--ql-t-40`, letter-spacing -0.03em.
- Drawing: 1160 x 680 px, font `--ql-t-14`. Frame inside has radius 24, rim padding 7, grid 52px title row and 196px sidebar.
- Camera shots: journal zoom 2.05 at (92,150), account zoom 1.75 at (92,84), rule zoom 1.55 at (84,150). Ready: scale 0.74 (0.62 on phones).
- Motion: camera 950ms `cubic-bezier(.5,.02,.12,1)`. Content in 550ms `cubic-bezier(.2,1,.25,1)`. Fog on the right edge: 3 stacked masked backdrop blurs (1px, 4px, 10px), width 240px (160px on rule step).
- Under 760px of own width it is a phone layout: drawing on top, form below, step pills in the footer. Zoom is multiplied by 0.66.
- Tokens: `--ql-text`, `-2`, `-3`, `--ql-surface-1..3`, `--ql-hairline`, `--ql-hairline-strong`, `--ql-accent`, `--ql-on-accent`, `--ql-focus`, `--ql-down` (error text), radii and motion tokens, each with a fallback.

## States
- Continue is disabled until the step is valid: name and market, account name, a rule picked.
- Hover and press: choices scale to .98, buttons move 1px.
- Focus: 2px outline `--ql-focus`, offset 2px. Radio groups use roving tabindex with arrow keys.
- Busy: the label gives way to a spinner, the button keeps its width. A lock ref ignores a second press.
- Error: red line under the form with `role="alert"`.
- Empty drawing: dashed hints ("No account yet", "No rule yet") until the answers exist.
- Reduced motion: animations stop, transitions are 0.01ms.

## How to rebuild it in another stack
1. Make the drawing a fixed size box (1160 x 680) with `transform-origin: 0 0`. It sits inside an `overflow: hidden` stage to the right of the form.
2. For each step name a target element in the drawing (the window, or the rules card) and a zoom and a landing point (px, py).
3. To aim: add up `offsetLeft` and `offsetTop` of the target and its offset parents up to the drawing box, giving (x, y). Set `transform: translate(px - x*zoom, py - y*zoom) scale(zoom)`. Transition `transform` with the camera easing.
4. Dim the parts that are not the subject (opacity .28) so the eye goes to the change.
5. Re-aim on step change, on resize (ResizeObserver) and when fonts load. Turn the transition off for the resize jump (a `data-now` attribute for one frame).
6. Ready screen: hide the form (opacity, translate, `inert`), show the title block, scale the whole drawing to .74 and centre it below.
7. The drawing is `aria-hidden`. The form is a real `<form>`; Enter submits when valid.
