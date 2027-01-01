# Voice sand

A chat box you can talk to. While it listens, a pile of dots at the bottom moves with your voice, and for each new word dots fly up, blur into its shape and turn into real text. Stop, and the pile falls and the words are in the text box.

## When to use
- A chat or prompt box where speaking is a real option beside typing.

## When not to use
- A single line search. Long dictation (over two minutes). Anywhere speech must never leave the device: the browser's speech recognition may use its maker's service.

## Where
`components/voice-sand/VoiceSand.tsx`. Copy that one file and `tokens/tokens.css`.

## Props
| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| value | string | required | controlled |
| onChange | (value) => void | required | typing, and once when listening ends |
| onSend | (value) => void | none | Enter or the send button |
| source | VoiceSandSource | microphoneSource | where words and loudness come from |
| placeholder | string | Ask anything | |
| label | string | Message | aria-label of the text box |
| autoStart | boolean | false | only for a sample source |

Also exported: `microphoneSource`, `sampleSource(text)`. A source is `({ words, end }) => { level, stop, abort } | null`.

## Exact values
- Box radius `--ql-r-4`, `--ql-surface-2`. Buttons 44 px circles. Listening height 150 px, or the words plus 94. Words scroll past 188 px.
- Dots on a 3.3 px grid, drawn in `--ql-text`. Pile height follows loudness on a spring: quick up, slow down.
- A word gets 26 to 84 flying dots plus a grain in its letter shapes. Flight 0.31 to 0.50 s, text sweeps in from 0.64 s.
- A corrected word gets no flight, only a quick sweep. Stop: pile falls in 0.38 s.

## States
idle, listening (empty and with words), settling, blocked, failed, nothing heard, not supported.

## Reduced motion
The pile is one still picture. No flying dots, no sweep: words simply appear.

## Rules to rebuild
1. Words are real HTML text. The canvas sits behind and only draws dots.
2. The top of the pile stays a few pixels under the lowest line of text.
3. Open a second microphone stream for loudness only on desktop Chromium. On phones and Safari it breaks recognition, so pulse on each result there.
4. Escape, the stop button and a hidden tab all stop the microphone. Nothing is sent by stopping.
5. Release every track and the audio context on stop and on unmount.

## Credit
Idea from a public post on X by guanmo_ai. The code is ours.
