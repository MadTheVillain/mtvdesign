"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * OrbIntroCard: a square welcome card whose five orbs fly in and form a pentagon (React 18/19, no packages;
 * the orbs are one WebGL2 shader, with a plain 2D canvas fallback).
 *
 * The intro (about 3.5 s, starts when the card comes into view): one by one the orbs fly in from the card's
 * bottom-left corner in a dead straight line that just touches a big circle, slide onto it at its own speed and ride it
 * up the right side. When all five are on it the circle spirals in and settles as a pentagon that then turns slowly.
 * The text and the button rise in under it. Inside each orb the paint flows in long blurred streaks. The bottom of the
 * card has a progressive blur, so orbs come out of it soft and sharpen as they rise.
 *  - Click an orb: it pops (onOrbPress).  - The button reads "Let's go" for a moment (onStart).
 *  - Click the empty card after the intro (or Enter on the focused card): the intro plays again (onReplay).
 * Orb colors are tones of the --ql-* ink and paper tokens, read from the card, so they follow light and dark.
 * `simulate`: replay the intro every few seconds; any click, tap or key inside the card stops it.
 * With reduced motion the card shows the finished pentagon and does not animate.
 *
 *   <OrbIntroCard title="Welcome to quantlab. Let's set up your space." simulate={false} onStart={() => go("/setup")} />
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as RKeyboardEvent, type MouseEvent as RMouseEvent } from "react";

// ---------------------------------------------------------------- content
/** `tone` (0 to 1) shifts how deep the orb's ink is, so the five orbs differ. */
export type Orb = { id: string; name: string; tone: number };

const ORBS: Orb[] = [
  { id: "one", name: "Orb one", tone: 0.95 },
  { id: "two", name: "Orb two", tone: 0.7 },
  { id: "three", name: "Orb three", tone: 0.5 },
  { id: "four", name: "Orb four", tone: 0.3 },
  { id: "five", name: "Orb five", tone: 0.1 },
];
const LABELS = { title: "Welcome to quantlab. Let's set up your space.", cta: "Get started", started: "Let's go" };

export type OrbIntroCardProps = {
  /** Five orbs (extra ones are left out; fewer are repeated). */
  orbs?: Orb[];
  /** Card width and height in px; it shrinks to fit narrow screens. */
  size?: number;
  /** The bottom corner the orbs fly in from ("right" turns the other way). */
  from?: "left" | "right";
  /** How fast the big circle turns, degrees per second. */
  speed?: number;
  labels?: Partial<typeof LABELS>;
  /** The progressive blur along the bottom. */
  blur?: boolean;
  /** Play the intro when the card comes into view; false = show it finished. */
  autoplay?: boolean;
  /** Replay the intro every few seconds; any touch inside stops it. */
  simulate?: boolean;
  className?: string;
  style?: CSSProperties;
  onStart?: () => void;
  onOrbPress?: (orb: Orb, index: number) => void;
  onReplay?: () => void;
  onIntroEnd?: () => void;
};

