"use client"
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * CdPlayer: a music card with a disc peeking out of its top (React 18/19 + TypeScript, no dependencies).
 *
 * The top half of a disc sticks out of the card and turns while the song plays (light speed blur, like a
 * real disc). Under it: four small bars (play / pause), artist, song, a short progress line and the time,
 * with a plain "Lyrics" button next to the time.
 *   - Tap the disc: it grows over the whole card. Tap the centre hub (or press Esc) to close it.
 *   - Swipe the disc left / right, or press the arrow keys: it rolls off and the next song rolls in.
 *   - Tap the bars (or Space, or the open disc): play / pause.
 *   - Tap "Lyrics": the artist and song make way for three lines of lyrics, the current one in the middle.
 *
 * Demo tour (`autoplay`): while nobody touches the card it shows everything by itself and loops.
 * The first touch, click or key stops the tour; it starts again after `autoplayIdle` ms.
 *
 * Disc art is generated from `art` (a number), so no pictures are needed. Without `src`, time is simulated.
 * Reduced motion: no tour, the disc does not turn, songs swap without rolling, no blur.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"

export type LyricLine = { time: number; text: string }

export type CdTrack = {
  title: string
  artist: string
  /** Seed for the generated disc art (any whole number). */
  art: number
  /** Length in seconds (used when there is no `src`, or until the audio reports its own length). */
  duration: number
  /** Audio file. Leave out to simulate the time. */
  src?: string
  /** Timed lines ({ time in seconds, text }), or plain lines that run every `lyricEvery` seconds. */
  lyrics?: LyricLine[] | string[]
}

export type CdPlayerProps = {
  tracks?: CdTrack[]
  /** Controlled: index of the current song. */
  index?: number
  defaultIndex?: number
  /** Controlled: playing or paused. */
  playing?: boolean
  defaultPlaying?: boolean
  /** Controlled: disc grown over the card. */
  open?: boolean
  defaultOpen?: boolean
  /** Controlled: lyrics shown in place of the name. */
  lyrics?: boolean
  defaultLyrics?: boolean
  /** Where the first song starts, in seconds (demo). */
  startAt?: number
  /** Go to the next song when one ends. */
  autoNext?: boolean
  /** Demo tour while nobody touches the card. */
  autoplay?: boolean
  /** ms before the tour makes its first move. */
  autoplayDelay?: number
  /** ms without a touch before the tour starts again (0 = never after the first touch). */
  autoplayIdle?: number
  /** Card width in px (height is the same). */
  size?: number
  /** Seconds per turn of the disc. */
  spinSeconds?: number
  speedBlur?: boolean
  edgeBlur?: boolean
  lyricEvery?: number
  lyricStart?: number
  /** Px the disc must be dragged to change song. */
  swipeDistance?: number
  lyricsLabel?: string
  hideLabel?: string
  playLabel?: string
  pauseLabel?: string
  /** Paint the page background behind the card (demo only). */
  backdrop?: boolean
  className?: string
  style?: React.CSSProperties
  onTrackChange?: (index: number, track: CdTrack) => void
  onPlayChange?: (playing: boolean) => void
  onOpenChange?: (open: boolean) => void
  onLyricsChange?: (shown: boolean) => void
  /** The disc was swiped (1 = next, -1 = previous). */
  onSwipe?: (direction: 1 | -1) => void
  /** Every second while playing: current time and length, in seconds. */
  onTimeUpdate?: (time: number, duration: number) => void
}

