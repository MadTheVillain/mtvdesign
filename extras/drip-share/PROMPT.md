# Drip Share

A picture or document page that melts into its own row of share buttons. Hold it (or click it) and drops leave its lower edge, neck and all, then settle into a row. Slide to a drop and let go: the picture is pulled into that drop, a tick draws, and the picture comes back. File: `extras/drip-share/DripShare.tsx`. No dependencies (raw WebGL).

## When to use
- A share or export action tied to one object: a report page, a chart snapshot, a result card.

## When not to use
- Toolbars with many actions (it holds 2 to 6 drops). Anything that must be one tap and instant.

## Props (all optional)
| Prop | Default | Notes |
|---|---|---|
| src | art drawn in code | Your picture. Cross-origin pictures that block pixel reads fall back to plain drops |
| alt, caption | Picture, "Hold to share" | Caption sits under the picture at rest |
| targets | message, mail, post, send, copy | Built-ins plus `{ id, label, icon, onSelect }`. "more" opens the device share sheet when present |
| onShare | none | Return false to stop the built-in action |
| onOpen, onClose | none | Called only for real (not autoplay) use |
| url, title, file, fileName | page url | What gets shared |
| tone | `--ql-accent` | Drop color, any CSS color |
| width, ratio, radius | 232, 1.25, 24 | Picture size in px, height over width, corner |
| edge | false | Hairline around the picture |
| speed, holdDelay | 1, 150 | Time scale, ms before a press counts as a hold |
| sound, volume | true, 0.6 | Sounds are synthesized, play on human actions only |
| autoplay, idleDelay | true, 6000 | Silent tour that stops on first touch |
| startOpen | false | Show the drops out and still, for posters |
| labels | English | Text for each target and status |

Built-in message, post and send only call `onShare`. Mail opens a `mailto:` link. Copy copies the picture or the link.

## Behaviour
- Press and hold 150ms opens. Release on a drop picks it. Release elsewhere, click outside or Escape closes. Keyboard: Enter on the picture opens and focuses the first drop, arrows move, Enter picks.
- Pick sequence: drops pull together over 620ms, status text shows under the drop for 1100ms, then the picture is released over 720ms.
- Drops are 50px circles (radius 25). Spacing is at most 58px, so up to 6 fit under a picture 232px wide or more. The stage scales down when the box is narrower than it.
- Hovered drop grows by 5px radius, its label shows below.

## How the liquid works
One fragment shader draws the picture box and each drop as signed distance shapes, joined with a smooth minimum so necks form. The picture texture is a 1024px canvas. The canvas exists only while drops are out and is released 8s after they close. Plain CSS circles are used with reduced motion, no WebGL or a lost context.

## Rules to rebuild it elsewhere
- Colors from tokens: ink drops (`--ql-accent`) with `--ql-on-accent` glyphs, text in `--ql-text-3`. The default picture reads ink and surface tokens once at mount.
- All timers, rAF, listeners, the audio context and the GL context are cleaned up on unmount.
- Focus ring 2px `--ql-focus` on the picture and each drop. Drops are 50px, above the 44px minimum.
- No outside pictures. Draw the default art in code.

Credit: adapted from Cue (cuedesign.space), MIT.