// ---------------------------------------------------------------- the shader and the motion (in a 420 × 420 card)
const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS = `#version 300 es
precision highp float;uniform vec2 res;uniform float t;uniform vec4 O[5];uniform vec3 P[20];out vec4 F;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,s=.5;for(int i=0;i<4;i++){v+=s*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(1.7,9.2);s*=.5;}return v;}
void main(){vec2 fc=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);vec4 acc=vec4(0);
 for(int i=0;i<5;i++){vec4 o=O[i];if(o.z<.5)continue;vec2 q=(fc-o.xy)/o.z;float d=length(q);
  vec3 D=P[i*4],B=P[i*4+1],L=P[i*4+2],A=P[i*4+3];
  // glow rim
  float g=exp(-max(d-1.,0.)*7.)*smoothstep(.9,1.02,d);vec3 gc=mix(L,A,.4);
  if(d<1.6){
   float sd=o.w*3.7;float an=.42+sin(sd)*.25;float ca=cos(an),sa=sin(an);vec2 r=vec2(ca*q.x-sa*q.y,sa*q.x+ca*q.y);
   vec2 w=vec2(fbm(r*1.1+vec2(t*.05+sd,0.)),fbm(r*1.1+vec2(5.2,t*.04+sd)))-.5;vec2 u=r+w*.18;
   float big=fbm(u*vec2(.8,1.3)+vec2(-t*.05+sd,.3)),streak=fbm(vec2(u.x*.5-t*.2+sd,u.y*3.4)),fine=fbm(vec2(u.x*.9-t*.3,u.y*6.)+3.1+sd);
   vec3 col=mix(A,B,smoothstep(.32,.62,big-r.y*.22));col=mix(col,D,smoothstep(.45,.78,streak)*.55);col=mix(col,L,smoothstep(.55,.8,fine)*.45);
   float dd=min(d,1.);float z=sqrt(max(0.,1.-dd*dd));float dif=clamp(dot(vec3(q,z),normalize(vec3(-.45,-.55,.7))),0.,1.);col*=mix(1.,.55+.6*dif,.35);
   float al=1.-smoothstep(1.-1.6/o.z,1.,d);
   vec3 c2=acc.a<.002?gc:acc.rgb;float ga=g*.85;acc.rgb=mix(c2,gc,ga*(1.-acc.a));acc.a=max(acc.a,ga);
   acc.rgb=acc.a<.002?col:mix(acc.rgb,col,al);acc.a=max(acc.a,al);
  }}
 F=vec4(acc.rgb*acc.a,acc.a);}`;
// colors: read ink and paper from the card, then build four tones per orb (deep, mid, light, accent)
const parseRGB = (s: string): number[] => { const m = s.match(/[\d.]+/g) || []; return [0, 1, 2].map((i) => (m[i] === undefined ? 0 : +m[i] / 255)); };
const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const mixc = (paper: number[], ink: number[], t: number) => paper.map((v, i) => v + (ink[i] - v) * t);
function ramp(ink: number[], paper: number[], tone: number): number[][] {
  const dark = lum(ink) > lum(paper), a = 0.55 + tone * 0.4;
  return dark
    ? [mixc(paper, ink, 0.2 + 0.1 * tone), mixc(paper, ink, a * 0.75), mixc(paper, ink, 0.95), mixc(paper, ink, a * 0.5)]
    : [mixc(paper, ink, 0.8 + 0.2 * tone), mixc(paper, ink, a * 0.7), mixc(paper, ink, 0.1 + 0.1 * tone), mixc(paper, ink, a * 0.45)];
}
const css = (c: number[]) => `rgb(${c.map((v) => Math.round(v * 255)).join(",")})`;

const D = 420, CX = D / 2, CY = 156, R = 54, SIZE = 20, RB = 112, SP = 1.2, SPIN = 0.14, TAU = 1.1, deg = Math.PI / 180;
const q5 = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
function motion(speedDeg: number) {
  const OM = speedDeg * deg, STAG = (72 * deg) / OM, V = OM * RB, PC = [-60, D + 60];
  // a straight line from the corner that just touches the big circle, flown at the circle's own speed
  const dC = Math.hypot(PC[0] - CX, PC[1] - CY), aP = Math.atan2(PC[1] - CY, PC[0] - CX), al = Math.acos(RB / dC);
  let TA = aP + al;
  { const T = [CX + Math.cos(TA) * RB, CY + Math.sin(TA) * RB], dir = [Math.sin(TA), -Math.cos(TA)]; if ((T[0] - PC[0]) * dir[0] + (T[1] - PC[1]) * dir[1] < 0) TA = aP - al; }
  const J = [CX + Math.cos(TA) * RB, CY + Math.sin(TA) * RB], FL = Math.hypot(J[0] - PC[0], J[1] - PC[1]) / V, TJ = FL + 4 * STAG, TEND = TJ + SP;
  const theta = (t: number) => { if (t <= TJ) return TA - OM * (t - FL); const d = t - TJ; return TA - OM * 4 * STAG - SPIN * d - ((OM - SPIN) / TAU) * (1 - Math.exp(-TAU * d)); };
  const rad = (t: number) => (t <= TJ ? RB : RB + (R - RB) * q5(Math.min(1, (t - TJ) / SP)));
  // where orb k is at time t (card units), or null before it appears
  const pos = (k: number, t: number): [number, number] | null => {
    const u = (t - k * STAG) / FL; if (u <= 0) return null;
    if (u < 1) return [PC[0] + (J[0] - PC[0]) * u, PC[1] + (J[1] - PC[1]) * u];
    const a = theta(t) + k * 72 * deg, r = rad(t); return [CX + Math.cos(a) * r, CY + Math.sin(a) * r];
  };
  return { pos, TEND };
}