export const SAMPLE_TRACKS: CdTrack[] = [
  { title: "Slow Orbit", artist: "Example Artist One", duration: 146, art: 0, lyrics: ["Hold the light a little longer", "we were drifting past the moon", "every window turning amber", "every street a quiet tune", "spin me slow, don't let it end", "the night is round and so are we", "spin me slow, around again", "and leave the morning out at sea"] },
  { title: "Paper Tides", artist: "Example Artist Two", duration: 203, art: 1, lyrics: ["Folded notes along the shoreline", "every word gets washed away", "I keep writing you in pencil", "so the rain can have its say", "paper tides, paper tides", "carry me where the ink runs blue", "paper tides, paper tides", "I'll fold another one for you"] },
  { title: "Neon Pastures", artist: "Example Artist Three", duration: 178, art: 2, lyrics: ["Green lights humming in the meadow", "cattle sleeping under signs", "we ran barefoot through the glow", "counting cars instead of time", "oh, the fields are lit tonight", "every flower plugged into the sky", "oh, the fields are lit tonight", "and nobody asks us why"] },
  { title: "Late Ferry", artist: "Example Artist Four", duration: 231, art: 3, lyrics: ["Missed the last one by a minute", "watched it shrinking on the bay", "you said stay, the dog said stay", "so we sat and let it fade", "late ferry, take your time", "we've got coffee and a coat", "late ferry, take your time", "we'll be on the morning boat"] },
]

/** Disc art drawn with CSS gradients only: rings, rays, dots or a sunburst, varied by seed. */
function discArt(seed: number): React.CSSProperties {
  const ink = (p: number) => `color-mix(in srgb, var(--ql-on-accent, #faf9f6) ${p}%, transparent)`
  const k = ((seed % 4) + 4) % 4
  const n = Math.abs(seed)
  let image: string
  let size: string | undefined
  if (k === 0) {
    const g = 7 + (n % 3) * 2
    image = `repeating-radial-gradient(circle at 50% 50%, transparent 0 ${g}px, ${ink(34)} ${g}px ${g + 2}px), radial-gradient(circle at 50% 50%, ${ink(0)} 38%, ${ink(26)} 40% 62%, ${ink(0)} 64%)`
  } else if (k === 1) {
    const a = 6 + (n % 3) * 3
    image = `repeating-conic-gradient(from 12deg at 50% 50%, ${ink(40)} 0deg ${a}deg, transparent ${a}deg ${a * 2}deg), radial-gradient(circle at 50% 50%, ${ink(30)} 0 30%, transparent 31%)`
  } else if (k === 2) {
    image = `radial-gradient(circle at 50% 50%, ${ink(42)} 0 2px, transparent 2.6px)`
    size = "18px 18px"
  } else {
    image = `conic-gradient(from 20deg at 50% 50%, ${ink(0)} 0deg, ${ink(34)} 40deg, ${ink(0)} 90deg, ${ink(22)} 150deg, ${ink(0)} 210deg, ${ink(38)} 270deg, ${ink(0)} 330deg), radial-gradient(circle at 50% 50%, transparent 0 46%, ${ink(26)} 47% 49%, transparent 50%)`
  }
  return { backgroundImage: image, backgroundSize: size, backgroundColor: "var(--ql-accent, #111110)" }
}

