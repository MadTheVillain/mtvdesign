# Leaderboard Stage

## What it is
A card with a top-three stage: first place raised in the middle, second left, third right, each with a big rank number, an initials mark, a score in R and a streak in days. Ranked rows from 4 down sit below. The signed-in member's spot is outlined.

## When to use it
- Ranking people by R and streak days.

## When not to use it
- Dollar results. This piece never shows money, only R and days.
- A long scrolling table. Page or virtualize the rows outside this piece.

## Where the file is
`components/leaderboard-stage/LeaderboardStage.tsx`. Copy that one file. Tokens are in `tokens/tokens.css`.

## Props
| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| entries | { id, name, initials, r, streak }[] | required | Already sorted best first. The first three go on the stage |
| currentId | string | none | Highlights that person, on the stage or in the rows |
| title | string | "Leaderboard" | Heading and aria-label |

Initials are text (1 or 2 letters). There are no photos.

## Exact values
- Card: --ql-r-4 24px, padding 20px, --ql-surface-1 with --ql-ring and --ql-sheen.
- Stage: 3 columns 1fr 1.15fr 1fr, gap 8px, bottoms aligned. First place is taller (extra top padding), on --ql-surface-3 with --ql-lift. Others on --ql-surface-2.
- Rank numbers: display font, 56px (72px for first), weight 700, tracking -0.058em, tabular. First is full ink, others at 55% opacity --ql-text-2.
- Mark: ink circle, 44px (56px first, 36px in rows).
- Score: display font, 20px on stage, 16px in rows, tabular, never wraps. Format +12.4R or -1.6R, with the sign. Round first, then sign: a value that rounds to 0.0 prints "0.0R" with no sign. A non-finite value prints "n/a". Streak text is "41-day streak".
- Row: 56px tall, hairline between rows, columns 32px rank, 36px mark, name, score. Current row is --ql-surface-3 with a 1px ring. Current on the stage gets a 2px ink ring.
- Under 480px: numbers 40px (52px first), tighter gaps.

## States
Default, current member, fewer than three entries (missing spots stay blank), empty ("Nothing here yet"), reduced motion (nothing animates).

## Rules to rebuild it in another stack
- Use an ordered list. Visual order on the stage is 2, 1, 3 but each spot says its rank to screen readers.
- Show R with a sign and days for streaks. Never show dollars. Do not color gains green or losses red here, the sign carries it.
- Initials only, never photos.
- Colors, radii and type come from the --ql- tokens, always with a fallback.
