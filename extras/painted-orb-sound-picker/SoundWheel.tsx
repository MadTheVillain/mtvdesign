"use client"
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * SoundWheel: a sound picker card (React 18/19 + TypeScript, no dependencies).
 *
 * One soft card. On the left, a painted orb (a small WebGL2 shader): streaky tone that flows slowly inside a lit
 * sphere, in the selected sound's four colours; when you move to another sound the colours melt into the next set,
 * and when a sound plays the orb swells a little and brightens. On the right, the sound names sit on an arc like a
 * turning wheel: the selected one is large with a small round play button after it, the others get smaller, tilt
 * along the curve, fade and blur toward the card's edge.
 *
 * Move with the mouse wheel, a drag, the arrow keys or a click on a name; each new sound plays. The orb, the play
 * button, Enter or Space play the selected one again. Each item can bring its own `play`; without one a small
 * built-in note plays, a different pitch per item. Orb colours come from the theme tokens (grey ramps, with green
 * and red for "up" and "down" sounds) and follow light and dark.
 * Reduced motion (system setting): the orb holds still, the wheel jumps instead of easing.
 */
import React, { useCallback, useEffect, useRef, useState } from "react"

export type WheelTone = "ink" | "stone" | "up" | "down"
export type WheelItem = {
  name: string
  /** Small text after the name (a category). */
  meta?: string
  /** Orb tone, drawn from the theme tokens. */
  tone?: WheelTone
  /** Or four plain CSS colours (deep, base, light, accent) that replace the tone. */
  colors?: [string, string, string, string]
  /** Plays the sound. Default: a built-in soft note. */
  play?: () => void
}
export type WheelLabels = { list: string; play: string; hint: string }

export type SoundWheelProps = {
  items?: WheelItem[]
  /** Controlled selected index; leave out and the wheel keeps its own. */
  index?: number
  defaultIndex?: number
  /** Card look (true): filled, hairline, blurred edges. false = transparent, for a section of your page. */
  card?: boolean
  width?: number
  height?: number
  /** Orb diameter, px (330); never more than 56% of the card width. */
  orbSize?: number
  /** Name size of the selected item, CSS length (default: the 28px type token). */
  nameSize?: string
  labels?: Partial<WheelLabels>
  /** Play a sound on change and on the play button (true). */
  sound?: boolean
  /** Volume of the built-in note, 0..1 (0.6). */
  volume?: number
  edgeBlur?: boolean
  className?: string
  style?: React.CSSProperties
  onChange?: (index: number, item: WheelItem) => void
  onPlay?: (index: number, item: WheelItem) => void
}

export const DEFAULT_ITEMS: WheelItem[] = [
  { name: "Soft pop", meta: "Tap", tone: "ink" },
  { name: "Swish", meta: "Move", tone: "stone" },
  { name: "Tiny tick", meta: "Tick", tone: "stone" },
  { name: "Dial tick", meta: "Tick", tone: "ink" },
  { name: "Copied", meta: "Success", tone: "up" },
  { name: "Sparkle", meta: "Success", tone: "ink" },
  { name: "Droplet", meta: "Drop", tone: "stone" },
  { name: "Water touch", meta: "Drop", tone: "ink" },
  { name: "Rejected", meta: "Error", tone: "down" },
  { name: "Glass note", meta: "Note", tone: "stone" },
  { name: "Marimba", meta: "Note", tone: "ink" },
  { name: "Soft landing", meta: "Welcome", tone: "stone" },
]
const LABELS: WheelLabels = { list: "Sounds", play: "Play sound", hint: "Click anywhere for sound" }
const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches

type RGB = [number, number, number]
let PX: CanvasRenderingContext2D | null = null
/** Any CSS color to [r,g,b,a] (0..1). */
function parse(c: string): [number, number, number, number] {
  if (!PX) { const cv = document.createElement("canvas"); cv.width = cv.height = 1; PX = cv.getContext("2d", { willReadFrequently: true }) }
  if (!PX) return [0, 0, 0, 1]
  PX.clearRect(0, 0, 1, 1); PX.fillStyle = "#000"; PX.fillStyle = c; PX.fillRect(0, 0, 1, 1)
  const d = PX.getImageData(0, 0, 1, 1).data
  return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255]
}
const mixRGB = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
/** The four orb colours (deep, base, light, accent) for an item, resolved against the theme tokens at `el`. */
function orbColors(item: WheelItem, i: number, el: Element): number[] {
  if (item.colors) return item.colors.flatMap((c) => parse(c).slice(0, 3))
  const cs = getComputedStyle(el)
  const bg = parse(cs.getPropertyValue("--ql-bg").trim() || "#f3f2ee").slice(0, 3) as RGB
  const tok = (n: string, f: string): RGB => { const [r, g, b, a] = parse(cs.getPropertyValue(n).trim() || f); return mixRGB(bg, [r, g, b], a) }
  const lightTheme = bg[0] * 0.3 + bg[1] * 0.6 + bg[2] * 0.1 > 0.5
  const text = tok("--ql-text", "#111110")
  const D: RGB = lightTheme ? text : bg
  const Lt: RGB = lightTheme ? tok("--ql-surface-1", "#faf9f6") : text
  const s = (i % 4) * 0.035
  const tone = item.tone || "ink"
  let out: RGB[]
  if (tone === "up" || tone === "down") {
    const X = tok(tone === "up" ? "--ql-up" : "--ql-down", tone === "up" ? "#0b6e4d" : "#b3261e")
    out = [mixRGB(X, D, 0.55), X, mixRGB(X, Lt, 0.78), mixRGB(X, Lt, 0.42)]
  } else if (tone === "stone") {
    out = [mixRGB(D, Lt, 0.38 + s), mixRGB(D, Lt, 0.58 + s), mixRGB(D, Lt, 0.94), mixRGB(D, Lt, 0.8)]
  } else {
    out = [mixRGB(D, Lt, 0.12 + s), mixRGB(D, Lt, 0.42 + s), mixRGB(D, Lt, 0.92), mixRGB(D, Lt, 0.68)]
  }
  return out.flat()
}

// a soft built-in note, a different pitch per item (pentatonic)
let ACX: AudioContext | null = null
function note(i: number, volume: number) {
  if (typeof window === "undefined") return
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  ACX = ACX || new AC()
  const c = ACX, t = c.currentTime + 0.01
  if (c.state === "suspended") c.resume().catch(() => {})
  const steps = [0, 2, 4, 7, 9]
  const f = 392 * Math.pow(2, (steps[i % 5] + 12 * Math.floor((i % 10) / 5)) / 12)
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume * 0.35, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600
  for (const [mul, amp, type] of [[1, 1, "sine"], [2.01, 0.25, "sine"], [3.98, 0.08, "triangle"]] as const) {
    const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f * mul; a.gain.value = amp
    o.connect(a).connect(lp); o.start(t); o.stop(t + 1)
  }
  lp.connect(g).connect(c.destination)
}