const CSS = `
.cdpk{width:100%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-family:var(--ql-font,Inter,-apple-system,"Segoe UI",sans-serif);-webkit-font-smoothing:antialiased;color:var(--ql-text,#111110)}
.cdpk *{box-sizing:border-box}
.cdpk.cdpk-bd{min-height:100vh;padding:40px 20px;background:var(--ql-bg,#f3f2ee)}
.cdpk-card{--ease:cubic-bezier(.22,.9,.24,1);--slow:calc(var(--ql-m-move,400ms)*2);position:relative;width:var(--W);height:var(--W);max-width:100%;border-radius:calc(var(--W)*.24);
  background:var(--ql-surface-1,#faf9f6);overflow:hidden;isolation:isolate;user-select:none;-webkit-user-select:none;
  box-shadow:var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28));flex:none}
.cdpk-card:focus-visible{outline:2px solid var(--ql-focus,#2a4bd7);outline-offset:3px}
.cdpk-pos{position:absolute;left:50%;top:50%;width:calc(var(--W)*.9);aspect-ratio:1;
  transform:translate(-50%,-50%) translateY(calc(var(--W)*-.5 + var(--W)*.035)) scale(1);
  transition:transform var(--slow) var(--ease);z-index:1;cursor:pointer;touch-action:pan-y}
.cdpk-card.cdpk-open .cdpk-pos{transform:translate(-50%,-50%) scale(1.62)}
.cdpk-roll{width:100%;height:100%;will-change:transform}
.cdpk-spin{position:relative;width:100%;height:100%;border-radius:50%;overflow:hidden;background:var(--ql-accent,#111110);
  box-shadow:0 0 0 1px var(--ql-hairline-strong,rgba(17,17,16,.22));
  animation:cdpk-turn var(--spin) linear infinite;animation-play-state:paused}
.cdpk-card.cdpk-on .cdpk-spin{animation-play-state:running}
@keyframes cdpk-turn{to{transform:rotate(360deg)}}
.cdpk-spin .cdpk-im{position:absolute;inset:0;pointer-events:none}
.cdpk-spin .cdpk-g{opacity:0;filter:blur(1.2px);transition:opacity var(--ql-m-move,400ms) ease,transform var(--ql-m-move,400ms) var(--ease)}
.cdpk-card{--mb:0deg}
.cdpk-card.cdpk-sb.cdpk-on{--mb:.7deg}
.cdpk-card.cdpk-sb.cdpk-fast{--mb:3.6deg}
.cdpk-card.cdpk-sb.cdpk-on .cdpk-spin .cdpk-g,.cdpk-card.cdpk-sb.cdpk-fast .cdpk-spin .cdpk-g{opacity:var(--go)}
.cdpk-card.cdpk-open .cdpk-spin .cdpk-g{opacity:0}
.cdpk-spin .cdpk-g1{--go:.5;transform:rotate(calc(var(--mb)*-1))}
.cdpk-spin .cdpk-g2{--go:.38;transform:rotate(calc(var(--mb)*-2))}
.cdpk-spin .cdpk-g3{--go:.28;transform:rotate(calc(var(--mb)*-3))}
.cdpk-spin .cdpk-g4{--go:.2;transform:rotate(calc(var(--mb)*-4))}
.cdpk-spin .cdpk-g5{--go:.13;transform:rotate(calc(var(--mb)*-5))}
.cdpk-spin .cdpk-g6{--go:.08;transform:rotate(calc(var(--mb)*-6))}
.cdpk-spin::before{content:"";position:absolute;inset:0;border-radius:50%;
  background:repeating-radial-gradient(circle at 50% 50%,transparent 0 2px,color-mix(in srgb,var(--ql-on-accent,#faf9f6) 7%,transparent) 2px 3px)}
.cdpk-spin::after{content:"";position:absolute;inset:0;border-radius:50%;
  background:conic-gradient(from 20deg,transparent 0deg,color-mix(in srgb,var(--ql-on-accent,#faf9f6) 18%,transparent) 30deg,transparent 70deg,transparent 180deg,color-mix(in srgb,var(--ql-on-accent,#faf9f6) 13%,transparent) 215deg,transparent 255deg)}
.cdpk-hub{position:absolute;left:50%;top:50%;width:34%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;
  background:color-mix(in srgb,var(--ql-on-accent,#faf9f6) 26%,transparent);z-index:2;display:grid;place-items:center;
  -webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);transition:transform var(--slow) var(--ease)}
.cdpk-card.cdpk-open .cdpk-hub{transform:translate(-50%,-50%) scale(.62)}
.cdpk-hub::before{content:"";width:64%;aspect-ratio:1;border-radius:50%;background:var(--ql-surface-2,#eeede8);border:1px solid color-mix(in srgb,var(--ql-on-accent,#faf9f6) 70%,transparent)}
.cdpk-hub::after{content:"";position:absolute;width:30%;aspect-ratio:1;border-radius:50%;background:var(--ql-surface-1,#faf9f6);border:1px solid var(--ql-hairline,rgba(17,17,16,.1))}
.cdpk-info{position:absolute;left:0;right:0;bottom:calc(var(--W)*.08);text-align:center;z-index:0;transition:opacity var(--ql-m-move,400ms) ease,transform var(--slow) var(--ease)}
.cdpk-card.cdpk-open .cdpk-info{opacity:0;transform:translateY(24px);pointer-events:none}
.cdpk-eq{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:3.5px;height:44px;padding:0 18px;box-sizing:border-box}
.cdpk-eq:focus-visible{outline:2px solid var(--ql-focus,#2a4bd7);border-radius:var(--ql-r-1,8px)}
.cdpk-eq i{display:block;width:2px;border-radius:1px;background:var(--ql-text-2,#4a4944);height:9px;transition:height calc(var(--ql-m-fast,160ms)*2)}
.cdpk-eq i:nth-child(1){height:10px}.cdpk-eq i:nth-child(2){height:16px}.cdpk-eq i:nth-child(3){height:7px}.cdpk-eq i:nth-child(4){height:13px}
.cdpk-card.cdpk-on .cdpk-eq i{animation:cdpk-bar var(--slow) ease-in-out infinite alternate}
.cdpk-card.cdpk-on .cdpk-eq i:nth-child(2){animation-delay:-.3s}.cdpk-card.cdpk-on .cdpk-eq i:nth-child(3){animation-delay:-.55s}.cdpk-card.cdpk-on .cdpk-eq i:nth-child(4){animation-delay:-.15s}
@keyframes cdpk-bar{0%{height:4px}100%{height:17px}}
.cdpk-stage{position:relative;height:74px}
.cdpk-meta{position:absolute;inset:0;transition:opacity calc(var(--ql-m-fast,160ms)*2) ease,transform var(--ql-m-move,400ms) var(--ease)}
.cdpk-artist{font-size:var(--ql-t-16,1rem);color:var(--ql-text-3,#6d6b64);letter-spacing:-.015em;line-height:1.2}
.cdpk-title{margin-top:8px;font-family:var(--ql-font-display,Inter,-apple-system,"Segoe UI",sans-serif);font-size:var(--ql-t-20,1.25rem);font-weight:600;color:var(--ql-text,#111110);letter-spacing:-.025em;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 calc(var(--W)*.1)}
.cdpk-prog{width:44px;height:3px;border-radius:2px;background:var(--ql-hairline-strong,rgba(17,17,16,.22));margin:12px auto 0;overflow:hidden}
.cdpk-prog b{display:block;height:100%;background:var(--ql-text-2,#4a4944);border-radius:2px;transition:width var(--slow) linear}
.cdpk-swap .cdpk-artist,.cdpk-swap .cdpk-title{animation:cdpk-in var(--ql-m-move,400ms) var(--ease)}
@keyframes cdpk-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.cdpk-lyr{position:absolute;left:calc(var(--W)*.1);right:calc(var(--W)*.1);top:-4px;bottom:-4px;overflow:hidden;opacity:0;pointer-events:none;
  transform:translateY(6px);transition:opacity calc(var(--ql-m-fast,160ms)*2) ease,transform var(--ql-m-move,400ms) var(--ease);
  -webkit-mask-image:linear-gradient(180deg,transparent 0,black 30%,black 70%,transparent 100%);
          mask-image:linear-gradient(180deg,transparent 0,black 30%,black 70%,transparent 100%)}
.cdpk-info.cdpk-ly .cdpk-meta{opacity:0;transform:translateY(-6px);pointer-events:none}
.cdpk-info.cdpk-ly .cdpk-lyr{opacity:1;transform:none}
.cdpk-lines{transition:transform var(--slow) var(--ease)}
.cdpk-lines p{margin:0;height:27px;line-height:27px;font-size:var(--ql-t-16,1rem);letter-spacing:-.015em;color:color-mix(in srgb,var(--ql-text,#111110) 28%,transparent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:color var(--ql-m-move,400ms) ease}
.cdpk-lines p.cdpk-cur{color:var(--ql-text,#111110);font-weight:500}
.cdpk-time{margin-top:4px;font-size:var(--ql-t-16,1rem);font-weight:500;color:var(--ql-text,#111110);font-variant-numeric:tabular-nums;letter-spacing:-.01em;line-height:1.2;display:flex;align-items:center;justify-content:center;gap:2px}
.cdpk-time span{color:var(--ql-text-3,#6d6b64);font-weight:400}
.cdpk-lt{all:unset;cursor:pointer;box-sizing:border-box;min-height:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center;padding:0 12px;font-size:var(--ql-t-14,.875rem);font-weight:400;color:var(--ql-text-3,#6d6b64);letter-spacing:-.01em;transition:color var(--ql-m-fast,160ms)}
.cdpk-lt:hover,.cdpk-info.cdpk-ly .cdpk-lt{color:var(--ql-text,#111110)}
.cdpk-lt:focus-visible{outline:2px solid var(--ql-focus,#2a4bd7);border-radius:var(--ql-r-1,8px)}
.cdpk-edge{position:absolute;inset:0;z-index:3;pointer-events:none;opacity:0;transition:opacity calc(var(--ql-m-move,400ms)*1.75) ease var(--ql-m-fast,160ms);
  -webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);
  -webkit-mask-image:radial-gradient(closest-side,transparent 82%,rgba(0,0,0,.6) 100%,black 120%);
          mask-image:radial-gradient(closest-side,transparent 82%,rgba(0,0,0,.6) 100%,black 120%)}
.cdpk-edge.cdpk-e2{-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);
  -webkit-mask-image:radial-gradient(closest-side,transparent 68%,black 100%);mask-image:radial-gradient(closest-side,transparent 68%,black 100%)}
.cdpk-card.cdpk-open.cdpk-eb .cdpk-edge{opacity:1}
@media (prefers-reduced-motion: reduce){
  .cdpk-spin{animation:none}
  .cdpk-spin .cdpk-g{display:none}
  .cdpk-pos,.cdpk-hub,.cdpk-info,.cdpk-lines,.cdpk-meta,.cdpk-lyr{transition-duration:.01s}
  .cdpk-card.cdpk-on .cdpk-eq i{animation:none}
  .cdpk-swap .cdpk-artist,.cdpk-swap .cdpk-title{animation:none}
}
`

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`
const LINE_H = 27

function useControl<T>(value: T | undefined, initial: T, onChange?: (v: T) => void): [T, (v: T) => void] {
  const [inner, setInner] = useState<T>(initial)
  const controlled = value !== undefined
  const cur = controlled ? (value as T) : inner
  const set = useCallback((v: T) => { if (!controlled) setInner(v); onChange?.(v) }, [controlled, onChange])
  return [cur, set]
}

export default function CdPlayer({
  tracks = SAMPLE_TRACKS,
  index,
  defaultIndex = 0,
  playing,
  defaultPlaying = true,
  open,
  defaultOpen = false,
  lyrics,
  defaultLyrics = false,
  startAt = 75,
  autoNext = true,
  autoplay = false,
  autoplayDelay = 1800,
  autoplayIdle = 6000,
  size = 380,
  spinSeconds = 9,
  speedBlur = true,
  edgeBlur = true,
  lyricEvery = 6,
  lyricStart = 4,
  swipeDistance = 70,
  lyricsLabel = "Lyrics",
  hideLabel = "Hide",
  playLabel = "Play",
  pauseLabel = "Pause",
  backdrop = false,
  className,
  style,
  onTrackChange,
  onPlayChange,
  onOpenChange,
  onLyricsChange,
  onSwipe,
  onTimeUpdate,
}: CdPlayerProps) {
  const list = tracks.length ? tracks : SAMPLE_TRACKS
  const tour = autoplay

  const [cur, setCur] = useControl<number>(index, Math.min(defaultIndex, list.length - 1), undefined)
  const [isPlaying, setPlaying] = useControl<boolean>(playing, defaultPlaying, onPlayChange)
  const [isOpen, setOpen] = useControl<boolean>(open, defaultOpen, onOpenChange)
  const [showLyrics, setLyrics] = useControl<boolean>(lyrics, defaultLyrics, onLyricsChange)
  const [t, setT] = useState(startAt)
  const [dur, setDur] = useState(list[0]?.duration ?? 0)
  const [fast, setFast] = useState(false)
  const [swapKey, setSwapKey] = useState(0)

  const idx = ((cur % list.length) + list.length) % list.length
  const track = list[idx]

  const cardRef = useRef<HTMLDivElement>(null)
  const rollRef = useRef<HTMLDivElement>(null)
  const linesRef = useRef<HTMLDivElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const busy = useRef(false)
  const idxRef = useRef(idx); idxRef.current = idx
  const dragX = useRef(0)
  const down = useRef<{ x: number; dx: number; hub: boolean; moved: boolean } | null>(null)
  const touched = useRef(0)
  const reduced = useRef(false)
  const live = useRef({ isOpen, isPlaying, showLyrics }); live.current = { isOpen, isPlaying, showLyrics }

  useEffect(() => { reduced.current = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches }, [])

  // a new song: reset its time, length and the name's little rise
  const first = useRef(true)
  useEffect(() => {
    setDur(track.duration)
    if (first.current) { first.current = false; return }
    setT(0); setSwapKey((k) => k + 1)
  }, [idx]) // eslint-disable-line react-hooks/exhaustive-deps

  // real audio when the song has a src
  useEffect(() => {
    const a = audioRef.current
    if (!a || !track.src) return
    if (isPlaying) a.play().catch(() => {})
    else a.pause()
  }, [isPlaying, track.src, idx])

  // simulated clock (no src): one tick a second, quiet while the tab is hidden
  const go = useRef<(d: 1 | -1) => void>(() => {})
  useEffect(() => {
    if (track.src || !isPlaying) return
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return
      setT((s) => s + 1)
    }, 1000)
    return () => clearInterval(id)
  }, [isPlaying, track.src])

  useEffect(() => {
    onTimeUpdate?.(t, dur)
    if (dur && t >= dur) { if (autoNext) go.current(1); else { setT(dur); setPlaying(false) } }
  }, [t]) // eslint-disable-line react-hooks/exhaustive-deps

  const changeTo = useCallback((d: 1 | -1) => {
    const n = (idxRef.current + d + list.length) % list.length
    setCur(n); onTrackChange?.(n, list[n])
  }, [list, setCur, onTrackChange])

  // the disc rolls off one side and the next one rolls in
  const change = useCallback(async (d: 1 | -1) => {
    const el = rollRef.current, card = cardRef.current
    if (busy.current || !el || !card) return
    if (reduced.current || typeof el.animate !== "function") { changeTo(d); return }
    busy.current = true; setFast(true)
    const W = card.offsetWidth, from = dragX.current
    const out = el.animate([
      { transform: `translateX(${from}px) rotate(${from * 0.6}deg)` },
      { transform: `translateX(${-d * W * 1.15}px) rotate(${-d * 230}deg)` },
    ], { duration: 380, easing: "cubic-bezier(.5,0,.75,.3)", fill: "forwards" })
    try { await out.finished } catch { /* cancelled */ }
    changeTo(d)
    const inn = el.animate([
      { transform: `translateX(${d * W * 1.15}px) rotate(${d * 230}deg)` },
      { transform: "translateX(0) rotate(0)" },
    ], { duration: 620, easing: "cubic-bezier(.2,.9,.25,1)", fill: "forwards" })
    out.cancel()
    try { await inn.finished } catch { /* cancelled */ }
    inn.cancel(); el.style.transform = ""; dragX.current = 0
    busy.current = false; setFast(false)
  }, [changeTo])
  go.current = change

  // lyrics: timed lines, or plain lines spread every `lyricEvery` seconds through the song
  const lines = useMemo<LyricLine[]>(() => {
    const L = track.lyrics || []
    if (!L.length) return []
    if (typeof L[0] !== "string") return L as LyricLine[]
    const plain = L as string[], out: LyricLine[] = []
    const n = Math.max(plain.length, Math.ceil((track.duration - lyricStart) / lyricEvery))
    for (let i = 0; i < n; i++) out.push({ time: lyricStart + i * lyricEvery, text: plain[i % plain.length] })
    return out
  }, [track, lyricEvery, lyricStart])
  let lineAt = -1
  for (let i = 0; i < lines.length; i++) { if (lines[i].time <= t) lineAt = i; else break }

  const [boxH, setBoxH] = useState(82)
  useEffect(() => { const b = linesRef.current?.parentElement; if (b && b.offsetHeight) setBoxH(b.offsetHeight) }, [showLyrics])
  const linesY = boxH / 2 - LINE_H / 2 - Math.max(lineAt, 0) * LINE_H

  const markTouch = () => { touched.current = Date.now() }

  // pointer on the disc: tap opens / closes / pauses, a sideways drag changes the song
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    markTouch()
    if (busy.current) return
    down.current = { x: e.clientX, dx: 0, hub: !!(e.target as HTMLElement).closest(".cdpk-hub"), moved: false }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = down.current; if (!d) return
    d.dx = e.clientX - d.x
    if (Math.abs(d.dx) > 6) d.moved = true
    if (d.moved && rollRef.current) {
      setFast(true)
      const x = d.dx * 0.9
      rollRef.current.style.transform = `translateX(${x}px) rotate(${x * 0.6}deg)`; dragX.current = x
    }
  }
  const onUp = () => {
    const d = down.current; if (!d) return
    down.current = null
    if (!d.moved) {
      if (!live.current.isOpen) setOpen(true)
      else if (d.hub) setOpen(false)
      else setPlaying(!live.current.isPlaying)
      return
    }
    if (Math.abs(d.dx) > swipeDistance) { const dir: 1 | -1 = d.dx < 0 ? 1 : -1; onSwipe?.(dir); change(dir); return }
    setFast(false)
    const el = rollRef.current, x = dragX.current
    if (el) {
      if (typeof el.animate === "function" && !reduced.current) el.animate([{ transform: `translateX(${x}px) rotate(${x * 0.6}deg)` }, { transform: "translateX(0) rotate(0)" }], { duration: 420, easing: "cubic-bezier(.2,.9,.25,1)" })
      el.style.transform = ""
    }
    dragX.current = 0
  }

  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    markTouch()
    if (e.key === "Escape") setOpen(false)
    else if (e.key === "ArrowRight") { onSwipe?.(1); change(1) }
    else if (e.key === "ArrowLeft") { onSwipe?.(-1); change(-1) }
    else if (e.target === e.currentTarget && e.key === " ") { e.preventDefault(); setPlaying(!isPlaying) }
    else if (e.target === e.currentTarget && e.key === "Enter") { e.preventDefault(); setOpen(!isOpen) }
  }

  const tRef = useRef(t); tRef.current = t
  const linesRefData = useRef(lines); linesRefData.current = lines

  // demo tour: shows every move while nobody touches the card; any touch stops it, it returns after autoplayIdle
  useEffect(() => {
    if (!tour) return
    if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let stop = false
    const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
    const idle = () => touched.current === 0 || (autoplayIdle > 0 && Date.now() - touched.current >= autoplayIdle)
    const step = async (ms: number) => {
      const end = Date.now() + ms
      while (Date.now() < end) { await sleep(120); if (stop) return false; if (!idle()) return false }
      return !stop && idle()
    }
    ;(async () => {
      let firstRun = true
      while (!stop) {
        if (!idle()) { await sleep(400); continue }
        if (live.current.isOpen) setOpen(false)
        if (live.current.showLyrics) setLyrics(false)
        if (!live.current.isPlaying) setPlaying(true)
        if (!(await step(firstRun ? autoplayDelay : 1800))) continue
        firstRun = false
        setOpen(true)
        if (!(await step(2600))) continue
        await go.current(1)
        if (!(await step(2200))) continue
        setOpen(false)
        if (!(await step(1500))) continue
        const nxt = linesRefData.current.find((l) => l.time > tRef.current + 1)
        if (nxt) setT(Math.max(0, nxt.time - 1))
        setLyrics(true)
        if (!(await step(4600))) continue
        setLyrics(false)
        if (!(await step(1300))) continue
        await go.current(1)
        if (!(await step(2400))) continue
      }
    })()
    return () => { stop = true }
  }, [tour, autoplayIdle, autoplayDelay]) // eslint-disable-line react-hooks/exhaustive-deps

  const vars = { "--W": `${size}px`, "--spin": `${spinSeconds}s` } as React.CSSProperties
  const cardCls = ["cdpk-card", isPlaying && "cdpk-on", isOpen && "cdpk-open", fast && "cdpk-fast", speedBlur && "cdpk-sb", edgeBlur && "cdpk-eb"].filter(Boolean).join(" ")
  const art = discArt(track.art)

  return (
    <div className={["cdpk", backdrop && "cdpk-bd", className].filter(Boolean).join(" ")} style={{ ...vars, ...style }}
      onPointerDownCapture={markTouch} onWheel={markTouch}>
      <style>{CSS}</style>
      <div ref={cardRef} className={cardCls} tabIndex={0} onKeyDown={onKey} role="group" aria-label={`${track.title} by ${track.artist}. Arrow keys change song, Enter opens the disc, Space plays or pauses.`}>
        <div className={"cdpk-info" + (showLyrics ? " cdpk-ly" : "")}>
          <button type="button" className="cdpk-eq" aria-label={isPlaying ? pauseLabel : playLabel} onClick={() => setPlaying(!isPlaying)}><i /><i /><i /><i /></button>
          <div className="cdpk-stage">
            <div className={"cdpk-meta" + (swapKey > 0 ? " cdpk-swap" : "")} key={`m${swapKey}`}>
              <div className="cdpk-artist">{track.artist}</div>
              <div className="cdpk-title">{track.title}</div>
              <div className="cdpk-prog"><b style={{ width: `${dur ? Math.min(100, (t / dur) * 100) : 0}%` }} /></div>
            </div>
            <div className="cdpk-lyr" aria-live="polite">
              <div className="cdpk-lines" ref={linesRef} style={{ transform: `translateY(${linesY}px)` }}>
                {lines.map((l, i) => <p key={i} className={i === lineAt ? "cdpk-cur" : undefined}>{l.text}</p>)}
              </div>
            </div>
          </div>
          <div className="cdpk-time">{fmt(Math.min(t, dur || t))} <span>/ {fmt(dur)}</span>
            {lines.length > 0 && (
              <button type="button" className="cdpk-lt" aria-pressed={showLyrics} onClick={() => setLyrics(!showLyrics)}>{showLyrics ? hideLabel : lyricsLabel}</button>
            )}
          </div>
        </div>

        <div className="cdpk-pos" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="cdpk-roll" ref={rollRef}>
            <div className="cdpk-spin">
              <div className="cdpk-im" style={art} />
              {[1, 2, 3, 4, 5, 6].map((g) => <div key={g} className={`cdpk-im cdpk-g cdpk-g${g}`} style={art} />)}
            </div>
            <div className="cdpk-hub" />
          </div>
        </div>

        <div className="cdpk-edge cdpk-e2" />
        <div className="cdpk-edge" />
        {track.src && (
          <audio ref={audioRef} src={track.src} preload="metadata"
            onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (isFinite(d)) setDur(Math.round(d)) }}
            onTimeUpdate={(e) => setT(Math.floor(e.currentTarget.currentTime))}
            onEnded={() => { if (autoNext) change(1); else setPlaying(false) }} />
        )}
      </div>
    </div>
  )
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <CdPlayer size={520} autoplay autoplayDelay={6000} />
    </div>
  )
}
