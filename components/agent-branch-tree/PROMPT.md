# AgentBranchTree

File: `components/agent-branch-tree/AgentBranchTree.tsx` (default export `AgentBranchTree`, named `Demo`, helper `fmtRisk`). CSS prefix: `qlab-`. No dependencies.

## What it is
A branch tree card for a day plan. A goal hub and a "Rules check" hub fan out into one card per setup branch, and every branch merges into a "Review" hub. Each branch has a name, a one line rule, a risk limit in R and a status. Run session plays a simulation: rules check, all branches watch, one branch stops and asks "Take it / Skip", then everything merges. Click a card to edit it in a popover.

## When to use
Planning flows, review flows, checklists with branches and a merge point, or any "fan out, wait for one answer, fan in" story.

## When not to use
Deep trees (more than 2 levels), free-form graphs, or editing dozens of nodes. Max 5 branches here.

## Props
| name | type | default | meaning |
| --- | --- | --- | --- |
| goal | string | "Tuesday plan" | Title and goal hub label |
| goalNote | string | "Demo session, ES and NQ" | Small line in the goal hub |
| branches | Branch[] | 3 demo branches | `{id,name,rule,limit,confirm?,question?}` |
| budget | number | 2 | Day risk budget in R. Limits cannot add up to more |
| onChange | (branches) => void | none | After every edit, add, remove |
| onRun | (branches) => void | none | Run started |
| onDecision | (branch, take) => void | none | Skip or Take it pressed |
| onDone | ({used,budget,branches}) => void | none | All branches merged |
| autoRun | boolean | false | Demo: start one run after 1 s |
| minHeight | number | 600 | Card min height in px |
| className, style | | | Passed to the root |

Branch fields: `limit` in R (steps of 0.25, max 1), `confirm` makes it ask before entry, `question` is the text shown with the buttons.

## Exact values
- Root: radius `--ql-r-4`, bg `--ql-surface-2`, ring `--ql-ring`. Container query switches to the stacked layout under 660 px.
- Wide grid columns: `auto auto minmax(0,330px) auto`, column gap 54 px, cards gap 12 px. Cards radius `--ql-r-3`, hubs `--ql-r-2`.
- Connectors: SVG overlay, stroke 1.5 px `--ql-hairline-strong`; done = `--ql-text`; ask = dashed 4 4. Flow dash: `pathLength=1000`, dasharray `140 860`, offset 1000 to 0, 1600 ms, cubic-bezier(.45,0,.55,1), infinite.
- Corner radius of elbows 16 px. Card entry: opacity only, 420 ms. Popover: 300 px wide, 280 ms, `z-index: 5`.
- Tick every 60 ms, progress +0.034 per tick (slower for lower branches). Rules check lasts 900 ms, branches start 260 ms apart.
- Tokens: text, text-2, text-3, hairline, ring, lift, accent, on-accent, up, up-wash, down, focus, r-2..r-4, r-pill, t-11..t-20, m-fast, m-move, m-press.

## States
- Branch: Waiting (dashed circle), Watching (pie that fills with progress), Needs you (filled chip, dark border, gate dot on its output line), Done (check, up color), Skipped (done with 0R used).
- Hover on Add branch lightens its background. Focus: 2 px outline `--ql-focus`, offset 2 px. Active: scale .97.
- While a popover is open, other cards drop to 45% opacity.
- Empty: a plan needs at least one branch (Remove says so). Add is refused at 5 branches or when no budget is left. Messages go to a polite `role="status"` line.
- Reduced motion: no animation, no flow dashes, the run finishes in steps without easing.

## How to rebuild it
1. Layout is plain CSS grid, not absolute positions. Hubs and the card column are grid children.
2. After every render (layout effect) measure each node with `getBoundingClientRect` relative to the canvas. Store it in state only if it changed. Also re-measure from a ResizeObserver on the canvas.
3. Draw paths from those rects: goal to rules is a straight line, rules to each card and each card to review are elbows (horizontal, rounded corner, vertical, rounded corner, horizontal). In the stacked layout draw one vertical trunk at x=14 with a short rounded stub into each node.
4. A path takes its look from the status of the branch it touches. A watching branch also gets the animated flow path on top.
5. Risk used per branch: normal branches `limit * progress`. Confirm branches stay at 0 until Take it, then fill from 50% to 100% of progress. Skip keeps 0.
6. One interval advances all watching branches. A confirm branch stops at 0.5 with status ask. Answering sets `taken` and resumes. Guard: only act if the status is still ask, so a second tap does nothing.
7. All timers carry a run id. Stop, a new run and unmount bump the id and clear them, so late callbacks never write state.
8. Popover: absolute inside the canvas, right of the card, flipped left if it does not fit, bottom sheet when stacked. Focus the name field on open, Escape closes and returns focus to the card, a pointer down outside closes it.
9. The ask buttons sit beside the card button, never inside it (no nested buttons).
