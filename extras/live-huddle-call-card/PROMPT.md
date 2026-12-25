# HuddleCard: a live group-call card where Join splits into the call controls

File: `extras/live-huddle-call-card/HuddleCard.tsx` (React + TypeScript, no packages, default export plus `Demo`).

## What it is
One card (380px wide, shrinks to fit, at least 430px tall, `--ql-surface-1`, `--ql-r-4` corners, `--ql-lift` shadow, padding 24). Header: "# design-crit" and a grey "huddle", and a live timer on the right (12:04, counts up every second). A centered row of round avatars (52px, 8px apart, 4 shown then "+3"). The person talking grows to 66px with a spring. Under it "Noor is talking". Then the big line "7 people are in the huddle" (`--ql-t-20`, weight 500) and two pill buttons, 52px tall: Not now and Join.

## When to use
A chat or team app that wants a live call invitation inside a message list or a sidebar. Not a full call screen.

## Avatars
Drawn in code by `<Face seed>`: a head and shoulders in ink tones, picked by `seed`. Pass `renderAvatar={(m) => ...}` to show your own picture; it fills a round box. Each avatar gets a progressive blur on its rim: three radial masked layers of backdrop blur (1px, 3px, 6px) plus a faint mist at the edge. Names here are made up; use your own.

## Props
| Prop | Default | Notes |
|---|---|---|
| channel | "design-crit" | |
| people, me | 7 samples, "You" | `{id, name, seed?}` |
| elapsed | 724 | seconds already in the call |
| maxShown | 4 | avatars before "+N" |
| speakingLoop | true | people take turns every 2.6s |
| width | 380 | px |
| labels | English | `{n}` is the head count; also mute, unmute, camera and share labels |
| renderAvatar | none | |
| simulate | false | demo: joins, mutes, shares, leaves, repeats; any click, tap or key inside stops it |
| backdrop | false | paints `--ql-bg` around the card |
| onJoin, onDecline, onMuteChange, onCameraChange, onShareChange, onLeave, onRejoin | none | never called by the demo |

## States
1. Invite: as above. Not now folds the card into one line: channel, "7 people", a small Join (44px tall).
2. Join: the Join button splits into four pieces that spring apart over about 1.55 x `--ql-m-move` with `cubic-bezier(.3,1.35,.45,1)`: mic, camera, share (52px circles, `--ql-surface-2`) and Leave (96 x 52, `--ql-down` fill, `--ql-on-accent` text). Icons fade in as they land. Your avatar hops in from below. Avatars shrink to 46px (talker 60px) so all fit.
3. Mic: muted turns the button ink (`--ql-accent`) and draws a slash. Camera on: ink button and a 2px `--ql-up` ring on your avatar. Share: a 54px strip "You're sharing your screen" with a Stop button replaces the big line.
4. Leave: the four pieces fold back into one full-width ink pill and the text becomes "You left the huddle" with a Rejoin button.
Demo timeline: join at 2.6s, mute 4.8s, unmute 6.4s, share 7.8s, stop 10.2s, leave 11.8s, reset 14.6s.

## Rules
- All controls are real buttons, 44px or more, with a 2px `--ql-focus` outline on `:focus-visible`. Pressed states use `aria-pressed`. Hidden pieces are removed from tab order.
- The talking line is `aria-live="polite"`.
- Colors, type, radii and durations are `--ql-*` tokens. Only up (green ring) and down (Leave) use color.
- Reduced motion: transitions about 0, no demo, nobody switches talker.
- Clear every timer and interval on unmount. Callbacks are held in a ref so props can change without restarting the demo.

Credit: adapted from Cue (cuedesign.space), MIT.
