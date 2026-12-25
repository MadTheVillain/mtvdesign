"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * EnvelopeStamps: two tilted envelopes stacked like a card mockup. Hover one and its two doors swing open and the
 * stamps lift; click (or press Enter) and the stamps fly out in a paper arc and land facing you; click again and
 * they go back into the pocket. Click the peeking text stamp to swap the two cards.
 * React 18/19 + TypeScript, plain CSS 3D transforms, no dependencies. Art is drawn in code (SVG).
 */
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

export type StampEnvelope = {
  art: number;          // seed for the generated stamp picture
  title: string;        // text stamp title
  subtitle: string;     // text stamp subtitle
  desc: string;         // text stamp note, "\n" = new line
  infoTitle: string;    // label on the left door
  infoSub: string;      // small line under it
  color: string;        // envelope colour (any CSS color)
};
export type Swatch = { color: string; name: string };

export type EnvelopeStampsProps = {
  envelopes?: [StampEnvelope, StampEnvelope];
  palette?: Swatch[];
  initialVersion?: "v1" | "v2";
  initialTexture?: "solid" | "leather";
  initialOpen?: boolean;                  // start with the front envelope's stamps out
  labels?: Partial<{ v1: string; v2: string; solid: string; leather: string; env1: string; env2: string }>;
  flyMs?: number;                         // fly-out time (1000)
  returnMs?: number;                      // return time (800)
  height?: string;                        // section height ("100dvh")
  onOpen?: (index: number, open: boolean) => void;
  onSwap?: (index: number, swapped: boolean) => void;
  onVersionChange?: (v: "v1" | "v2") => void;
  onTextureChange?: (t: "solid" | "leather") => void;
  onColorChange?: (index: number, color: string) => void;
  className?: string;
  style?: CSSProperties;
};

const ink = (pct: number) => `color-mix(in srgb, var(--ql-accent, #111110) ${pct}%, var(--ql-surface-3, #e5e3dc))`;
const DEMO: [StampEnvelope, StampEnvelope] = [
  { art: 3, title: "Harbor", subtitle: "NORTH COAST", desc: "Morning tide tables\nand quiet notes.\n04.04.2021.", infoTitle: "Field notes", infoSub: "Vol. 01 - travel", color: ink(100) },
  { art: 8, title: "Dunes", subtitle: "SOUTH RIDGE", desc: "A long walk home\nkept in a drawer.\n21.09.2019.", infoTitle: "Field notes", infoSub: "Vol. 02 - kept close", color: ink(82) },
];
const PALETTE: Swatch[] = [
  { color: ink(100), name: "Ink" }, { color: ink(88), name: "Graphite" }, { color: ink(76), name: "Slate" },
  { color: ink(64), name: "Stone" }, { color: ink(52), name: "Ash" }, { color: ink(40), name: "Smoke" },
];
const DW = 640, DH = 780;

function Art({ seed }: { seed: number }) {
  const k = seed % 4;
  const id = `esc-g${seed}`;
  const a = "var(--ql-text, #111110)";
  const rings = Array.from({ length: 7 }, (_, i) => <circle key={i} cx={30 + (seed % 5) * 10} cy={70} r={10 + i * 11} fill="none" stroke={a} strokeOpacity={0.5 - i * 0.05} strokeWidth="1.2" />);
  const dots = Array.from({ length: 70 }, (_, i) => { const x = (i % 7) * 14 + 8, y = Math.floor(i / 7) * 14 + 8, r = 1 + 4 * Math.abs(Math.sin((i + seed) * 0.7)); return <circle key={i} cx={x} cy={y} r={r} fill={a} fillOpacity={0.7} />; });
  const lines = Array.from({ length: 16 }, (_, i) => <path key={i} d={`M-10 ${i * 9 + 4} Q ${30 + seed * 3} ${i * 9 - 18} 110 ${i * 9 + 10}`} fill="none" stroke={a} strokeOpacity={0.45} strokeWidth="1" />);
  const hills = [0, 1, 2, 3].map((i) => <path key={i} d={`M0 ${55 + i * 12} Q 25 ${35 + i * 10 + seed} 50 ${55 + i * 10} T 100 ${50 + i * 12} V100 H0Z`} fill={a} fillOpacity={0.12 + i * 0.12} />);
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--ql-surface-3, #e5e3dc)" /><stop offset="1" stopColor="var(--ql-surface-2, #eeede8)" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${id})`} />
      {k === 0 && rings}{k === 1 && dots}{k === 2 && lines}{k === 3 && hills}
      {k !== 3 && <circle cx={74} cy={26} r={9} fill={a} fillOpacity={0.85} />}
      {k === 3 && <circle cx={72} cy={28} r={10} fill={a} fillOpacity={0.85} />}
    </svg>
  );
}

