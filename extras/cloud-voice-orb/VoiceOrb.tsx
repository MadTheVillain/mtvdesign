"use client"
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * VoiceOrb: a "talk to the assistant" voice card (React 18/19 + TypeScript, no dependencies, WebGL2).
 * A soft orb with clouds flowing inside it. Tap "Talk" and the button splits into Mute, Pause and End.
 * During a call it takes turns: Listening (follows the real microphone), Thinking, Speaking (simulated voice).
 * The orb colours come from the theme tokens, so it follows light and dark.
 * No WebGL2: falls back to a CSS gradient circle. Reduced motion: clouds freeze and there is no autoplay.
 */
import React, { useEffect, useRef } from "react"

export type VoiceState = "idle" | "listening" | "thinking" | "speaking" | "muted" | "paused"
/** Four CSS colours: [deep, mid, cloud, rim]. Any CSS colour, including var() and color-mix(). */
export type OrbColors = [string, string, string, string]

export type VoiceOrbProps = {
  title?: string
  subtitle?: string
  labels?: Partial<Record<VoiceState, string>>
  talkLabel?: string
  listenColors?: OrbColors
  speakColors?: OrbColors
  /** Orb radius as a share of the card width (0.2 = 160px across on a 400px card). */
  orbSize?: number
  /** Cloud speed (1 = default). */
  flowSpeed?: number
  /** Seconds per turn when it runs its own turns. */
  turns?: { listening?: number; thinking?: number; speaking?: number }
  /** Controlled state. Leave out to run its own turns. */
  state?: VoiceState
  /** Controlled loudness 0..1. Leave out for the microphone (listening) or a simulated voice (speaking). */
  level?: number
  /** Ask for the microphone on Talk. */
  useMic?: boolean
  /** Demo: start a pretend call by itself and loop; the first touch stops it. */
  autoplay?: boolean
  showTimer?: boolean
  width?: number
  /** Paints the page colour around the card (default false). */
  backdrop?: boolean
  className?: string
  style?: React.CSSProperties
  onStart?: () => void
  onEnd?: (durationMs: number) => void
  onMute?: (muted: boolean) => void
  onPause?: (paused: boolean) => void
  onStateChange?: (state: VoiceState) => void
  onMicError?: (error: unknown) => void
}

const LABELS: Record<VoiceState, string> = { idle: "Tap to talk", listening: "Listening", thinking: "Thinking", speaking: "Speaking", muted: "Muted", paused: "Paused" }
const mix = (token: string, fb: string, pct: number, base: string, baseFb: string) =>
  `color-mix(in srgb, var(${token}, ${fb}) ${pct}%, var(${base}, ${baseFb}))`
const LISTEN: OrbColors = [
  mix("--ql-text", "#111110", 60, "--ql-surface-1", "#faf9f6"),
  mix("--ql-text", "#111110", 36, "--ql-surface-1", "#faf9f6"),
  "var(--ql-surface-1, #faf9f6)",
  mix("--ql-text", "#111110", 16, "--ql-surface-1", "#faf9f6"),
]
const SPEAK: OrbColors = [
  mix("--ql-text", "#111110", 52, "--ql-surface-1", "#faf9f6"),
  mix("--ql-text", "#111110", 30, "--ql-surface-1", "#faf9f6"),
  "var(--ql-surface-1, #faf9f6)",
  mix("--ql-text", "#111110", 12, "--ql-surface-1", "#faf9f6"),
]
const NEXT = { listening: "thinking", thinking: "speaking", speaking: "listening" } as const
type Turn = keyof typeof NEXT

// resolve any CSS colour (var, color-mix) to [r,g,b] in 0..1 by asking the browser
const resolve = (probe: HTMLElement, css: string): number[] => {
  probe.style.color = ""; probe.style.color = css
  const v = getComputedStyle(probe).color
  const n = (v.match(/-?\d*\.?\d+/g) || []).map(Number)
  if (v.startsWith("color(")) return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0]
  return [(n[0] ?? 0) / 255, (n[1] ?? 0) / 255, (n[2] ?? 0) / 255]
}
// a made-up voice, slow on purpose so the orb moves like breath, not like a meter
const voice = (t: number) => Math.max(0, 0.55 + 0.3 * Math.sin(t * 2.3) + 0.18 * Math.sin(t * 3.7 + 1.3) - 0.12 * Math.sin(t * 0.9)) * (0.75 + 0.25 * Math.sin(t * 1.3))