// ---------------------------------------------------------------- component
export default function OrbIntroCard({
  orbs = ORBS, size = 420, from = "left", speed = 210, labels, blur = true, autoplay = true, simulate = true,
  className, style, onStart, onOrbPress, onReplay, onIntroEnd,
}: OrbIntroCardProps) {
  const L = { ...LABELS, ...labels };
  const list = useMemo(() => Array.from({ length: 5 }, (_, i) => (orbs.length ? orbs : ORBS)[i % (orbs.length || ORBS.length)]), [orbs]);
  const M = useMemo(() => motion(Math.max(60, speed)), [speed]);
  const cardRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(!autoplay);
  const [started, setStarted] = useState(false);
  const [sim, setSim] = useState(simulate);
  const startTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(startTimer.current), []);
  useEffect(() => setSim(simulate), [simulate]);

  // one clock for everything; t = time since the intro started (it keeps running after the end, so the pentagon turns)
  const S = useRef({ clock: 0, t0: -1, t: -1, ended: false, pop: [-1, -1, -1, -1, -1] as number[], reduced: false, visible: false, began: false, pal: [] as number[][][], palAt: -1 });
  const P = useRef({ M, list, from, autoplay, sim, onIntroEnd });
  P.current = { M, list, from, autoplay, sim, onIntroEnd };
  const mx = (x: number) => (from === "right" ? 2 * CX - x : x);
  const play = () => { const s = S.current; if (s.reduced) return; s.began = true; s.t0 = s.clock; s.ended = false; setDone(false); };
  const showFinished = () => { const s = S.current; s.began = true; s.t0 = s.clock - (P.current.M.TEND + 1.5); s.ended = true; setDone(true); };

  // render loop
  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const s = S.current;
    s.reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (s.reduced || !P.current.autoplay) showFinished();
    const gl = cv.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
    const ctx2d = gl ? null : cv.getContext("2d");
    let prog: WebGLProgram | null = null; const U: Record<string, WebGLUniformLocation | null> = {};
    if (gl) {
      const sh = (ty: number, src: string) => { const x = gl.createShader(ty)!; gl.shaderSource(x, src); gl.compileShader(x); return x; };
      prog = gl.createProgram()!; gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.bindAttribLocation(prog, 0, "p"); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) prog = null;
      else {
        gl.useProgram(prog);
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        for (const k of ["res", "t", "O", "P"]) U[k] = gl.getUniformLocation(prog, k);
      }
    }
    // the intro starts the first time the card is on screen
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; if (s.visible && !s.began) play(); }) : null;
    if (io) io.observe(cv); else { s.visible = true; if (!s.began) play(); }
    let raf = 0, last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!s.visible) return;
      const p = P.current, W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
      s.clock += dt;
      if (s.clock - s.palAt > 0.4 && cardRef.current) {
        const cs = getComputedStyle(cardRef.current), ink = parseRGB(cs.color), paper = parseRGB(cs.backgroundColor);
        s.pal = p.list.map((o) => ramp(ink, paper, o.tone)); s.palAt = s.clock;
      }
      s.t = s.began ? s.clock - s.t0 : -1;
      if (!s.ended && s.t > p.M.TEND - 0.3) { s.ended = true; setDone(true); p.onIntroEnd?.(); }
      if (p.sim && !s.reduced && s.t > p.M.TEND + 3.6) play();       // demo: again
      // draw
      const dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(W * dpr), ch = Math.round(H * dpr), k = (W / D) * dpr;
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      const O = new Float32Array(20), PP = new Float32Array(60); let n = 0;
      for (let i = 0; i < 5 && s.t >= 0; i++) {
        const q = p.M.pos(i, s.t); if (!q) continue;
        let pop = 1; if (s.pop[i] >= 0) { const a = (s.clock - s.pop[i]) / 0.38; if (a >= 1) s.pop[i] = -1; else pop = 1 + 0.28 * Math.sin(Math.PI * a); }
        O.set([mx(q[0]) * k, q[1] * k, SIZE * k * pop, i], n * 4);
        const c = s.pal[i]; if (c) for (let j = 0; j < 4; j++) PP.set(c[j], n * 12 + j * 3);
        n++;
      }
      if (gl && prog && s.pal.length) {
        gl.viewport(0, 0, cw, ch); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(U.res, cw, ch); gl.uniform1f(U.t, s.clock); gl.uniform4fv(U.O, O); gl.uniform3fv(U.P, PP);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else if (ctx2d && s.pal.length) {                                     // no WebGL: plain soft circles
        ctx2d.setTransform(1, 0, 0, 1, 0, 0); ctx2d.clearRect(0, 0, cw, ch);
        for (let i = 0; i < n; i++) { const x = O[i * 4], y = O[i * 4 + 1], r = O[i * 4 + 2], c = (s.pal[O[i * 4 + 3]] || []).map(css); const g = ctx2d.createLinearGradient(x - r, y - r, x + r, y + r); if (c.length) { g.addColorStop(0, c[3]); g.addColorStop(0.5, c[1]); g.addColorStop(1, c[0]); } ctx2d.fillStyle = g; ctx2d.beginPath(); ctx2d.arc(x, y, r, 0, Math.PI * 2); ctx2d.fill(); }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); io?.disconnect(); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const stopSim = () => setSim(false);
  // a click on an orb pops it; on the empty card after the intro, the intro plays again
  const onCardClick = (e: RMouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const cv = canvasRef.current, s = S.current; if (!cv || s.t < 0) return;
    const r = cv.getBoundingClientRect(), k = r.width / D, x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    for (let i = 0; i < 5; i++) {
      const q = M.pos(i, s.t); if (!q) continue;
      if (Math.hypot(mx(q[0]) - x, q[1] - y) <= SIZE + 8) { s.pop[i] = s.clock; onOrbPress?.(list[i], i); return; }
    }
    if (s.ended) { play(); onReplay?.(); }
  };
  const onKey = (e: RKeyboardEvent<HTMLDivElement>) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget && S.current.ended) { e.preventDefault(); play(); onReplay?.(); } };

  const vars = { "--owpc-size": `${size}px` } as CSSProperties;

  return (
    <div className={`owpc${className ? " " + className : ""}`} style={{ ...vars, ...style }} onPointerDownCapture={stopSim} onKeyDownCapture={stopSim}>
      <style>{CSS}</style>
      <div ref={cardRef} className={`owpc-card${done ? " owpc-in" : ""}`} tabIndex={0} role="group" aria-label={L.title} onClick={onCardClick} onKeyDown={onKey}>
        <canvas ref={canvasRef} className="owpc-canvas" aria-hidden="true" />
        {blur && <div className="owpc-blur" aria-hidden="true"><i /><i /><i /><i /><b /></div>}
        <p className="owpc-copy">{L.title}</p>
        <button type="button" className="owpc-cta" tabIndex={done ? 0 : -1}
          onClick={() => { setStarted(true); onStart?.(); if (startTimer.current) window.clearTimeout(startTimer.current); startTimer.current = window.setTimeout(() => setStarted(false), 1600); }}>
          {started ? L.started : L.cta}
        </button>
      </div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box" }}>
      <OrbIntroCard size={560} autoplay={false} />
    </div>
  );
}