const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`
const FS = `#version 300 es
precision highp float;
uniform vec2 res;uniform float t;uniform float mixk;uniform float pop;uniform vec3 P0[4];uniform vec3 P1[4];out vec4 O;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,s=.5;for(int i=0;i<4;i++){v+=s*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(1.7,9.2);s*=.5;}return v;}
void main(){
  vec2 fc=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
  float R=res.x*.5*(.94+pop*.06);vec2 q=(fc-res*.5)/R;float d=length(q);
  if(d>1.02){O=vec4(0.);return;}
  float an=.42;float ca=cos(an),sa=sin(an);vec2 r=vec2(ca*q.x-sa*q.y,sa*q.x+ca*q.y);
  vec2 w=vec2(fbm(r*1.1+vec2(t*.05,0.)),fbm(r*1.1+vec2(5.2,t*.04)))-.5;vec2 u=r+w*.18;
  float big=fbm(u*vec2(.8,1.3)+vec2(-t*.05,.3));
  float streak=fbm(vec2(u.x*.5-t*.2,u.y*3.4));
  float fine=fbm(vec2(u.x*.9-t*.3,u.y*6.)+3.1);
  vec3 D=mix(P0[0],P1[0],mixk),B=mix(P0[1],P1[1],mixk),L=mix(P0[2],P1[2],mixk),A=mix(P0[3],P1[3],mixk);
  vec3 col=mix(A,B,smoothstep(.32,.62,big-r.y*.22));
  col=mix(col,D,smoothstep(.45,.78,streak)*.55);
  col=mix(col,L,smoothstep(.55,.8,fine)*.45);
  col=mix(col,A,smoothstep(.55,.85,fbm(vec2(u.x*.4-t*.12,u.y*2.6)+7.))*.3);
  float dd=min(d,1.);float z=sqrt(max(0.,1.-dd*dd));
  float dif=clamp(dot(vec3(q,z),normalize(vec3(-.45,-.55,.7))),0.,1.);
  col*=.55+.6*dif;col*=mix(.7,1.,pow(z,.5));
  col+=pop*.18*(1.-d);
  float al=1.-smoothstep(1.-2./R,1.,d);
  O=vec4(col*al,al);
}`

const CSS = `
.soundw-root, .soundw-root *, .soundw-root *::before, .soundw-root *::after { box-sizing: border-box; }
.soundw-root { --soundw-card: var(--ql-surface-1, #faf9f6); font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; width: 100%; min-height: 100%; display: flex; align-items: center; justify-content: center; padding: 24px 16px; color: var(--ql-text, #111110); background: var(--ql-bg, #f3f2ee); }
.soundw-card { position: relative; width: min(var(--soundw-w), 100%); height: var(--soundw-h); display: flex; align-items: center; user-select: none; -webkit-user-select: none; overflow: hidden; }
.soundw-card.filled { background: var(--soundw-card); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)), 0 30px 70px -30px rgba(17,17,16,.35); border-radius: calc(var(--ql-r-4, 24px) * 1.75); }
.soundw-stage { position: relative; flex: 0 0 52%; height: 100%; cursor: pointer; }
.soundw-stage:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: -6px; border-radius: var(--ql-r-4, 24px); }
.soundw-orb { position: absolute; left: 50%; top: 50%; display: block; width: min(var(--soundw-orb), 100%); aspect-ratio: 1; height: auto; transform: translate(-50%, -50%); transition: transform calc(var(--ql-m-move, 400ms) * 1.25) cubic-bezier(.2,.9,.25,1); filter: drop-shadow(0 24px 30px rgba(17,17,16,.22)); }
.soundw-orb.ping { transform: translate(-50%, -50%) scale(1.05); transition-duration: var(--ql-m-press, 150ms); }
.soundw-meta { position: absolute; left: 50%; transform: translateX(-50%); bottom: 26px; margin: 0; font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); white-space: nowrap; }
.soundw-hint { position: absolute; left: 26%; transform: translateX(-50%); bottom: 10px; font-size: var(--ql-t-11, .6875rem); color: var(--ql-text-3, #6d6b64); white-space: nowrap; transition: opacity var(--ql-m-move, 400ms); z-index: 6; }
.soundw-wheel { position: relative; flex: 1; height: 100%; overflow: hidden; cursor: grab; outline: none; touch-action: none; margin: 0; padding: 0; list-style: none; -webkit-mask-image: linear-gradient(transparent, #000 22%, #000 78%, transparent); mask-image: linear-gradient(transparent, #000 22%, #000 78%, transparent); }
.soundw-wheel:active { cursor: grabbing; }
.soundw-wheel:focus-visible .soundw-it.sel .soundw-t { text-decoration: underline 2px var(--ql-focus, #2a4bd7); text-underline-offset: 8px; }
.soundw-it { position: absolute; left: 40px; top: 50%; display: flex; align-items: center; gap: 14px; white-space: nowrap; transform-origin: 0 50%; will-change: transform, opacity; margin: 0; padding: 0; list-style: none; min-height: 44px; }
.soundw-n { font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); font-variant-numeric: tabular-nums; width: 18px; }
.soundw-t { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-size: var(--soundw-name); font-weight: 500; letter-spacing: -.04em; color: var(--ql-text-3, #6d6b64); transition: color var(--ql-m-move, 400ms); }
.soundw-it.sel .soundw-t { color: var(--ql-text, #111110); }
.soundw-y { font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); }
.soundw-play { appearance: none; -webkit-appearance: none; border: 0; margin: 0 2px 0 6px; padding: 0; flex: none; width: 44px; height: 44px; border-radius: 50%; background: var(--ql-accent, #111110); cursor: pointer; display: grid; place-items: center; box-shadow: 0 6px 14px -4px rgba(17,17,16,.4); transition: opacity var(--ql-m-move, 400ms), transform var(--ql-m-fast, 160ms); }
.soundw-play:hover { transform: scale(1.06); }
.soundw-play:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 3px; }
.soundw-play svg { display: block; color: var(--ql-on-accent, #faf9f6); }
.soundw-edge { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 5; }
.soundw-e1 { backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); -webkit-mask-image: radial-gradient(closest-side, transparent 86%, #000 100%); mask-image: radial-gradient(closest-side, transparent 86%, #000 100%); }
.soundw-e2 { backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); -webkit-mask-image: radial-gradient(closest-side, transparent 93%, #000 104%); mask-image: radial-gradient(closest-side, transparent 93%, #000 104%); }
.soundw-e3 { box-shadow: inset 0 0 40px 18px var(--soundw-card); }
@media (prefers-reduced-motion: reduce) { .soundw-orb, .soundw-hint, .soundw-t, .soundw-play { transition: none; } }
`

export default function SoundWheel({
  items = DEFAULT_ITEMS,
  index: indexProp,
  defaultIndex = 0,
  card = true,
  width = 1120,
  height = 680,
  orbSize = 330,
  nameSize,
  labels,
  sound = true,
  volume = 0.6,
  edgeBlur = true,
  className,
  style,
  onChange,
  onPlay,
}: SoundWheelProps) {
  const L = { ...LABELS, ...labels }
  const count = Math.max(1, items.length)
  const [own, setOwn] = useState(Math.min(defaultIndex, count - 1))
  const sel = Math.min(Math.max(0, indexProp ?? own), count - 1)
  const [unlocked, setUnlocked] = useState(false)
  const [themeKey, setThemeKey] = useState(0)

  const live = useRef({ items, sel, sound, volume, unlocked, onPlay })
  live.current = { items, sel, sound, volume, unlocked, onPlay }
  const rootRef = useRef<HTMLDivElement>(null)
  const orbRef = useRef<HTMLCanvasElement>(null)
  const orbApi = useRef<{ to: (c: number[]) => void; ping: () => void } | null>(null)
  const rows = useRef<(HTMLLIElement | null)[]>([])
  const pos = useRef(sel)

  // the page theme changed: re-resolve the orb colours
  useEffect(() => {
    const root = rootRef.current; if (!root) return
    const mo = new MutationObserver(() => setThemeKey((k) => k + 1))
    const watch = [document.documentElement, root.closest("[data-theme]")].filter((x, i, a): x is Element => !!x && a.indexOf(x) === i)
    watch.forEach((el) => mo.observe(el, { attributes: true, attributeFilter: ["data-theme", "class"] }))
    return () => mo.disconnect()
  }, [])

  // the painted orb
  useEffect(() => {
    const cv = orbRef.current; if (!cv) return
    const gl = cv.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: true })
    if (!gl) return
    const sh = (ty: number, src: string) => { const o = gl.createShader(ty)!; gl.shaderSource(o, src); gl.compileShader(o); return o }
    const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return
    gl.useProgram(pr)
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const al = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0)
    const U = (k: string) => gl.getUniformLocation(pr, k)
    const uRes = U("res"), uT = U("t"), uK = U("mixk"), uPop = U("pop"), uP0 = U("P0"), uP1 = U("P1")
    const reduced = reducedMotion()
    let from: number[] = [], to: number[] = [], k = 1, pop = 0, t = 0, last = performance.now(), raf = 0, seen = true
    const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((e) => { seen = e[0]?.isIntersecting ?? true }) : null
    io?.observe(cv)
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      if (!seen || document.hidden || !to.length) return
      if (!reduced) t += dt
      k = Math.min(1, k + dt * 1.6); pop *= Math.pow(0.02, dt)
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.max(1, Math.round(cv.clientWidth * dpr)), H = Math.max(1, Math.round(cv.clientHeight * dpr))
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H) }
      gl.uniform2f(uRes, W, H); gl.uniform1f(uT, t); gl.uniform1f(uK, k * k * (3 - 2 * k)); gl.uniform1f(uPop, pop)
      gl.uniform3fv(uP0, new Float32Array(from)); gl.uniform3fv(uP1, new Float32Array(to)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    raf = requestAnimationFrame(loop)
    orbApi.current = {
      to(c) { from = to.length ? to : c; to = c; k = from === to ? 1 : 0 },
      ping() { pop = 1 },
    }
    const cur = live.current
    orbApi.current.to(orbColors(cur.items[cur.sel] || DEFAULT_ITEMS[0], cur.sel, cv))
    return () => { cancelAnimationFrame(raf); io?.disconnect(); orbApi.current = null }
  }, [])

  // the arc: every row is placed on a big circle each frame, easing toward the selected one
  useEffect(() => {
    const reduced = reducedMotion()
    let raf = 0
    const R = 640
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const target = live.current.sel
      pos.current = reduced ? target : pos.current + (target - pos.current) * 0.16
      rows.current.forEach((el, i) => {
        if (!el) return
        const d = i - pos.current, a = Math.abs(d), th = Math.max(-1.3, Math.min(1.3, d * 0.2))
        const x = R * (1 - Math.cos(th)), y = R * Math.sin(th)
        el.style.transform = `translate(${x.toFixed(1)}px, calc(${y.toFixed(1)}px - 50%)) rotate(${(-th * 57.3 * 0.55).toFixed(2)}deg) scale(${(1 - Math.min(a, 3) * 0.08).toFixed(3)})`
        el.style.opacity = Math.max(0, 1 - a * 0.26).toFixed(3)
        el.style.filter = a > 1.7 ? `blur(${((a - 1.7) * 0.9).toFixed(2)}px)` : "none"
      })
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const [ping, setPing] = useState(false)
  const pingT = useRef(0)
  useEffect(() => () => clearTimeout(pingT.current), [])
  const ring = useCallback((i: number) => {
    const L2 = live.current, it = L2.items[i]; if (!it) return
    setPing(true); clearTimeout(pingT.current); pingT.current = window.setTimeout(() => setPing(false), 160)
    orbApi.current?.ping()
    L2.onPlay?.(i, it)
    if (L2.sound && L2.unlocked) { if (it.play) it.play(); else note(i, L2.volume) }
  }, [])
  const select = useCallback((i: number, play: boolean) => {
    const k = Math.max(0, Math.min(live.current.items.length - 1, i))
    if (k !== live.current.sel) {
      if (indexProp === undefined) setOwn(k)
      onChange?.(k, live.current.items[k])
      live.current.sel = k
    }
    if (play) ring(k)
  }, [indexProp, onChange, ring])

  useEffect(() => {
    const cv = orbRef.current; if (!cv) return
    orbApi.current?.to(orbColors(items[sel] || DEFAULT_ITEMS[0], sel, cv))
  }, [sel, items, themeKey])

  // input
  const touched = useRef(0)
  const touch = () => { touched.current = Date.now(); if (!live.current.unlocked) { live.current.unlocked = true; setUnlocked(true) } }
  const acc = useRef(0)
  const drag = useRef<{ y: number; start: number; moved: boolean } | null>(null)
  const moved = useRef(false)
  const wheelEl = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const el = wheelEl.current; if (!el) return
    const onWheel = (e: WheelEvent) => { e.preventDefault(); touch(); acc.current += e.deltaY; if (Math.abs(acc.current) > 60) { select(live.current.sel + Math.sign(acc.current), true); acc.current = 0 } }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  }, [select]) // eslint-disable-line react-hooks/exhaustive-deps

  const vars = {
    "--soundw-w": `${width}px`, "--soundw-h": `${height}px`, "--soundw-orb": `${orbSize}px`,
    "--soundw-name": nameSize || "var(--ql-t-28, 1.75rem)",
  } as React.CSSProperties
  const cur = items[sel]

  return (
    <div ref={rootRef} className={["soundw-root", className].filter(Boolean).join(" ")} style={{ ...vars, ...style }}
      onPointerDownCapture={touch} onKeyDownCapture={touch}>
      <style>{CSS}</style>
      <div className={["soundw-card", card && "filled"].filter(Boolean).join(" ")}>
        <div className="soundw-stage" onClick={() => ring(sel)} role="button" tabIndex={-1} aria-label={`${L.play}: ${cur?.name ?? ""}`}>
          <canvas ref={orbRef} className={["soundw-orb", ping && "ping"].filter(Boolean).join(" ")} aria-hidden="true" />
          {!!cur?.meta && <p className="soundw-meta">{cur.meta}</p>}
        </div>
        <ul ref={wheelEl} className="soundw-wheel" role="listbox" aria-label={L.list} tabIndex={0} aria-activedescendant={`soundw-opt-${sel}`}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); select(sel + 1, true) }
            else if (e.key === "ArrowUp") { e.preventDefault(); select(sel - 1, true) }
            else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ring(sel) }
          }}
          onPointerDown={(e) => { drag.current = { y: e.clientY, start: sel, moved: false }; moved.current = false; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId) }}
          onPointerMove={(e) => {
            const d = drag.current; if (!d) return
            const k = Math.round((d.y - e.clientY) / 64); if (k) { d.moved = true; moved.current = true }
            if (d.start + k !== live.current.sel) select(d.start + k, true)
          }}
          onPointerUp={() => { drag.current = null; setTimeout(() => { moved.current = false }, 0) }}
          onPointerCancel={() => { drag.current = null }}>
          {items.map((it, i) => (
            <li key={it.name + i} id={`soundw-opt-${i}`} ref={(el) => { rows.current[i] = el }} role="option" aria-selected={i === sel}
              className={["soundw-it", i === sel && "sel"].filter(Boolean).join(" ")}
              onClick={() => { if (!moved.current) select(i, true) }}>
              <span className="soundw-n">{String(i + 1).padStart(2, "0")}</span>
              <span className="soundw-t">{it.name}</span>
              {i === sel && (
                <button type="button" className="soundw-play" aria-label={`${L.play}: ${it.name}`} tabIndex={-1}
                  onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); ring(i) }}>
                  <svg width="12" height="13" viewBox="0 0 10 11" aria-hidden="true"><path d="M1.5 1.2v8.6L9 5.5z" fill="currentColor" /></svg>
                </button>
              )}
              {!!it.meta && <span className="soundw-y">{it.meta}</span>}
            </li>
          ))}
        </ul>
        {card && edgeBlur && <><div className="soundw-edge soundw-e1" /><div className="soundw-edge soundw-e2" /><div className="soundw-edge soundw-e3" /></>}
        {sound && !unlocked && <div className="soundw-hint">{L.hint}</div>}
      </div>
    </div>
  )
}

export function Demo() {
  return <div style={{ minHeight: "100vh", display: "flex" }}><SoundWheel defaultIndex={4} /></div>
}
