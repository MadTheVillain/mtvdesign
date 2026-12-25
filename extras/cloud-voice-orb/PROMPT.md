# Cloud Voice Orb

File: `extras/cloud-voice-orb/VoiceOrb.tsx`. React + TypeScript, no dependencies, one WebGL2 fragment shader, CSS inside the file under `.vorb`.

## What it is
A voice call card. A soft orb with clouds flowing inside it sits above a status label. The "Talk" pill splits into three round buttons (Mute, Pause, End) with a small spring. During a call the orb takes turns: Listening (it swells with the real microphone), Thinking (it shrinks a little, clouds swirl faster), Speaking (it breathes with a simulated voice).

Use it for an assistant or voice-note entry point. Do not use it where a plain record button is enough, or where WebGL is not allowed and a static icon would do.

## Props
| Prop | Default | Meaning |
|---|---|---|
| title, subtitle | text | card heading |
| labels | map | text per state: idle, listening, thinking, speaking, muted, paused |
| talkLabel | "Talk" | start button text |
| listenColors, speakColors | token mixes | four CSS colours [deep, mid, cloud, rim] |
| orbSize | .24 | orb radius as a share of card width |
| flowSpeed | 1 | cloud speed |
| turns | 3.4 / 1.7 / 4.2 | seconds for listening, thinking, speaking |
| state, level | none | control the state and loudness 0..1 yourself |
| useMic | true | ask for the microphone on Talk |
| autoplay | false | pretend call that loops, first touch stops it |
| showTimer, width, backdrop | true, 400, false | timer top right, card width, page colour |
| onStart, onEnd(ms), onMute, onPause, onStateChange, onMicError | none | callbacks |

## Exact values
- Card: 4:5, radius `--ql-r-4`, surface `--ql-surface-1`, shadow `--ql-lift`. Title `--ql-t-20` weight 500, subtitle `--ql-t-14` in text-3.
- Orb canvas: square, full card width, centred at 45% from the top. Status label at 68%, 20px tall, rolls up on change (500ms).
- Buttons: 56px tall. Talk is 132px wide pill (accent fill). Mute and Pause are 56px circles (surface-3), End is a circle in `--ql-down`. Open offsets are -76px, 0, +76px, with 40ms and 80ms delays and a spring curve `cubic-bezier(.3,1.35,.45,1)`. Talk scales to .4 and fades.
- Orb colours come from the tokens: deep = text 60% in surface-1, mid = 36%, cloud = surface-1, rim = 16%. Speaking uses a slightly lighter set. Resolve CSS colours to RGB at runtime (a hidden probe element and getComputedStyle) every 30 frames so a theme switch is followed.
- Shader: ray-free sphere, three octaves of value noise, domain-warped cloud layers at two depths, soft top light, thin rim. Uniforms: res, t, lvl (loudness), swirl (speed), shrink (thinking), rad, P[4].
- Smoothing: loudness rises at rate 5 and falls at 3 per second. Colours blend at 1.8 per second.
- Level while listening: mic time-domain average; no mic means a simulated voice.

## Rules
- Controlled `state` wins over its own turns. Always stop mic tracks, close the AudioContext, cancel the animation frame and clear timers on unmount.
- No WebGL2: draw a CSS radial-gradient circle with the same colours.
- Reduced motion: time is frozen (clouds still), no autoplay. The orb still reacts to level.
- Buttons are keyboard operable with a 2px `--ql-focus` outline. Mute and Pause use `aria-pressed`. The status label is `role="status"`.

Credit: adapted from Cue (cuedesign.space), MIT.