const CSS = `
.owpc { position: relative; box-sizing: border-box; width: 100%; display: flex; align-items: center; justify-content: center; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; }
.owpc * { box-sizing: border-box; margin: 0; }
.owpc-card { position: relative; width: min(var(--owpc-size), 100%); aspect-ratio: 1 / 1; border-radius: var(--ql-r-4, 24px); background: var(--ql-surface-1, #faf9f6); color: var(--ql-text, #111110); overflow: hidden;
  box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28));
  container-type: inline-size; cursor: default; outline: none; user-select: none; -webkit-user-select: none; }
.owpc-card:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 3px; }
.owpc-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.owpc-blur { position: absolute; left: 0; right: 0; bottom: 0; height: 35.7%; pointer-events: none; }
.owpc-blur i { position: absolute; inset: 0; }
.owpc-blur i:nth-child(1) { backdrop-filter: blur(1px); -webkit-backdrop-filter: blur(1px); -webkit-mask: linear-gradient(to bottom, transparent 0%, black 20%, black 40%, transparent 60%); mask: linear-gradient(to bottom, transparent 0%, black 20%, black 40%, transparent 60%); }
.owpc-blur i:nth-child(2) { backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); -webkit-mask: linear-gradient(to bottom, transparent 20%, black 40%, black 60%, transparent 80%); mask: linear-gradient(to bottom, transparent 20%, black 40%, black 60%, transparent 80%); }
.owpc-blur i:nth-child(3) { backdrop-filter: blur(7px); -webkit-backdrop-filter: blur(7px); -webkit-mask: linear-gradient(to bottom, transparent 40%, black 60%, black 80%, transparent 100%); mask: linear-gradient(to bottom, transparent 40%, black 60%, black 80%, transparent 100%); }
.owpc-blur i:nth-child(4) { backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); -webkit-mask: linear-gradient(to bottom, transparent 60%, black 80%); mask: linear-gradient(to bottom, transparent 60%, black 80%); }
.owpc-blur b { position: absolute; inset: 0; background: linear-gradient(to bottom, transparent, color-mix(in srgb, var(--ql-surface-1, #faf9f6) 35%, transparent)); }
.owpc-copy { position: absolute; left: 9.5%; right: 9.5%; top: 62.4%; z-index: 2; text-align: center; font-family: var(--ql-font-display, Inter, -apple-system, "Segoe UI", sans-serif); font-size: var(--ql-t-20, 1.25rem); font-weight: 500; line-height: 1.3; letter-spacing: -0.02em; text-wrap: balance;
  color: var(--ql-text, #111110); opacity: 0; transform: translateY(8px); transition: opacity calc(var(--ql-m-move, 400ms) * 1.5), transform calc(var(--ql-m-move, 400ms) * 1.5); pointer-events: none; }
.owpc-cta { position: absolute; left: 50%; top: 78.6%; z-index: 2; transform: translate(-50%, 8px); min-height: 44px; padding: 0 24px; border: 0; border-radius: var(--ql-r-pill, 999px);
  background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font: inherit; font-size: var(--ql-t-14, .875rem); font-weight: 500; line-height: 1; white-space: nowrap; cursor: pointer;
  opacity: 0; pointer-events: none; transition: opacity calc(var(--ql-m-move, 400ms) * 1.5) calc(var(--ql-m-move, 400ms) * .4), transform calc(var(--ql-m-move, 400ms) * 1.5) calc(var(--ql-m-move, 400ms) * .4), background-color var(--ql-m-fast, 160ms); -webkit-tap-highlight-color: transparent; }
.owpc-card.owpc-in .owpc-copy { opacity: 1; transform: none; }
.owpc-card.owpc-in .owpc-cta { opacity: 1; transform: translate(-50%, 0); pointer-events: auto; }
.owpc-cta:hover { background: color-mix(in srgb, var(--ql-accent, #111110) 82%, var(--ql-surface-1, #faf9f6)); }
.owpc-cta:active { transform: translate(-50%, 0) scale(.97); transition-duration: var(--ql-m-press, 150ms); }
.owpc-cta:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 3px; }
@container (max-width: 360px) { .owpc-copy { font-size: var(--ql-t-16, 1rem); left: 7%; right: 7%; top: 61%; } }
@media (prefers-reduced-motion: reduce) { .owpc-copy, .owpc-cta { transition-duration: .01ms; transition-delay: 0s; } }
`;