const FS = `#version 300 es
precision highp float;
uniform vec2 res;uniform float t;uniform float lvl;uniform float swirl;uniform float shrink;uniform float rad;uniform vec3 P[4];out vec4 O;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
float fbm3(vec3 p){float v=0.,s=.5;for(int i=0;i<3;i++){v+=s*n3(p);p=p*2.03+vec3(1.7,9.2,3.1);s*=.5;}return v;}
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
// cloud density on a shell: rolls round the ball like weather on a tiny planet
float cloud(vec3 p,float T,float k){
  vec3 w=vec3(fbm3(p*1.4+vec3(T*.12,0,0)),fbm3(p*1.4+vec3(0,T*.1,5.2)),0.)-.5;
  float c=fbm3(p*2.1+w*1.6+vec3(0,0,T*.05));
  return smoothstep(.38-k,.74-k,c);
}
vec4 orb(vec2 p,float R){
  vec2 q=p/R;float d=length(q);
  float a=atan(q.y,q.x);vec2 ring=vec2(cos(a),sin(a));
  float wob=(fbm3(vec3(ring*1.3,t*.25))-.5)*.08*lvl+sin(a*3.+t*1.3)*.01*lvl;
  d/=1.+wob;
  if(d>1.06) return vec4(0.);
  float dd=min(d,.999);float z=sqrt(1.-dd*dd);
  vec2 qq=q/max(d/dd,1.);
  float T=t*swirl;
  vec3 nrm=vec3(qq,z);
  mat3 M=rotY(T*.08)*rotX(.4+sin(T*.09)*.2);
  // body: one rich blue, a touch lighter toward the bottom right
  vec3 col=mix(P[0],P[1],smoothstep(-.9,.9,dot(qq,normalize(vec2(.6,-.8))))*.45);
  // slow liquid flow inside: soft lighter bands that never stop moving
  vec3 pp=M*(nrm*.9);
  vec3 w=vec3(fbm3(pp*1.1+vec3(T*.09,0,0)),fbm3(pp*1.1+vec3(0,T*.08,4.1)),fbm3(pp*1.1+vec3(7.3,0,T*.07)))-.5;
  float f1=fbm3(pp*1.3+w*(2.2+lvl*.8));
  float f2=fbm3(pp*.9-w*1.6+vec3(2.,T*.05,1.));
  float band=smoothstep(.45,.62,f1)*(1.-smoothstep(.62,.8,f1));
  col=mix(col,P[1],smoothstep(.3,.8,f2)*.4);
  col=mix(col,mix(P[1],P[2],.45),band*(.14+lvl*.1));
  // white clouds flowing inside: soft, puffy, two depths
  vec3 pc=M*(nrm*.95);
  float c1=fbm3(pc*1.25+w*1.8+vec3(0,0,T*.07));
  float c2=fbm3(pc*1.9-w*1.4+vec3(3.,-T*.05,0));
  float cl=smoothstep(.34,.74,c1)*.8+smoothstep(.44,.8,c2)*.25;
  float sh=smoothstep(.42,.72,fbm3((pc+vec3(.06,.08,0))*1.25+w*1.8+vec3(0,0,T*.07)));
  vec3 cw=mix(mix(P[1],P[2],.75),P[2],smoothstep(-.3,.5,c1-sh+.25));
  col=mix(col,cw,clamp(cl,0.,1.)*(.62+lvl*.12));
  // glow at the centre that breathes with the voice
  col+=mix(P[1],P[2],.5)*exp(-dot(qq,qq)*2.6)*(.04+lvl*.12);
  float fr=pow(1.-z,1.8);
  // soft daylight from the top: a wide, diffuse lift, no hard highlight
  col=mix(col,P[2],smoothstep(1.3,.0,length(qq-vec2(-.25,.55)))*.2);
  col=mix(col,P[0],smoothstep(.0,1.2,dot(qq,normalize(vec2(.3,-1.))))*.16);
  // cyan rim from below, thin bright rim all round
  col=mix(col,P[3],smoothstep(.1,1.,dot(qq,vec2(.15,-1.)))*pow(1.-z,2.2)*.35);
  col=mix(col,mix(P[3],P[2],.5),pow(1.-z,4.)*.45);
  // gentle shade so it reads round
  col*=.95+.07*clamp(dot(nrm,normalize(vec3(-.5,.4,.8))),0.,1.);
  float al=1.-smoothstep(1.-1.6/R,1.+.6/R,d);
  return vec4(clamp(col,0.,1.),al);
}
void main(){vec2 fc=gl_FragCoord.xy-res*.5;float R=res.x*(rad+lvl*rad*.125)*(1.-shrink*.12);
  vec4 o=orb(fc,R);
  O=vec4(o.rgb*o.a,o.a);
}`
const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0,1);}`


const CSS = `
.vorb{-webkit-font-smoothing:antialiased;box-sizing:border-box;font-family:var(--ql-font,Inter,-apple-system,"Segoe UI",sans-serif);-webkit-tap-highlight-color:transparent}
.vorb *{box-sizing:border-box}
.vorb.vorb-bd{width:100%;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;background:var(--ql-bg,#f3f2ee)}
.vorb-card{position:relative;aspect-ratio:4/5;overflow:hidden;user-select:none;background:var(--ql-surface-1,#faf9f6);color:var(--ql-text,#111110);border-radius:var(--ql-r-4,24px);box-shadow:var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28))}
.vorb canvas{position:absolute;left:0;right:0;top:45%;transform:translateY(-50%);width:100%;aspect-ratio:1;display:block}
.vorb-fb{position:absolute;left:50%;top:45%;border-radius:50%;transform:translate(-50%,-50%);display:none}
.vorb-card.nogl .vorb-fb{display:block}.vorb-card.nogl canvas{display:none}
.vorb-top{position:absolute;left:28px;right:28px;top:28px;display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.vorb-top h3{margin:0;font-family:var(--ql-font-display,inherit);font-size:var(--ql-t-20,1.25rem);font-weight:500;letter-spacing:-.02em;line-height:1.15}
.vorb-top p{margin:8px 0 0;font-size:var(--ql-t-14,.875rem);line-height:1.45;color:var(--ql-text-3,#6d6b64)}
.vorb-tm{font-size:var(--ql-t-14,.875rem);font-variant-numeric:tabular-nums;opacity:0;transition:opacity calc(var(--ql-m-move,400ms)) ease;color:var(--ql-text-3,#6d6b64)}
.vorb-card.call .vorb-tm{opacity:1}
.vorb-st{position:absolute;left:0;right:0;top:68%;text-align:center;font-size:var(--ql-t-14,.875rem);line-height:20px;height:20px;overflow:hidden;color:var(--ql-text-3,#6d6b64)}
.vorb-st span{display:block;transition:transform calc(var(--ql-m-move,400ms) * 1.25) cubic-bezier(.2,.8,.2,1),opacity calc(var(--ql-m-move,400ms) * 1.25)}
.vorb-ctl{position:absolute;left:0;right:0;bottom:30px;height:56px}
.vorb-ctl button{position:absolute;left:50%;top:0;height:56px;padding:0;border:0;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;font:inherit;font-weight:500;font-size:var(--ql-t-16,1rem);outline:none;
  transition:transform calc(var(--ql-m-move,400ms) * 1.4) cubic-bezier(.3,1.35,.45,1),opacity var(--ql-m-move,400ms),background var(--ql-m-fast,160ms),color var(--ql-m-fast,160ms),filter var(--ql-m-fast,160ms)}
.vorb-ctl button:focus-visible{outline:2px solid var(--ql-focus,#2a4bd7);outline-offset:3px}
.vorb-ctl button:hover{filter:brightness(.94)}
.vorb-ctl svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;display:block}
.vorb-talk{width:132px;margin-left:-66px;border-radius:var(--ql-r-pill,999px);background:var(--ql-accent,#111110);color:var(--ql-on-accent,#faf9f6)}
.vorb-opt{width:56px;margin-left:-28px;border-radius:50%;opacity:0;transform:scale(.5);pointer-events:none;background:var(--ql-surface-3,#e5e3dc);color:var(--ql-text,#111110)}
.vorb-opt.on{background:var(--ql-accent,#111110);color:var(--ql-on-accent,#faf9f6)}
.vorb-end,.vorb-end.on{background:var(--ql-down,#b3261e);color:var(--ql-surface-1,#faf9f6)}
.vorb-card.call .vorb-talk{transform:scale(.4);opacity:0;pointer-events:none}
.vorb-card.call .vorb-opt{opacity:1;pointer-events:auto}
.vorb-card.call .vorb-mute{transform:translateX(-76px)}
.vorb-card.call .vorb-pause{transform:translateX(0);transition-delay:.04s}
.vorb-card.call .vorb-end{transform:translateX(76px);transition-delay:.08s}
.vorb-opt .off{display:none}.vorb-opt.on .off{display:block}.vorb-opt.on .onl{display:none}
@media (prefers-reduced-motion: reduce){.vorb-ctl button,.vorb-st span,.vorb-tm{transition-duration:.01ms!important;transition-delay:0ms!important}}`

const Mic = ({ cls }: { cls?: string }) => (
  <svg className={cls} viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>
)

export default function VoiceOrb({
  title = "Talk to the assistant",
  subtitle = "Ask anything, out loud.",
  labels,
  talkLabel = "Talk",
  listenColors = LISTEN,
  speakColors = SPEAK,
  orbSize = 0.24,
  flowSpeed = 1,
  turns,
  state,
  level,
  useMic = true,
  autoplay = false,
  showTimer = true,
  width = 400,
  backdrop = false,
  className,
  style,
  onStart,
  onEnd,
  onMute,
  onPause,
  onStateChange,
  onMicError,
}: VoiceOrbProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stRef = useRef<HTMLDivElement>(null)
  const tmRef = useRef<HTMLSpanElement>(null)
  const muteRef = useRef<HTMLButtonElement>(null)
  const pauseRef = useRef<HTMLButtonElement>(null)
  // live props for the animation loop (it runs once and reads these every frame)
  const P = useRef({ labels: { ...LABELS, ...labels }, listenColors, speakColors, orbSize, flowSpeed, turns, state, level, useMic, onStart, onEnd, onMute, onPause, onStateChange, onMicError })
  P.current = { labels: { ...LABELS, ...labels }, listenColors, speakColors, orbSize, flowSpeed, turns, state, level, useMic, onStart, onEnd, onMute, onPause, onStateChange, onMicError }
  const api = useRef<{ talk: () => void; end: () => void; mute: () => void; pause: () => void; touch: () => void } | null>(null)

  useEffect(() => {
    const card = cardRef.current!, c = canvasRef.current!, stEl = stRef.current!, tm = tmRef.current!
    const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const probe = document.createElement("span"); probe.style.display = "none"; card.appendChild(probe)
    let gl: WebGL2RenderingContext | null = null, pr: WebGLProgram | null = null
    const U: Record<string, WebGLUniformLocation | null> = {}
    try {
      gl = c.getContext("webgl2", { premultipliedAlpha: true, alpha: true })
      if (gl) {
        const sh = (t: number, s: string) => { const x = gl!.createShader(t)!; gl!.shaderSource(x, s); gl!.compileShader(x); if (!gl!.getShaderParameter(x, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(x) || "shader"); return x }
        pr = gl.createProgram()!
        gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr)
        const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
        for (const n of ["res", "t", "lvl", "swirl", "shrink", "rad", "P"]) U[n] = gl.getUniformLocation(pr, n)
      }
    } catch { gl = null }
    if (!gl) card.classList.add("nogl")

    let shown: VoiceState | "" = "", lvl = 0, swirl = 1, shrink = 0, auto = autoplay && !reduce, inCall = false, muted = false, paused = false
    let turn: Turn = "listening", turnT = 0, callMs = 0, autoT = 0, last = performance.now(), t0 = last, raf = 0, alive = true, frameNo = 0
    let mic: MediaStream | null = null, ac: AudioContext | null = null, an: AnalyserNode | null = null, buf: Uint8Array | null = null
    const timers: number[] = []
    let palL = P.current.listenColors.map((x) => resolve(probe, x)).flat(), palS = P.current.speakColors.map((x) => resolve(probe, x)).flat()
    const cur = [...palL]

    const label = (k: VoiceState) => {
      if (k === shown) return
      const first = shown === ""
      shown = k
      P.current.onStateChange?.(k)
      const text = P.current.labels[k]
      const old = stEl.lastElementChild as HTMLElement | null
      if (first || !old || reduce) { stEl.innerHTML = ""; const s = document.createElement("span"); s.textContent = text; stEl.appendChild(s); return }
      const nw = document.createElement("span"); nw.textContent = text; nw.style.transform = "translateY(100%)"; nw.style.opacity = "0"; old.after(nw)
      requestAnimationFrame(() => requestAnimationFrame(() => {
        old.style.transform = "translateY(-100%)"; old.style.opacity = "0"; nw.style.transform = "translateY(-100%)"; nw.style.opacity = "1"
        timers.push(window.setTimeout(() => { old.remove(); nw.style.transition = "none"; nw.style.transform = "none" }, 520))
      }))
    }
    const openMic = async () => {
      try {
        mic = await navigator.mediaDevices.getUserMedia({ audio: true })
        if (!alive || !inCall) { mic.getTracks().forEach((t) => t.stop()); mic = null; return }
        ac = new AudioContext(); an = ac.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.85
        buf = new Uint8Array(an.fftSize); ac.createMediaStreamSource(mic).connect(an)
      } catch (e) { P.current.onMicError?.(e) }
    }
    const closeMic = () => { mic?.getTracks().forEach((t) => t.stop()); mic = null; an = null; ac?.close().catch(() => {}); ac = null }
    const setBtn = () => {
      muteRef.current?.classList.toggle("on", muted); pauseRef.current?.classList.toggle("on", paused)
      muteRef.current?.setAttribute("aria-pressed", String(muted)); pauseRef.current?.setAttribute("aria-pressed", String(paused))
    }
    const begin = (real: boolean) => {
      inCall = true; muted = paused = false; turn = "listening"; turnT = 0; callMs = 0
      card.classList.add("call"); setBtn()
      if (real) { P.current.onStart?.(); if (P.current.useMic && P.current.level == null && typeof navigator.mediaDevices?.getUserMedia === "function") openMic() }
    }
    const finish = (real: boolean) => { if (real) P.current.onEnd?.(Math.round(callMs)); inCall = false; card.classList.remove("call"); closeMic() }
    api.current = {
      talk: () => { auto = false; begin(true) },
      end: () => { auto = false; finish(true) },
      mute: () => { auto = false; muted = !muted; setBtn(); P.current.onMute?.(muted); if (an && mic) mic.getAudioTracks().forEach((t) => (t.enabled = !muted)) },
      pause: () => { auto = false; paused = !paused; setBtn(); P.current.onPause?.(paused) },
      touch: () => { auto = false },
    }

    const frame = (now: number) => {
      if (!alive) return
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const s = reduce ? 8 : (now - t0) / 1000 + 8, p = P.current
      if (frameNo++ % 30 === 0) { palL = p.listenColors.map((x) => resolve(probe, x)).flat(); palS = p.speakColors.map((x) => resolve(probe, x)).flat() }
      const T = p.turns || {}, dur: Record<Turn, number> = { listening: T.listening ?? 3.4, thinking: T.thinking ?? 1.7, speaking: T.speaking ?? 4.2 }
      if (auto) { autoT += dt; if (!inCall && autoT > 1.4) { begin(false); autoT = 0 } else if (inCall && autoT > 11) { finish(false); autoT = 0 } }
      if (inCall && !paused) { callMs += dt * 1000; turnT += dt; if (p.state == null && turnT > dur[turn]) { turnT = 0; turn = NEXT[turn] } }
      const st: VoiceState = p.state ?? (!inCall ? "idle" : paused ? "paused" : turn === "listening" && muted ? "muted" : turn)
      if (p.state != null) card.classList.toggle("call", p.state !== "idle" || inCall)
      label(st)

      let target = 0.07 + 0.04 * Math.sin(s * 1.3)
      if (p.level != null && st !== "idle" && st !== "muted" && st !== "paused") target = Math.max(0, Math.min(1, p.level))
      else if (st === "listening") {
        if (an && buf) { (an.getByteTimeDomainData as (a: Uint8Array) => void).call(an, buf); let m = 0; for (let i = 0; i < buf.length; i++) m += Math.abs(buf[i] - 128); target = Math.min(1, m / buf.length / 9) }
        else target = voice(s * 0.9) * 0.8
      } else if (st === "speaking") target = voice(s)
      else if (st === "thinking") target = 0.18
      else if (st === "muted" || st === "paused") target = 0.03
      lvl += (target - lvl) * (1 - Math.exp(-dt * (target > lvl ? 5 : 3)))
      const e = 1 - Math.exp(-dt * 1.6)
      swirl += ((st === "thinking" ? 2.6 : st === "speaking" ? 1.5 : st === "paused" ? 0.25 : 1) * p.flowSpeed - swirl) * e
      shrink += ((st === "thinking" ? 1 : 0) - shrink) * e
      const tg = st === "speaking" ? palS : palL
      for (let i = 0; i < 12; i++) cur[i] += (tg[i] - cur[i]) * (1 - Math.exp(-dt * 1.8))

      if (gl && pr) {
        const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(c.clientWidth * dpr)
        if (W > 0 && c.width !== W) { c.width = c.height = W }
        gl.viewport(0, 0, c.width, c.height)
        gl.uniform2f(U.res, c.width, c.height); gl.uniform1f(U.t, s); gl.uniform1f(U.lvl, lvl); gl.uniform1f(U.swirl, swirl)
        gl.uniform1f(U.shrink, shrink); gl.uniform1f(U.rad, p.orbSize); gl.uniform3fv(U.P, new Float32Array(cur))
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      } else {
        const fb = card.querySelector(".vorb-fb") as HTMLElement
        const css = (i: number) => `rgb(${cur.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 255)).join(",")})`
        const d = c.clientWidth * p.orbSize * 2 * (1 + lvl * 0.12) * (1 - shrink * 0.12)
        fb.style.width = fb.style.height = d + "px"
        fb.style.background = `radial-gradient(circle at 38% 30%, ${css(2)} 0%, ${css(1)} 45%, ${css(0)} 100%)`
      }
      if (showTimer) { const el = Math.floor(callMs / 1000); tm.textContent = Math.floor(el / 60) + ":" + String(el % 60).padStart(2, "0") }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { alive = false; cancelAnimationFrame(raf); timers.forEach(clearTimeout); closeMic(); probe.remove() }
    // the loop reads live props from P; it only restarts if autoplay or the timer setting changes
  }, [autoplay, showTimer])

  const card = (
    <div ref={cardRef} className="vorb-card" style={{ width, maxWidth: "100%" }} onPointerDown={() => api.current?.touch()}>
      <div className="vorb-top">
        <div><h3>{title}</h3>{subtitle ? <p>{subtitle}</p> : null}</div>
        <span ref={tmRef} className="vorb-tm" style={{ display: showTimer ? undefined : "none" }}>0:00</span>
      </div>
      <canvas ref={canvasRef} aria-hidden="true" />
      <div className="vorb-fb" aria-hidden="true" />
      <div ref={stRef} className="vorb-st" role="status" aria-live="polite"><span>{{ ...LABELS, ...labels }.idle}</span></div>
      <div className="vorb-ctl">
        <button type="button" className="vorb-talk" onClick={() => api.current?.talk()}>
          <Mic />{talkLabel}
        </button>
        <button type="button" ref={muteRef} className="vorb-opt vorb-mute" aria-label="Mute" aria-pressed="false" onClick={() => api.current?.mute()}>
          <Mic cls="onl" />
          <svg className="off" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 9.5V6a3 3 0 0 0-5.6-1.5M9 9v2a3 3 0 0 0 4.7 2.5M5.5 11a6.5 6.5 0 0 0 10.4 5.2M18.4 12.5c.1-.5.1-1 .1-1.5M12 17.5V21M4 4l16 16" /></svg>
        </button>
        <button type="button" ref={pauseRef} className="vorb-opt vorb-pause" aria-label="Pause" aria-pressed="false" onClick={() => api.current?.pause()}>
          <svg className="onl" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12" /></svg>
          <svg className="off" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" /></svg>
        </button>
        <button type="button" className="vorb-opt vorb-end" aria-label="End call" onClick={() => api.current?.end()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    </div>
  )

  return (
    <div className={["vorb", backdrop ? "vorb-bd" : "", className].filter(Boolean).join(" ")} style={backdrop ? style : { display: "inline-block", ...style }}>
      <style>{CSS}</style>
      {card}
    </div>
  )
}

export function Demo() {
  return (
    <div style={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
      <VoiceOrb width={460} autoplay useMic={false} />
    </div>
  )
}
