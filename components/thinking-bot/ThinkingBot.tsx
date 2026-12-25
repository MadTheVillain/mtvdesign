// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * ThinkingBot: an AI "working" indicator with a tiny bot inside. No dependencies.
 * Three dots with one darker dot running through them, next to a label with a darker band gliding through its letters.
 * Every few seconds the label rolls to the next step: the old word lifts away letter by letter, the new one rises in.
 * On each step a small bot pops out of the middle dot, opens its eyes and acts the step, then shrinks back.
 * Hover the dots and it pops out with a random face. Reduced motion: still dots, no bot, the label swaps without animation.
 * Styles: the CSS string below, scoped by the `qlbot-` prefix.
 */
import React, { useEffect, useMemo, useRef } from "react";

export type BotFace = "ponder" | "read" | "look" | "write" | "wink" | "happy" | "squint" | "surprised";
export type BotStep = {
  /** The label shown for this step, e.g. "Reading". */
  text: string;
  /** What the bot does when this step starts. Leave out for no bot on this step. */
  face?: BotFace;
};
export type ThinkingBotProps = {
  /** The steps, in order. */
  states?: BotStep[];
  /** Controlled: index of the current step. Leave out to roll through the steps by itself. */
  state?: number;
  /** Self-rolling: ms per step. */
  stepDuration?: number;
  /** Self-rolling: stop on the current step. */
  paused?: boolean;
  showLabel?: boolean;
  /** Bot pops out on each new step. */
  botOnStep?: boolean;
  /** Glasses, magnifier, bulb and cap on the step faces. */
  accessories?: boolean;
  /** Faces picked at random when the dots are hovered ([] = no hover bot). */
  hoverFaces?: BotFace[];
  /** Also pop out with a random face now and then while a step runs. */
  idleFaces?: boolean;
  /** ms between idle faces [min, max]. */
  idleInterval?: [number, number];
  /** Scale: 1 = dots 5px, bot 21px, label 14px. */
  size?: number;
  className?: string;
  style?: React.CSSProperties;
  onStepChange?: (index: number, step: BotStep) => void;
  onFace?: (face: BotFace) => void;
  onBotHide?: () => void;
};

const STEPS: BotStep[] = [
  { text: "Thinking", face: "ponder" },
  { text: "Reading", face: "read" },
  { text: "Searching", face: "look" },
  { text: "Writing", face: "write" },
];
const CUTE: BotFace[] = ["wink", "happy", "squint", "surprised"];