const LEATHER = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='320' height='320'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.3 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>") repeat, radial-gradient(ellipse at 30% 25%, rgba(255,255,255,0.10), transparent 55%), radial-gradient(ellipse at 75% 90%, rgba(0,0,0,0.15), transparent 55%), var(--env-color)`;

const CSS = `
.envstamps-root, .envstamps-root *, .envstamps-root *::before, .envstamps-root *::after { box-sizing: border-box; }
.envstamps-root { position: relative; width: 100%; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); color: var(--ql-text, #111110); background: var(--ql-bg, #f3f2ee); overflow: hidden; }
:where(.envstamps-root) button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
.envstamps-root :focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.envstamps-stage { position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden; }
.envstamps-fit { width: ${DW}px; height: ${DH}px; flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px; }
.envstamps-bar { display: flex; gap: 12px; }
.envstamps-tg { display: inline-flex; background: var(--ql-surface-2, #eeede8); box-shadow: inset 0 0 0 1px var(--ql-hairline, rgba(17,17,16,.1)); border-radius: var(--ql-r-pill, 999px); padding: 3px; }
.envstamps-vb { min-height: 44px; padding: 0 18px; border-radius: var(--ql-r-pill, 999px); font-size: var(--ql-t-12, .75rem); font-weight: 600; letter-spacing: .02em; color: var(--ql-text-3, #6d6b64); transition: background var(--ql-m-fast, 160ms), color var(--ql-m-fast, 160ms); }
.envstamps-vb.on { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.envstamps-stack { position: relative; width: 520px; height: 450px; display: flex; align-items: center; justify-content: center; flex: none; }
.envstamps-scene { position: absolute; width: 320px; height: 420px; perspective: 1800px; cursor: pointer; transition: left .5s, top .5s, transform .5s; border-radius: var(--ql-r-3, 16px); }
.envstamps-scene.s0 { left: 20px; top: 20px; transform: rotate(-4deg); z-index: 1; }
.envstamps-scene.s1 { left: 180px; top: 20px; transform: rotate(3deg); z-index: 2; }
.envstamps-stack.v1 .envstamps-scene.s0 { display: none; }
.envstamps-stack.v1 .envstamps-scene.s1 { left: 100px; transform: rotate(0deg); }
.envstamps-env { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; border-radius: var(--ql-r-3, 16px); box-shadow: 0 2px 4px rgba(0,0,0,.12), 0 30px 60px -18px rgba(0,0,0,.4); }
.envstamps-back { position: absolute; inset: 0; background: var(--env-color); border-radius: var(--ql-r-3, 16px); z-index: 1; }
.envstamps-content { position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%) translateY(0); width: 200px; height: 300px; z-index: 2; transition: transform .9s cubic-bezier(.25,1,.2,1); }
.envstamps-pocket { position: absolute; bottom: 0; left: 0; right: 0; height: 180px; background: var(--env-color); border-bottom-left-radius: var(--ql-r-3, 16px); border-bottom-right-radius: var(--ql-r-3, 16px); z-index: 3; box-shadow: 0 -2px 15px rgba(0,0,0,.2); }
.envstamps-door { position: absolute; top: 0; bottom: 0; width: 50%; background: var(--env-color); z-index: 4; transition: transform .9s cubic-bezier(.2,.8,.2,1), box-shadow .9s; transform-style: preserve-3d; }
.envstamps-dl { left: 0; transform-origin: left center; border-top-left-radius: var(--ql-r-3, 16px); border-bottom-left-radius: var(--ql-r-3, 16px); border-right: 1px solid rgba(0,0,0,.2); }
.envstamps-dr { right: 0; transform-origin: right center; border-top-right-radius: var(--ql-r-3, 16px); border-bottom-right-radius: var(--ql-r-3, 16px); }
.envstamps-logo { position: absolute; top: 36px; left: 36px; width: 28px; height: 28px; color: var(--ql-on-accent, #faf9f6); }
.envstamps-logo i { position: absolute; left: 50%; top: 0; width: 3px; height: 100%; margin-left: -1.5px; border-radius: 2px; background: currentColor; }
.envstamps-lock { position: absolute; top: 50%; transform: translateY(-50%); width: 14px; height: 14px; border: 2px solid color-mix(in srgb, var(--ql-on-accent, #faf9f6) 40%, transparent); border-radius: 50%; }
.envstamps-dl .envstamps-lock { right: 10px; }
.envstamps-dr .envstamps-lock { left: 10px; }
.envstamps-info { position: absolute; bottom: 36px; left: 36px; color: var(--ql-on-accent, #faf9f6); white-space: nowrap; }
.envstamps-it { font-size: var(--ql-t-14, .875rem); font-weight: 700; letter-spacing: .01em; }
.envstamps-is { font-size: var(--ql-t-12, .75rem); opacity: .65; margin-top: 4px; }
.envstamps-st { position: absolute; filter: drop-shadow(0 5px 15px rgba(0,0,0,.18)); cursor: pointer; transition: transform .6s, top .6s, left .6s, right .6s, bottom .6s, width .6s, height .6s cubic-bezier(.34,.02,.16,1); }
.envstamps-first { top: 0; left: 0; width: 200px; height: 300px; z-index: 2; transform: rotate(0deg); transform-origin: bottom left; }
.envstamps-first::before { content: ''; position: absolute; inset: 0; background: var(--ql-surface-1, #faf9f6); z-index: -1; border-radius: 4px; }
.envstamps-fi { position: absolute; inset: 6px; background: var(--ql-surface-1, #faf9f6); z-index: 1; display: flex; flex-direction: column; padding: 10px; }
.envstamps-art { flex: 1; border-radius: 4px; overflow: hidden; }
.envstamps-second { top: auto; left: auto; right: -8px; bottom: 5px; width: 175px; height: 296px; transform: rotate(6deg); transform-origin: bottom left; z-index: -1; border-radius: 4px; }
.envstamps-si { position: absolute; inset: 6px; background: var(--ql-surface-1, #faf9f6); border-radius: 3px; padding: 24px 16px; display: flex; flex-direction: column; justify-content: flex-end; align-items: flex-end; text-align: right; }
.envstamps-title { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-weight: 700; font-size: var(--ql-t-28, 1.75rem); letter-spacing: -.03em; color: var(--ql-text, #111110); line-height: 1.1; }
.envstamps-sub { font-size: var(--ql-t-11, .6875rem); font-weight: 600; text-transform: uppercase; letter-spacing: .14em; color: var(--ql-text-2, #4a4944); margin: 2px 0 10px; }
.envstamps-desc { font-size: var(--ql-t-11, .6875rem); color: var(--ql-text-3, #6d6b64); line-height: 1.45; max-width: 140px; white-space: pre-line; }
.envstamps-scene.sw .envstamps-first { top: auto; left: auto; right: -8px; bottom: 5px; width: 175px; height: 296px; transform: rotate(6deg); z-index: -1; }
.envstamps-scene.sw .envstamps-second { right: 0; bottom: 0; top: 0; left: 0; width: 200px; height: 300px; transform: rotate(0deg); z-index: 2; }
.envstamps-scene.hv:not(.op):not(.cl) .envstamps-dl { transform: rotateY(-135deg); box-shadow: 20px 0 40px rgba(0,0,0,.18); }
.envstamps-scene.hv:not(.op):not(.cl) .envstamps-dr { transform: rotateY(135deg); box-shadow: -20px 0 40px rgba(0,0,0,.18); }
.envstamps-scene.hv:not(.op):not(.cl) .envstamps-content { transform: translateX(-50%) translateY(-70px); transition-delay: .1s; }
.envstamps-scene.hv:not(.op):not(.cl) .envstamps-content .envstamps-second { transform: rotate(11deg) translateX(4px); }
.envstamps-scene.hv:not(.op):not(.cl).sw .envstamps-content .envstamps-first { transform: rotate(11deg) translateX(4px); }
.envstamps-scene.op .envstamps-door, .envstamps-scene.hv .envstamps-door, .envstamps-scene.op .envstamps-pocket { pointer-events: none; }
.envstamps-scene.op .envstamps-content, .envstamps-scene.cl .envstamps-content { transform-origin: 50% 100%; will-change: transform; }
.envstamps-scene.op .envstamps-content { animation: envstamps-fly var(--fly) cubic-bezier(.22,1,.36,1) forwards; }
.envstamps-scene.cl .envstamps-content { animation: envstamps-ret var(--ret) cubic-bezier(.4,0,.2,1) forwards; }
@keyframes envstamps-fly {
  0% { transform: translateX(-50%) translateY(0) translateZ(0) rotateX(0deg); }
  50% { transform: translateX(-50%) translateY(-450px) translateZ(30px) rotateX(-18deg); }
  100% { transform: translateX(-50%) translateY(-50px) translateZ(80px) rotateX(0deg); }
}
@keyframes envstamps-ret {
  0% { transform: translateX(-50%) translateY(-50px) translateZ(80px) rotateX(0deg); }
  50% { transform: translateX(-50%) translateY(-450px) translateZ(30px) rotateX(-18deg); }
  100% { transform: translateX(-50%) translateY(0) translateZ(0) rotateX(0deg); }
}
.envstamps-stack.lth .envstamps-back, .envstamps-stack.lth .envstamps-pocket, .envstamps-stack.lth .envstamps-door { background: ${LEATHER}; background-size: 320px 320px, cover, cover, cover; box-shadow: inset 0 0 40px rgba(0,0,0,.35), inset 0 2px 0 rgba(255,255,255,.06); }
.envstamps-pals { display: flex; flex-direction: column; gap: 8px; align-items: center; }
.envstamps-pal { display: flex; align-items: center; gap: 6px; padding: 2px 14px; background: var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); border-radius: var(--ql-r-pill, 999px); }
.envstamps-pl { font-size: var(--ql-t-11, .6875rem); font-weight: 600; letter-spacing: .12em; text-transform: uppercase; color: var(--ql-text-3, #6d6b64); width: 52px; }
.envstamps-sw { width: 44px; height: 44px; display: grid; place-items: center; }
.envstamps-sw i { width: 24px; height: 24px; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)); transition: transform var(--ql-m-fast, 160ms); }
.envstamps-sw:hover i { transform: scale(1.12); }
.envstamps-sw.on i { box-shadow: 0 0 0 2px var(--ql-surface-1, #faf9f6), 0 0 0 4px var(--ql-text, #111110); }
@media (prefers-reduced-motion: reduce) {
  .envstamps-scene.op .envstamps-content, .envstamps-scene.cl .envstamps-content { animation-duration: 1ms; }
  .envstamps-root * { transition-duration: 1ms !important; }
}
`;