// colors come from tokens; mixing uses color-mix so no color parsing is needed
const DOT = "var(--ql-surface-3, #e5e3dc)", ACTIVE = "var(--ql-text-3, #6d6b64)", BOT = "var(--ql-text-2, #4a4944)";
const EYE = "var(--ql-bg, #f3f2ee)", INK = "var(--ql-text, #111110)", TEXT = "var(--ql-text-3, #6d6b64)";
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const io = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const eo = (t: number) => 1 - Math.pow(1 - t, 3);
const back = (t: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const bump = (p: number, a: number, b: number, c: number, d: number) => seg(p, a, b) * (1 - seg(p, c, d));
const mix = (a: string, b: string, t: number) => `color-mix(in srgb, ${a} ${Math.round((1 - clamp(t)) * 100)}%, ${b})`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

type Act = {
  dx?: number; dy?: number; sy?: [number, number]; r?: number; tilt?: number; hop?: number; jump?: number;
  line?: [string, string]; lineK?: [number, number]; mouth?: "smile" | "o"; mouthK?: number;
  glasses?: number; lens?: number; bulb?: number; bulbPop?: number; cap?: number; capOff?: number;
};
// What each face does while the bot is out (p = 0..1).
const ACT: Record<BotFace, (p: number) => Act> = {
  ponder: (p) => { const k = io(seg(p, 0.15, 0.35)) * (1 - io(seg(p, 0.82, 0.95))); return { bulb: bump(p, 0.42, 0.52, 0.84, 0.94), bulbPop: seg(p, 0.42, 0.56), dx: 1.3 * k, dy: -1.3 * k, tilt: -6 * k, sy: [1 - 0.15 * k, 1 - 0.15 * k] }; },
  read: (p) => {
    const sweep = (q: number, a: number, b: number) => { const t = seg(q, a, b); return t < 0.8 ? lerp(-1.8, 1.8, io(t / 0.8)) : lerp(1.8, -1.8, io((t - 0.8) / 0.2)); };
    const k = bump(p, 0.05, 0.15, 0.85, 0.95);
    return { glasses: bump(p, 0, 0.14, 0.86, 0.98), dx: k * (p < 0.5 ? sweep(p, 0.1, 0.5) : sweep(p, 0.5, 0.9)), dy: (p < 0.5 ? 0.5 : 1.3) * k, sy: [1 - 0.2 * k, 1 - 0.2 * k] };
  },
  look: (p) => ({ lens: bump(p, 0, 0.12, 0.88, 1), dx: -1.8 * bump(p, 0.08, 0.2, 0.36, 0.48) + 1.8 * bump(p, 0.5, 0.62, 0.8, 0.9), dy: -0.6 * bump(p, 0.5, 0.62, 0.8, 0.9) }),
  write: (p) => { const k = bump(p, 0.08, 0.2, 0.82, 0.94), w = Math.sin(p * Math.PI * 9); return { cap: bump(p, 0, 0.16, 0.86, 0.98), capOff: seg(p, 0.86, 0.98), dy: 1.5 * k, sy: [1 - 0.45 * k, 1 - 0.45 * k], dx: w * 0.9 * k, tilt: 5 * k + w * 2.5 * k }; },
  wink: (p) => { const w = bump(p, 0.3, 0.4, 0.55, 0.65); return { line: ["", "shut"], lineK: [0, w], sy: [1, 1 - w], tilt: 8 * bump(p, 0.2, 0.35, 0.7, 0.85), mouth: "smile", mouthK: bump(p, 0.25, 0.38, 0.7, 0.8) }; },
  happy: (p) => { const k = bump(p, 0.1, 0.22, 0.8, 0.9); return { line: ["happy", "happy"], lineK: [k, k], sy: [1 - k, 1 - k], hop: Math.abs(Math.sin(p * Math.PI * 3)) * 1.4 * k, mouth: "smile", mouthK: k }; },
  squint: (p) => { const k = bump(p, 0.15, 0.26, 0.74, 0.85); return { line: ["squint", "squintR"], lineK: [k, k], sy: [1 - k, 1 - k], mouth: "smile", mouthK: k }; },
  surprised: (p) => { const k = bump(p, 0.12, 0.2, 0.75, 0.88); return { r: 1 + 0.25 * k, mouth: "o", mouthK: k, jump: 1.6 * bump(p, 0.1, 0.16, 0.2, 0.32) }; },
};
const SHAPES: Record<string, (x: number) => string> = {
  happy: (x) => `M${x - 1.6} 0.9 Q${x} -1.6 ${x + 1.6} 0.9`,
  shut: (x) => `M${x - 1.6} 0 L${x + 1.6} 0`,
  squint: (x) => `M${x - 1.3} -1.3 L${x + 1.1} 0 L${x - 1.3} 1.3`,
  squintR: (x) => `M${x + 1.3} -1.3 L${x - 1.1} 0 L${x + 1.3} 1.3`,
};
const T_IN = 420, T_ACT = 1500, T_OUT = 380, TOTAL = T_IN + T_ACT + T_OUT;
const wordHTML = (text: string) => `<span class="qlbot-w">${[...text].map((c) => `<span>${esc(c)}</span>`).join("")}</span>`;

const CSS = `
.qlbot { display: inline-flex; align-items: center; font-family: var(--ql-font, system-ui, sans-serif); -webkit-font-smoothing: antialiased; user-select: none; color: var(--ql-text, #111110); }
.qlbot-svg { overflow: visible; display: block; flex: none; }
.qlbot-lab { position: relative; display: inline-block; font-weight: 450; letter-spacing: -0.01em; line-height: 1.2; white-space: nowrap; transition: width var(--ql-m-move, 320ms) cubic-bezier(.2,.7,.2,1); }
.qlbot-w { display: inline-block; }
.qlbot-w.qlbot-old { position: absolute; left: 0; top: 0; }
.qlbot-w span { display: inline-block; white-space: pre; transition: transform var(--ql-m-move, 320ms) cubic-bezier(.2,.7,.2,1), opacity var(--ql-m-fast, 160ms) ease; }
@media (prefers-reduced-motion: reduce) { .qlbot-lab, .qlbot-w span { transition: none; } }
`;

export default function ThinkingBot({
  states = STEPS, state, stepDuration = 4200, paused = false, showLabel = true, botOnStep = true, accessories = true,
  hoverFaces = CUTE, idleFaces = false, idleInterval = [2600, 4800], size = 1.4, className, style, onStepChange, onFace, onBotHide,
}: ThinkingBotProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const labRef = useRef<HTMLSpanElement>(null);
  const engine = useRef<{ go: (i: number, animate: boolean) => void } | null>(null);
  const steps = states.length ? states : STEPS;
  const first = Math.max(0, Math.min(steps.length - 1, state ?? 0));
  // the label's first word is written once; after that the effect owns the label's letters
  const initialHTML = useMemo(() => ({ __html: wordHTML(steps[first].text) }), []); // eslint-disable-line react-hooks/exhaustive-deps
  // everything the running loop reads, kept fresh without restarting it
  const live = useRef({ steps, state, stepDuration, paused, botOnStep, accessories, hoverFaces, idleFaces, idleInterval, onStepChange, onFace, onBotHide });
  live.current = { steps, state, stepDuration, paused, botOnStep, accessories, hoverFaces, idleFaces, idleInterval, onStepChange, onFace, onBotHide };

  useEffect(() => {
    const svg = svgRef.current, lab = labRef.current;
    if (!svg || !lab) return;
    const q = (id: string) => svg.querySelector(`[data-p="${id}"]`) as SVGElement;
    const E = { bot: q("bot"), head: q("head"), dl: q("dl"), dr: q("dr"), eyl: q("eyl"), eyr: q("eyr"), ll: q("ll"), lr: q("lr"), mouth: q("mouth"), glasses: q("glasses"), lens: q("lens"), bulb: q("bulb"), rays: q("rays"), cap: q("cap"), tassel: q("tassel") };
    const set = (el: Element, a: Record<string, string | number>) => { for (const k in a) el.setAttribute(k, String(a[k])); };
    const fill = (el: SVGElement, c: string) => { el.style.fill = c; };
    const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let idx = first, letters = Array.from(lab.querySelectorAll<HTMLSpanElement>(".qlbot-w span"));
    let face: { name: BotFace; t0: number } | null = null, wasOut = false;
    let stepAt = 0, idleAt = 0, firstAt = performance.now() + 1000, bag: BotFace[] = [], last = "";
    let raf = 0, killed = false;
    const timers: number[] = [];

    const setLabel = (text: string, animate: boolean) => {
      const old = lab.querySelector<HTMLSpanElement>(".qlbot-w:not(.qlbot-old)");
      const w = document.createElement("span"); w.className = "qlbot-w";
      letters = [...text].map((ch, i) => {
        const s = document.createElement("span"); s.textContent = ch;
        if (animate) { s.style.transform = "translateY(.55em)"; s.style.opacity = "0"; s.style.transitionDelay = 60 + i * 22 + "ms"; }
        w.appendChild(s); return s;
      });
      if (old) {
        if (animate) {
          old.classList.add("qlbot-old");
          Array.from(old.children).forEach((s, i) => { const e = s as HTMLElement; e.style.transitionDelay = i * 16 + "ms"; e.style.transform = "translateY(-.55em)"; e.style.opacity = "0"; });
          timers.push(window.setTimeout(() => old.remove(), 700));
        } else old.remove();
      }
      lab.appendChild(w);
      const nw = w.getBoundingClientRect().width;
      if (old && animate) { lab.style.width = old.getBoundingClientRect().width + "px"; requestAnimationFrame(() => { lab.style.width = nw + "px"; }); } else lab.style.width = "";
      if (animate) requestAnimationFrame(() => requestAnimationFrame(() => letters.forEach((s) => { s.style.transform = "none"; s.style.opacity = "1"; })));
      else letters.forEach((s) => { s.style.color = ""; });
    };
    const pick = (): BotFace | undefined => {
      const pool = live.current.hoverFaces;
      if (!pool.length) return undefined;
      if (!bag.length) { bag = pool.slice().sort(() => Math.random() - 0.5); if (bag[0] === last && bag.length > 1) bag.push(bag.shift()!); }
      return (last = bag.shift()!) as BotFace;
    };
    const play = (name?: BotFace, force = false) => {
      if (reduce || (face && !force)) return;
      const f = name || pick(); if (!f) return;
      face = { name: f, t0: performance.now() };
      live.current.onFace?.(f);
    };
    const go = (i: number, animate: boolean) => {
      const L = live.current;
      if (i === idx && animate) return;
      idx = ((i % L.steps.length) + L.steps.length) % L.steps.length;
      const st = L.steps[idx];
      setLabel(st.text, animate && !reduce);
      L.onStepChange?.(idx, st);
      if (L.botOnStep && st.face) { face = null; play(st.face, true); }
    };
    engine.current = { go };

    const frame = (now: number) => {
      if (killed) return;
      const L = live.current;
      const a = ((now / 1150) % 1) * 3;
      const shade = (i: number) => { let d = Math.abs(i - a); d = Math.min(d, 3 - d); return clamp(1 - d); };
      // steps roll by themselves when `state` is not given
      if (L.state === undefined && !L.paused && L.steps.length > 1) {
        if (!stepAt) stepAt = now + L.stepDuration + 600;
        if (now > stepAt) { stepAt = now + L.stepDuration; go(idx + 1, true); }
      } else stepAt = 0;
      if (firstAt && now > firstAt) { firstAt = 0; const st = L.steps[idx]; if (L.botOnStep && st?.face) play(st.face); }
      if (L.idleFaces && !face) { if (!idleAt) idleAt = now + lerp(L.idleInterval[0], L.idleInterval[1], Math.random()); else if (now > idleAt) { idleAt = 0; play(); } }

      let g = 0, s: Act = {};
      if (face) {
        const p = now - face.t0;
        const gi = seg(p, 0, T_IN), go2 = seg(p, TOTAL - T_OUT, TOTAL);
        g = (gi < 1 ? back(gi) : 1) * (1 - io(go2));
        s = ACT[face.name](seg(p, T_IN, T_IN + T_ACT));
        wasOut = true;
        if (p >= TOTAL) { face = null; idleAt = 0; }
      } else if (wasOut) { wasOut = false; L.onBotHide?.(); }
      const gc = clamp(g);
      // head: the middle dot grows into a rounded square
      const hw = lerp(5, 20.5, g), hh = lerp(5, 18, g);
      set(E.head, { x: -hw / 2, y: -hh / 2, width: Math.max(0, hw), height: Math.max(0, hh), rx: lerp(2.5, 7.6, gc) });
      fill(E.head, mix(mix(DOT, ACTIVE, shade(1)), BOT, gc));
      set(E.bot, { transform: `translate(0 ${-(s.hop || 0) - (s.jump || 0) + 2.5 * (1 - gc)}) rotate(${s.tilt || 0} 0 4)` });
      // side dots step aside and vanish while the bot pops out of the middle one
      const qd = io(seg(g, 0, 0.7));
      ([[E.dl, -1, 0], [E.dr, 1, 2]] as [SVGElement, number, number][]).forEach(([e, side, i]) => {
        set(e, { cx: side * lerp(7, 11.5, qd), rx: 2.5 * (1 - qd), ry: 2.5 * (1 - qd), opacity: 1 - qd }); fill(e, mix(DOT, ACTIVE, shade(i)));
      });
      // eyes open once the bot is out
      const sy = s.sy || [1, 1], er = 1.35 * (s.r || 1), ex = 3.5, dx = (s.dx || 0) * gc, dy = ((s.dy || 0) - 0.4) * gc;
      const open = io(seg(g, 0.55, 1));
      ([[E.eyl, -1, 0], [E.eyr, 1, 1]] as [SVGElement, number, number][]).forEach(([e, side, k]) => {
        set(e, { cx: side * ex + dx, cy: dy, rx: open > 0 ? er : 0, ry: Math.max(0, ((er * 2) / (s.r ? Math.sqrt(s.r) : 1)) * sy[k] * open) });
      });
      const line = s.line || ["", ""], lk = s.lineK || [0, 0];
      ([[E.ll, -1, 0], [E.lr, 1, 1]] as [SVGElement, number, number][]).forEach(([el, side, k]) => {
        const name = line[k];
        set(el, { opacity: name ? lk[k] * gc : 0 });
        if (name) set(el, { d: SHAPES[name](side * ex + dx), transform: `translate(0 ${dy})` });
      });
      const mk = (s.mouthK || 0) * gc;
      set(E.mouth, { opacity: mk, d: s.mouth === "o" ? "M0 4.9 m-.9 0 a.9 1.05 0 1 0 1.8 0 a.9 1.05 0 1 0 -1.8 0" : "M-1.4 4.4 Q0 5.7 1.4 4.4" });
      E.mouth.style.fill = s.mouth === "o" ? EYE : "none";
      // accessories
      const acc = L.accessories ? 1 : 0;
      const ck = (s.cap || 0) * gc * acc, off = s.capOff || 0;
      set(E.cap, { opacity: ck > 0.01 ? Math.min(1, ck * 1.6) : 0, transform: `translate(${-1.2 + off * 3} ${off > 0 ? -10 * off : lerp(-12, 0, eo(clamp(ck)))}) rotate(${off > 0 ? 30 * off - 16 : lerp(-34, -16, eo(clamp(ck)))} 0 -9)` });
      set(E.tassel, { transform: `rotate(${Math.sin(now / 160) * 9} 6.4 -9.4)` });
      const gk = (s.glasses || 0) * gc * acc;
      set(E.glasses, { opacity: gk > 0.01 ? 1 : 0, transform: `translate(0 ${-0.2 * gc + lerp(-9, 0, eo(clamp(gk)))}) scale(${lerp(0.6, 1, gk)})` });
      const lz = (s.lens || 0) * gc * acc;
      set(E.lens, { opacity: lz > 0.01 ? 1 : 0, transform: `translate(${ex + dx + lerp(9, 0, eo(clamp(lz)))} ${dy + lerp(8, 0, eo(clamp(lz)))}) rotate(${lerp(40, 0, lz)}) scale(${lerp(0.5, 1, lz)})` });
      const bk = (s.bulb || 0) * gc * acc, bp = s.bulbPop || 0;
      set(E.bulb, { opacity: bk > 0.01 ? Math.min(1, bk * 1.5) : 0, transform: `translate(${8.5 + Math.sin(now / 300) * 0.3} ${-15.5 + Math.sin(now / 260) * 0.4}) scale(${(bp < 1 ? back(bp) : 1) * 1.15})` });
      set(E.rays, { opacity: clamp(seg(bp, 0.6, 1)) * (0.55 + 0.45 * Math.sin(now / 120)) });
      // label: a darker band glides through the letters
      const n = letters.length, b = ((now / 1500) % 1) * (n + 5) - 2.5;
      letters.forEach((el, i) => { el.style.color = mix(TEXT, INK, 1 - clamp(1 - Math.abs(i - b) / 1.8)); });
      raf = requestAnimationFrame(frame);
    };
    if (!reduce) raf = requestAnimationFrame(frame);

    const onEnter = () => play();
    svg.addEventListener("pointerenter", onEnter);
    return () => {
      killed = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout);
      svg.removeEventListener("pointerenter", onEnter); engine.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // controlled: follow `state`
  useEffect(() => {
    if (state === undefined || !engine.current) return;
    engine.current.go(state, true);
  }, [state]);

  const s = size;
  const f = (c: string): React.CSSProperties => ({ fill: c });
  const st = (c: string): React.CSSProperties => ({ stroke: c });
  return (
    <span className={`qlbot${className ? " " + className : ""}`} style={{ gap: 8 * s, ...style }}>
      <style>{CSS}</style>
      <svg ref={svgRef} className="qlbot-svg" viewBox="-13 -13 26 26" width={26 * s} height={26 * s} aria-hidden="true">
        <g data-p="bot" transform="translate(0 2.5)">
          <rect data-p="head" x={-2.5} y={-2.5} width={5} height={5} rx={2.5} style={f(ACTIVE)} />
          <ellipse data-p="dl" cx={-7} rx={2.5} ry={2.5} style={f(DOT)} />
          <ellipse data-p="dr" cx={7} rx={2.5} ry={2.5} style={f(DOT)} />
          <ellipse data-p="eyl" rx={0} ry={0} style={f(EYE)} />
          <ellipse data-p="eyr" rx={0} ry={0} style={f(EYE)} />
          <path data-p="ll" fill="none" style={st(EYE)} strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" opacity={0} />
          <path data-p="lr" fill="none" style={st(EYE)} strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" opacity={0} />
          <path data-p="mouth" style={{ ...st(EYE), fill: "none" }} strokeWidth={1.1} strokeLinecap="round" opacity={0} />
          <g data-p="glasses" opacity={0} fill="none" style={st(INK)} strokeWidth={0.85} strokeLinecap="round">
            <circle cx={-3.6} cy={0} r={3.3} style={{ fill: "color-mix(in srgb, var(--ql-bg, #f3f2ee) 25%, transparent)" }} />
            <circle cx={3.6} cy={0} r={3.3} style={{ fill: "color-mix(in srgb, var(--ql-bg, #f3f2ee) 25%, transparent)" }} />
            <path d="M-.7 -.4 Q0 -1.1 .7 -.4" />
            <path d="M-6.9 -.6 L-9.8 -1.6 M6.9 -.6 L9.8 -1.6" />
          </g>
          <g data-p="lens" opacity={0}>
            <path d="M2.3 2.3 L6.6 6.6" style={st(INK)} strokeWidth={1.7} strokeLinecap="round" />
            <circle r={3.3} style={{ ...st(INK), fill: "color-mix(in srgb, var(--ql-bg, #f3f2ee) 35%, transparent)" }} strokeWidth={0.9} />
            <path d="M-1.9 -.9 Q-1.4 -2 -.3 -2.3" fill="none" style={st(EYE)} strokeWidth={0.55} strokeLinecap="round" opacity={0.9} />
          </g>
          <g data-p="bulb" opacity={0}>
            <g data-p="rays" style={st(BOT)} strokeWidth={0.7} strokeLinecap="round">
              <path d="M0 -6.2 L0 -7.5 M4.4 -4.4 L5.3 -5.3 M-4.4 -4.4 L-5.3 -5.3 M6.2 0 L7.5 0 M-6.2 0 L-7.5 0" />
            </g>
            <path d="M-1.4 2.6 L1.4 2.6 L1.2 4 L-1.2 4 Z" style={f(INK)} />
            <path d="M-1.5 2.4 Q-3.6 .6 -3.3 -1.6 Q-2.8 -4.3 0 -4.4 Q2.8 -4.3 3.3 -1.6 Q3.6 .6 1.5 2.4 Z" style={f(BOT)} />
            <path d="M-.9 1.9 L-.5 -.6 L0 .3 L.5 -.6 L.9 1.9" fill="none" style={st(EYE)} strokeWidth={0.5} strokeLinejoin="round" />
          </g>
          <g data-p="cap" opacity={0}>
            <path d="M-5 -9.6 L-5 -7.4 Q0 -5.6 5 -7.4 L5 -9.6 Z" style={f(INK)} />
            <path d="M-9.6 -10.6 L0 -14.2 L9.6 -10.6 L0 -7.2 Z" style={f(INK)} />
            <g data-p="tassel">
              <path d="M0 -10.7 L6.4 -9.4 L6.4 -5.6" fill="none" style={st(BOT)} strokeWidth={0.7} strokeLinecap="round" strokeLinejoin="round" />
              <path d="M5.6 -6 L7.2 -6 L7.5 -3.6 L5.3 -3.6 Z" style={f(BOT)} />
            </g>
            <circle cy={-10.7} r={0.8} style={f(BOT)} />
          </g>
        </g>
      </svg>
      <span ref={labRef} className="qlbot-lab" role="status" aria-live="polite" style={{ display: showLabel ? "inline-block" : "none", fontSize: `calc(var(--ql-t-14, .875rem) * ${s})`, color: TEXT }} dangerouslySetInnerHTML={initialHTML} />
    </span>
  );
}

export function Demo() {
  const [step, setStep] = React.useState(0);
  const steps: BotStep[] = [
    { text: "Thinking", face: "ponder" },
    { text: "Reading notes", face: "read" },
    { text: "Checking setups", face: "look" },
    { text: "Writing review", face: "write" },
  ];
  const bubble: React.CSSProperties = { borderRadius: "var(--ql-r-3, 22px)", padding: "14px 18px", fontSize: "var(--ql-t-16, 1rem)", lineHeight: 1.45, maxWidth: 420 };
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box", fontFamily: "var(--ql-font, system-ui, sans-serif)", color: "var(--ql-text, #111110)" }}>
      <div style={{ width: "min(640px, 100%)", background: "var(--ql-surface-1, #faf9f6)", borderRadius: "var(--ql-r-4, 28px)", padding: 36, display: "flex", flexDirection: "column", gap: 20, boxShadow: "0 0 0 1px var(--ql-hairline, rgba(0,0,0,.1)), var(--ql-lift, 0 12px 32px rgba(0,0,0,.08))" }}>
        <div style={{ fontSize: "var(--ql-t-12, .75rem)", letterSpacing: ".06em", textTransform: "uppercase", color: "var(--ql-text-3, #6d6b64)", fontWeight: 600 }}>Review assistant</div>
        <div style={{ ...bubble, alignSelf: "flex-end", background: "var(--ql-text, #111110)", color: "var(--ql-bg, #f3f2ee)", borderBottomRightRadius: 8 }}>Why did I break my rules on Tuesday? Demo account, ES and NQ.</div>
        <div style={{ ...bubble, alignSelf: "flex-start", padding: "16px 24px 16px 20px", background: "var(--ql-surface-2, #eeede8)", borderBottomLeftRadius: 8 }}>
          <ThinkingBot states={steps} onStepChange={setStep} stepDuration={3600} size={1.5} />
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} aria-label="Progress">
          {steps.map((s, i) => (
            <span key={s.text} style={{ height: 6, flex: 1, minWidth: 40, borderRadius: 3, background: i <= step ? "var(--ql-text, #111110)" : "var(--ql-surface-3, #e5e3dc)", transition: "background var(--ql-m-move, 320ms)" }} />
          ))}
        </div>
        <p style={{ margin: 0, fontSize: "var(--ql-t-13, .8125rem)", color: "var(--ql-text-3, #6d6b64)" }}>Hover the dots to meet the bot. The label rolls to the next step on its own.</p>
      </div>
    </div>
  );
}