type SceneState = { open: boolean; closing: boolean; swapped: boolean; hover: boolean };
const S0: SceneState = { open: false, closing: false, swapped: false, hover: false };

export default function EnvelopeStamps({
  envelopes = DEMO,
  palette = PALETTE,
  initialVersion = "v2",
  initialTexture = "solid",
  initialOpen = false,
  labels,
  flyMs = 1000,
  returnMs = 800,
  height = "100dvh",
  onOpen, onSwap, onVersionChange, onTextureChange, onColorChange,
  className,
  style,
}: EnvelopeStampsProps) {
  const L = { v1: "Single", v2: "Stacked", solid: "Solid", leather: "Leather", env1: "Env 1", env2: "Env 2", ...labels };
  const [version, setVersion] = useState(initialVersion);
  const [texture, setTexture] = useState(initialTexture);
  const [cols, setCols] = useState<string[]>([envelopes[0].color, envelopes[1].color]);
  const [sc, setSc] = useState<SceneState[]>([S0, initialOpen ? { ...S0, open: true } : S0]);
  const [zoom, setZoom] = useState(1);
  const stageRef = useRef<HTMLDivElement>(null);
  const busy = useRef([false, false]);
  const timers = useRef<number[]>([]);
  const scRef = useRef(sc); scRef.current = sc;

  const patch = (i: number, p: Partial<SceneState>) => setSc((s) => s.map((x, k) => (k === i ? { ...x, ...p } : x)));

  const clickScene = (i: number) => {
    if (busy.current[i]) return;
    busy.current[i] = true;
    if (scRef.current[i].open) {
      patch(i, { open: false, closing: true });
      onOpen?.(i, false);
      timers.current.push(window.setTimeout(() => { patch(i, { closing: false }); busy.current[i] = false; }, returnMs));
    } else {
      patch(i, { open: true });
      onOpen?.(i, true);
      timers.current.push(window.setTimeout(() => { busy.current[i] = false; }, flyMs));
    }
  };
  const swap = (i: number) => {
    const next = !scRef.current[i].swapped;
    patch(i, { swapped: next });
    onSwap?.(i, next);
  };
  const pickVersion = (v: "v1" | "v2") => { setVersion(v); onVersionChange?.(v); };
  const pickTexture = (t: "solid" | "leather") => { setTexture(t); onTextureChange?.(t); };
  const pickColor = (i: number, c: string) => { setCols((s) => s.map((x, k) => (k === i ? c : x))); onColorChange?.(i, c); };

  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const fit = () => setZoom(Math.min(1.15, el.clientWidth / DW, el.clientHeight / DH));
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const vars = { "--fly": flyMs + "ms", "--ret": returnMs + "ms" } as CSSProperties;

  const scene = (i: number) => {
    const e = envelopes[i], s = sc[i];
    const key = (ev: KeyboardEvent) => { if (ev.target === ev.currentTarget && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); clickScene(i); } };
    return (
      <div key={i}
        className={`envstamps-scene s${i}${s.hover ? " hv" : ""}${s.open ? " op" : ""}${s.closing ? " cl" : ""}${s.swapped ? " sw" : ""}`}
        style={{ "--env-color": cols[i] } as CSSProperties}
        role="button" tabIndex={0} aria-pressed={s.open} aria-label={`${e.infoTitle} ${e.infoSub}: ${s.open ? "put stamps back" : "take stamps out"}`}
        onPointerEnter={(ev) => { if (ev.pointerType === "mouse") patch(i, { hover: true }); }}
        onPointerLeave={(ev) => { if (ev.pointerType === "mouse") patch(i, { hover: false }); }}
        onFocus={(ev) => { if (ev.target === ev.currentTarget) patch(i, { hover: true }); }}
        onBlur={(ev) => { if (ev.target === ev.currentTarget) patch(i, { hover: false }); }}
        onKeyDown={key}
        onClick={() => clickScene(i)}>
        <div className="envstamps-env">
          <div className="envstamps-back" />
          <div className="envstamps-content">
            <div className="envstamps-st envstamps-first"><div className="envstamps-fi"><div className="envstamps-art"><Art seed={e.art} /></div></div></div>
            <div className="envstamps-st envstamps-second" role="button" tabIndex={0} aria-label={`Swap stamps for ${e.title}`}
              onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); swap(i); } }}
              onClick={(ev) => { ev.stopPropagation(); swap(i); }}>
              <div className="envstamps-si">
                <div className="envstamps-title">{e.title}</div>
                <div className="envstamps-sub">{e.subtitle}</div>
                <div className="envstamps-desc">{e.desc}</div>
              </div>
            </div>
          </div>
          <div className="envstamps-pocket" />
          <div className="envstamps-door envstamps-dl">
            <div className="envstamps-logo">{[0, 30, 60, 90, 120, 150].map((a) => <i key={a} style={{ transform: `rotate(${a}deg)` }} />)}</div>
            <div className="envstamps-lock" />
            <div className="envstamps-info"><div className="envstamps-it">{e.infoTitle}</div><div className="envstamps-is">{e.infoSub}</div></div>
          </div>
          <div className="envstamps-door envstamps-dr"><div className="envstamps-lock" /></div>
        </div>
      </div>
    );
  };

  const pal = (i: number) => (
    <div className="envstamps-pal" key={i} style={version === "v1" && i === 0 ? { display: "none" } : undefined}>
      <span className="envstamps-pl">{i === 0 ? L.env1 : L.env2}</span>
      {palette.map((p) => (
        <button key={p.color} type="button" aria-label={`${i === 0 ? L.env1 : L.env2}: ${p.name}`} aria-pressed={cols[i] === p.color}
          className={"envstamps-sw" + (cols[i] === p.color ? " on" : "")} style={{ "--c": p.color } as CSSProperties}
          onClick={() => pickColor(i, p.color)}><i /></button>
      ))}
    </div>
  );

  return (
    <div className={"envstamps-root" + (className ? " " + className : "")} style={{ ...vars, height, ...style }}>
      <style>{CSS}</style>
      <div ref={stageRef} className="envstamps-stage">
        <div className="envstamps-fit" style={{ zoom } as CSSProperties}>
          <div className="envstamps-bar">
            <div className="envstamps-tg">
              <button type="button" aria-pressed={version === "v1"} className={"envstamps-vb" + (version === "v1" ? " on" : "")} onClick={() => pickVersion("v1")}>{L.v1}</button>
              <button type="button" aria-pressed={version === "v2"} className={"envstamps-vb" + (version === "v2" ? " on" : "")} onClick={() => pickVersion("v2")}>{L.v2}</button>
            </div>
            <div className="envstamps-tg">
              <button type="button" aria-pressed={texture === "solid"} className={"envstamps-vb" + (texture === "solid" ? " on" : "")} onClick={() => pickTexture("solid")}>{L.solid}</button>
              <button type="button" aria-pressed={texture === "leather"} className={"envstamps-vb" + (texture === "leather" ? " on" : "")} onClick={() => pickTexture("leather")}>{L.leather}</button>
            </div>
          </div>
          <div className={"envstamps-stack" + (version === "v1" ? " v1" : "") + (texture === "leather" ? " lth" : "")}>{scene(0)}{scene(1)}</div>
          <div className="envstamps-pals">{pal(0)}{pal(1)}</div>
        </div>
      </div>
    </div>
  );
}

export function Demo() {
  return <EnvelopeStamps height="100vh" initialOpen />;
}
