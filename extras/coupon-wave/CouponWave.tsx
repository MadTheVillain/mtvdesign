"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * CouponWave - an order card with a discount code field. When a code works, the Apply button opens into the applied
 * code and a soft liquid wave leaves it, crosses the card and lets it go clean again. React 18/19, no dependencies.
 *
 *  Flow: type a code, Apply (or Enter), a small spinner while it is checked, the button opens until it is the field,
 *    the wave runs, each word is pushed away from the button as the front reaches it, "You save" unfolds, the total
 *    rolls to the new price. The cross removes the code and rolls the total back.
 *  Wrong code: a short shake, a red field and one clear line. No wave.
 *  Checking codes: `codes` for fixed ones, or `onApply` for your server (return a discount, null, or an error message).
 *    Always check the code again on your server when you charge: what the browser says is only for show.
 *  Wave: one WebGL shader inside the card. Its canvas exists only while it runs. With no WebGL, or for people who ask
 *    for reduced motion, everything works without it. Its colors are mixed from the --ql-* tokens (ink on ivory).
 *  Autoplay (demo): it types a code, applies it, shows the wave, removes it and starts again. A click or key stops it
 *    at once; it starts again after `idleDelay` ms of quiet. It calls none of your callbacks. Off in your app.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

export type CouponItem = { name: string; price: number };
/** percent: 25 = 25% off. amount: 10 = 10 off, in your currency. label replaces the "25% off" text. */
export type Discount = { percent?: number; amount?: number; label?: string };
export type CouponTotals = { code: string | null; subtotal: number; saved: number; total: number };
export type CouponLabels = {
  field: string; apply: string; save: string; total: string; pay: string; remove: string;
  invalid: string; failed: string; percentOff: string; amountOff: string;
};
export type CouponWaveProps = {
  items?: CouponItem[];
  currency?: string;                     // "USD"
  locale?: string;                       // "en-US"
  codes?: Record<string, Discount>;      // codes checked in the browser
  /** Your own check. Return a discount, null for a wrong code, or a string to show as the error. Replaces `codes`. */
  onApply?: (code: string) => Promise<Discount | string | null> | Discount | string | null;
  onApplied?: (totals: CouponTotals) => void;
  onRemove?: (totals: CouponTotals) => void;
  onPay?: (totals: CouponTotals) => void;
  showPay?: boolean;
  uppercase?: boolean;                   // codes are typed in capitals (true)
  defaultCode?: string;                  // a code from `codes` that starts applied, with no wave
  waveSpeed?: number;                    // 1
  waveStrength?: number;                 // 0 to 1.3 (1)
  width?: number;                        // card width in px (440)
  sound?: boolean;                       // tiny sounds made in code, only on what a person does (false)
  volume?: number;                       // 0 to 1 (0.8)
  autoplay?: boolean;
  idleDelay?: number;                    // ms of quiet before the demo starts again (6000)
  labels?: Partial<CouponLabels>;
  backdrop?: boolean;                    // paint the page color around the card (false)
  className?: string;
  style?: CSSProperties;
};

const LABELS: CouponLabels = {
  field: "Discount code", apply: "Apply", save: "You save", total: "Total", pay: "Pay now", remove: "Remove code",
  invalid: "This code isn’t valid. Check the spelling.", failed: "We couldn’t check this code. Try again.",
  percentOff: "{value}% off", amountOff: "{value} off",
};
const ITEMS: CouponItem[] = [{ name: "Desk lamp", price: 180 }, { name: "Walnut tray", price: 40 }];
const CODES: Record<string, Discount> = { WINTER25: { percent: 25 }, SAVE10: { percent: 10 } };
const round = (v: number) => Math.round(v * 100) / 100;
const savedBy = (d: Discount | null, sub: number) => !d ? 0 : round(Math.max(0, Math.min(sub, d.amount ?? (sub * (d.percent ?? 0)) / 100)));
const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------------------------------------------------------------- colors from tokens */
let probe: CanvasRenderingContext2D | null = null;
function rgbOf(color: string): number[] {
  if (!probe) { const c = document.createElement("canvas"); c.width = c.height = 1; probe = c.getContext("2d", { willReadFrequently: true }); }
  if (!probe) return [17, 17, 16];
  probe.clearRect(0, 0, 1, 1); probe.fillStyle = "#000"; probe.fillStyle = color; probe.fillRect(0, 0, 1, 1);
  const d = probe.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
}
const mixRgb = (a: number[], b: number[], t: number) => a.map((v, i) => (v + (b[i] - v) * t) / 255);
/** six wave colors, mixed from the ink and surface tokens; dark themes use a dimmer set because the wave is added with "screen" */
function waveColors(el: HTMLElement) {
  const cs = getComputedStyle(el);
  const ink = rgbOf(cs.getPropertyValue("--ql-text").trim() || "#111110");
  const sur = rgbOf(cs.getPropertyValue("--ql-surface-1").trim() || "#faf9f6");
  const dark = (sur[0] * 299 + sur[1] * 587 + sur[2] * 114) / 1000 < 128;
  const ts = dark ? [0.55, 0.85, 0.7, 0.95, 0.6, 0.8] : [0.5, 0.78, 0.62, 0.88, 0.45, 0.7];
  return { dark, colors: ts.map((t) => (dark ? mixRgb(sur, ink, 1 - t * 0.55) : mixRgb(ink, sur, t))) };
}

/* ---------------------------------------------------------------- the wave */
const SPAN = 2400, REACH = 1080;                                                 // ms, px: how far the front goes
const reachedAt = (d: number) => SPAN * (1 - Math.pow(1 - Math.min(d / REACH, 1), 1 / 1.5));   // when it passes a point
const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FRAG = `precision highp float;uniform vec2 R,O;uniform float T,D,K,S;uniform vec3 C[6];
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
vec3 pal(float v){v=fract(v)*6.;vec3 o=mix(C[0],C[1],smoothstep(0.,1.,v));o=mix(o,C[2],smoothstep(1.,2.,v));o=mix(o,C[3],smoothstep(2.,3.,v));o=mix(o,C[4],smoothstep(3.,4.,v));o=mix(o,C[5],smoothstep(4.,5.,v));return mix(o,C[0],smoothstep(5.,6.,v));}
void main(){vec2 p=vec2(gl_FragCoord.x,R.y*K-gl_FragCoord.y)/K;
 vec2 w=p/170.;float a=n(w+T*.55),e=n(w*1.5+a*1.6-T*.45);
 float d=length(p-O)+(e-.5)*64.;
 float r=(1.-pow(1.-min(T/2.4,1.),1.5))*1080.;
 float x=(r-d)/300.;
 float ring=sin(x*21.+a*3.)*exp(-max(x,0.)*2.4)*smoothstep(0.,.08,x);
 float I=smoothstep(0.,.13,x)*(1.-smoothstep(.45,1.45,x));
 vec3 col=pal(.80-x*.72+a*.16+ring*.075);
 float rim=smoothstep(0.,.05,x)*(1.-smoothstep(.05,.2,x)),hi=max(ring,0.);
 col=mix(col,col*col,rim*.35*(1.-D));
 col+=D*hi*.12;
 float A=I*mix(.74,.78,D)*(1.-hi*.5*(1.-D))+rim*.12;
 vec2 q=abs(p-R*.5)-R*.5+24.;float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-24.;
 A=clamp(A*S,0.,1.)*smoothstep(0.,-18.,sd);
 gl_FragColor=vec4(min(col,1.)*A,A);}`;
type Wave = { run: (o: { x: number; y: number; dark: boolean; colors: number[][]; speed: number; strength: number }) => void; end: (fade?: boolean) => void };
/** Makes a canvas and its shader. Made when a check starts (so the wave starts on time), gone when the wave ends. */
function makeWave(host: HTMLElement): Wave | null {
  const cv = document.createElement("canvas");
  const gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return null;
  const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const p = gl.createProgram()!; gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p);
  const lose = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { lose(); return null; }
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const l = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  const u = (k: string) => gl.getUniformLocation(p, k), uR = u("R"), uT = u("T"), uK = u("K");
  host.appendChild(cv); let raf = 0, over = false;
  const drop = () => { if (cv.parentNode) cv.remove(); lose(); };
  const end = (fade = false) => {
    if (over) return; over = true; cancelAnimationFrame(raf);
    if (fade && cv.animate) { const a = cv.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }); a.onfinish = drop; a.oncancel = drop; } else drop();
  };
  cv.addEventListener("webglcontextlost", () => end());
  return {
    end,
    run({ x, y, dark, colors, speed, strength }) {
      gl.uniform2f(u("O"), x, y); gl.uniform1f(u("D"), dark ? 1 : 0); gl.uniform1f(u("S"), strength);
      gl.uniform3fv(u("C"), new Float32Array(Array.from({ length: 6 }, (_, i) => colors[i % colors.length]).flat()));
      const t0 = performance.now();
      const frame = (now: number) => {
        const t = Math.max(0, (now - t0) / 1000) * speed; if (t > 2.5) return end();
        const k = Math.min(devicePixelRatio || 1, 2), w = host.clientWidth, hh = host.clientHeight;
        if (cv.width !== Math.round(w * k) || cv.height !== Math.round(hh * k)) { cv.width = Math.round(w * k); cv.height = Math.round(hh * k); gl.viewport(0, 0, cv.width, cv.height); }
        gl.uniform2f(uR, w, hh); gl.uniform1f(uT, t); gl.uniform1f(uK, k); gl.drawArrays(gl.TRIANGLES, 0, 3);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    },
  };
}

/* ---------------------------------------------------------------- sounds, made in code */
let AC: AudioContext | null = null;
function note(f: number, at: number, v: number, dur: number, type: OscillatorType = "sine") {
  try {
    AC = AC || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); if (AC.state === "suspended") AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + at; o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + 0.05);
  } catch { /* no audio here */ }
}
const SOUND = {
  win: (v: number) => [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { note(f, i * 0.065, 0.06 * v, 0.7); note(f * 2, i * 0.065 + 0.02, 0.017 * v, 0.5); }),
  no: (v: number) => { note(220, 0, 0.075 * v, 0.12, "triangle"); note(185, 0.09, 0.075 * v, 0.16, "triangle"); },
  tick: (v: number) => note(1500, 0, 0.038 * v, 0.05, "triangle"),
  remove: (v: number) => { note(740, 0, 0.045 * v, 0.1); note(520, 0.05, 0.045 * v, 0.14); },
};

/* ---------------------------------------------------------------- the rolling total */
function Rolling({ text }: { text: string }) {
  const c = [...text]; let d = 0;
  return (
    <span className="cpw-sum"><span className="cpw-sr">{text}</span><span aria-hidden="true" className="cpw-digits">
      {c.map((x, i) => {
        const key = c.length - i;                                                 // keyed from the right, so cents stay cents
        return /[0-9]/.test(x)
          ? <span key={"d" + key} className="cpw-roll"><span style={{ transform: `translateY(${-Number(x) * 1.1}em)`, transitionDelay: `${d++ * 40}ms` }}>{"0123456789".split("").map((k) => <i key={k}>{k}</i>)}</span></span>
          : <span key={"s" + key}>{x}</span>;
      })}
    </span></span>
  );
}

/* ================================================================ component */
export default function CouponWave({
  items = ITEMS, currency = "USD", locale = "en-US", codes = CODES, onApply, onApplied, onRemove, onPay, showPay = true, uppercase = true,
  defaultCode, waveSpeed = 1, waveStrength = 1, width = 440, sound = false, volume = 0.8,
  autoplay = false, idleDelay = 6000, labels, backdrop = false, className, style,
}: CouponWaveProps = {}) {
  const L = { ...LABELS, ...labels };
  const root = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null), field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null), host = useRef<HTMLDivElement>(null);
  const start = defaultCode && codes[defaultCode] ? { code: defaultCode, d: codes[defaultCode] } : null;
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "checking" | "error" | "applied">(start ? "applied" : "idle");
  const [error, setError] = useState(L.invalid);
  const [deal, setDeal] = useState<{ code: string; d: Discount } | null>(start);   // stays while its row folds away
  const [showSave, setShowSave] = useState(!!start);
  const [lowered, setLowered] = useState(!!start);                                  // the total shows the new price
  const [say, setSay] = useState("");

  const fmt = useMemo(() => { const f = new Intl.NumberFormat(locale, { style: "currency", currency }); return (v: number) => f.format(v); }, [locale, currency]);
  const subtotal = round(items.reduce((s, i) => s + i.price, 0));
  const saved = savedBy(deal?.d ?? null, subtotal);
  const off = (d: Discount) => d.label ?? (d.amount != null ? L.amountOff.replace("{value}", fmt(d.amount)) : L.percentOff.replace("{value}", String(d.percent ?? 0)));
  const totals = (c: string | null, s: number): CouponTotals => ({ code: c, subtotal, saved: s, total: round(subtotal - s) });

  const wave = useRef<Wave | null>(null), timers = useRef<number[]>([]), run = useRef(0);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const stopAll = useCallback((fade = false) => { run.current++; timers.current.forEach(clearTimeout); timers.current = []; wave.current?.end(fade); wave.current = null; }, []);
  useEffect(() => () => stopAll(), [stopAll]);
  const hear = (k: keyof typeof SOUND) => { if (sound && volume > 0) SOUND[k](volume); };

  /* ---- the moment it works ---- */
  const ripple = () => {
    const c = card.current, f = field.current, h = host.current; if (!c || !f || !h || reduced()) return;
    const hb = h.getBoundingClientRect(), fb = f.getBoundingClientRect(), k = hb.width / (h.clientWidth || 1) || 1, speed = Math.max(0.2, waveSpeed);
    const ox = (fb.right - hb.left) / k - 47, oy = (fb.top + fb.height / 2 - hb.top) / k;
    const pal = waveColors(h);
    h.style.mixBlendMode = pal.dark ? "screen" : "multiply";
    wave.current?.run({ x: ox, y: oy, dark: pal.dark, colors: pal.colors, speed, strength: waveStrength });
    if (!c.animate) return;
    c.animate([{ transform: "scale(1)" }, { transform: "scale(.988)", offset: 0.22 }, { transform: "scale(1)" }], { duration: 620, easing: "cubic-bezier(.3,.7,.3,1)" });
    c.querySelectorAll<HTMLElement>("[data-w] > *").forEach((m) => {
      const b = m.getBoundingClientRect(), dx = (b.left + b.width / 2 - hb.left) / k - ox, dy = (b.top + b.height / 2 - hb.top) / k - oy, d = Math.hypot(dx, dy) || 1, x = dx / d, y = dy / d;
      const at = (push: number, s: number) => ({ transform: `translate(${x * push}px,${y * push}px)`, textShadow: `${-x * s}px ${-y * s}px 0 color-mix(in srgb, currentColor ${Math.round(s * 14)}%, transparent),${x * s}px ${y * s}px 0 color-mix(in srgb, currentColor ${Math.round(s * 14)}%, transparent)` });
      m.animate([{ ...at(0, 0), easing: "cubic-bezier(.2,.8,.3,1)" }, { ...at(6, 1.6), offset: 0.28, easing: "cubic-bezier(.4,0,.3,1)" }, { ...at(-1.5, 0.3), offset: 0.66, easing: "ease-in-out" }, at(0, 0)], { duration: 820, delay: reachedAt(d) / speed });
    });
    c.querySelector(".cpw-glint")?.animate([{ transform: "translateX(100%)" }, { transform: "translateX(-100%)" }], { duration: 900, delay: reachedAt(90) / speed, easing: "cubic-bezier(.4,0,.3,1)" });
  };
  const ready = () => { wave.current?.end(); wave.current = host.current && !reduced() ? makeWave(host.current) : null; };
  const win = (c: string, d: Discount, person: boolean) => {
    const s = savedBy(d, subtotal), t = totals(c, s);
    setDeal({ code: c, d }); setStatus("applied"); ripple();
    later(() => setShowSave(true), 140); later(() => setLowered(true), 300);
    if (!person) return;
    hear("win"); card.current?.focus({ preventScroll: true });
    setSay(`${c}: ${L.save} ${fmt(s)}. ${L.total} ${fmt(t.total)}.`); onApplied?.(t);
  };
  const lose = (msg: string) => {
    wave.current?.end(); wave.current = null; setError(msg); setStatus("error"); hear("no");
    if (!reduced()) field.current?.animate?.([0, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 360, easing: "ease-out" });
    later(() => { input.current?.focus({ preventScroll: true }); input.current?.select(); }, 0);
  };
  const submit = async () => {
    const c = code.trim(); if (!c || status === "checking" || status === "applied") return;
    stopAll(); const mine = run.current; hear("tick"); setStatus("checking"); ready();
    const t0 = performance.now(); let r: Discount | string | null = null, broke = false;
    try { r = onApply ? await onApply(c) : codes[c] ?? null; } catch { broke = true; }
    await new Promise((res) => setTimeout(res, Math.max(0, 550 - (performance.now() - t0))));   // never a flash of a spinner
    if (mine !== run.current) return;
    if (broke) lose(L.failed); else if (typeof r === "string") lose(r); else if (!r) lose(L.invalid); else win(c, r, true);
  };
  const clear = (person: boolean) => {
    const had = deal?.code ?? null; stopAll(true); setStatus("idle"); setCode(""); setShowSave(false); setLowered(false);
    if (!person) return;
    hear("remove"); setSay(""); if (had) onRemove?.(totals(null, 0)); later(() => input.current?.focus({ preventScroll: true }), 60);
  };
  const type = (v: string) => { const t = v.replace(/\s/g, ""); setCode(uppercase ? t.toUpperCase() : t); if (status === "error") setStatus("idle"); };

  /* ---- autoplay: a silent tour while nobody touches it ---- */
  const api = useRef({ win, clear, ready }); api.current = { win, clear, ready };
  const demo = Object.keys(codes)[0], demoDeal = demo ? codes[demo] : undefined;
  useEffect(() => {
    const el = root.current; if (!autoplay || !demo || !demoDeal || !el || reduced()) return;
    let turn = 0, stage: "" | "typing" | "checking" | "applied" = "", wait = 0, seen = true, first = !!start;
    const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const tour = async () => {
      const mine = ++turn, on = () => mine === turn;
      while (on()) {
        if (document.hidden || !seen) { await sleep(500); continue; }
        if (first) { first = false; await sleep(5200); if (!on()) return; continue; }   // a card that starts applied rests first
        api.current.clear(false); stage = "typing"; await sleep(900);
        for (let i = 1; i <= demo.length && on(); i++) { setCode(demo.slice(0, i)); await sleep(95); }
        await sleep(420); if (!on()) return;
        stage = "checking"; setStatus("checking"); api.current.ready(); await sleep(650); if (!on()) return;
        stage = "applied"; api.current.win(demo, demoDeal, false); await sleep(5200);
      }
    };
    const again = () => { clearTimeout(wait); wait = window.setTimeout(() => (el.contains(document.activeElement) && document.activeElement === input.current ? again() : tour()), Math.max(1000, idleDelay)); };
    const touch = (e: Event) => {
      if (stage === "typing" || stage === "checking") {
        stopAll(); setStatus("idle"); setCode(e.target === input.current ? "" : demo);   // their own typing, or a code ready to apply
      }
      turn++; stage = ""; first = false; again();
    };
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(([x]) => { seen = x.isIntersecting; }) : null; io?.observe(el);
    el.addEventListener("pointerdown", touch, true); el.addEventListener("keydown", touch, true);
    wait = window.setTimeout(tour, 700);
    return () => {
      turn++; clearTimeout(wait); io?.disconnect(); el.removeEventListener("pointerdown", touch, true); el.removeEventListener("keydown", touch, true);
      if (stage) api.current.clear(false);
    };
    // the tour reads everything else through `api`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, idleDelay, demo, stopAll]);

  const applied = status === "applied", busy = status === "checking";
  return (
    <div ref={root} className={"cpw" + (backdrop ? " cpw-page" : "") + (className ? " " + className : "")}
      style={{ ["--cpw-w" as string]: `${width}px`, ...style }}>
      <style>{CSS}</style>
      <div ref={card} className="cpw-card" tabIndex={-1}>
        {items.map((it, i) => <div className="cpw-row cpw-item" data-w key={i}><span>{it.name}</span><span>{fmt(it.price)}</span></div>)}

        <div ref={field} role="group" aria-label={L.field} aria-busy={busy}
          className={"cpw-field" + (code ? "" : " cpw-empty") + (busy ? " cpw-wait" : "") + (applied ? " cpw-ok" : "") + (status === "error" ? " cpw-bad" : "")}>
          <label>
            <input ref={input} value={code} readOnly={busy} autoComplete="off" autoCorrect="off" autoCapitalize={uppercase ? "characters" : "none"} spellCheck={false} enterKeyHint="go"
              aria-invalid={status === "error"} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } }} />
            <span className="cpw-label">{L.field}</span>
          </label>
          <span className="cpw-shape" />
          <button type="button" className="cpw-apply" disabled={!code || applied} onClick={submit}>{L.apply}</button>
          <span className="cpw-spin" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <i key={i} style={{ transform: `rotate(${i * 45}deg)`, animationDelay: `${-0.8 + i * 0.1}s` }} />)}</span>
          <div className="cpw-done">
            <svg className="cpw-tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" /></svg>
            <b>{deal?.code}</b><em>{deal ? off(deal.d) : ""}</em>
            <button type="button" aria-label={L.remove} onClick={() => clear(true)}><span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg></span></button>
          </div>
        </div>
        <div className={"cpw-fold" + (status === "error" ? " cpw-on" : "")}><div><div className="cpw-err" role="alert">{status === "error" ? error : "\u00a0"}</div></div></div>
        <div className={"cpw-fold" + (showSave ? " cpw-on" : "")}><div><div className="cpw-row cpw-save" data-w><span>{L.save}</span><span>−{fmt(saved)}</span></div></div></div>

        <div className="cpw-row cpw-total" data-w><span>{L.total}</span><Rolling text={fmt(lowered ? round(subtotal - saved) : subtotal)} /></div>
        {showPay && <button type="button" className="cpw-pay" onClick={() => { hear("tick"); onPay?.(totals(applied && deal ? deal.code : null, applied ? saved : 0)); }}>{L.pay}<span className="cpw-glint" aria-hidden="true" /></button>}
        <div ref={host} className="cpw-wave" aria-hidden="true" />
        <div className="cpw-sr" aria-live="polite">{say}</div>
      </div>
    </div>
  );
}

export function Demo() {
  return <CouponWave autoplay defaultCode="WINTER25" width={580} backdrop />;
}

const CSS = `
.cpw, .cpw *, .cpw *::before, .cpw *::after { box-sizing: border-box; }
.cpw button, .cpw input { font: inherit; color: inherit; letter-spacing: inherit; line-height: inherit; border: 0; background: none; padding: 0; margin: 0; outline: 0; border-radius: 0; box-shadow: none; appearance: none; }
.cpw button { cursor: pointer; touch-action: manipulation; }
.cpw svg, .cpw canvas { display: block; max-width: none; }
.cpw i, .cpw em { font-style: normal; } .cpw b { font-weight: 500; }

.cpw { --card: var(--ql-surface-1, #faf9f6); --ink: var(--ql-text, #111110); --muted: var(--ql-text-3, #6d6b64); --line: var(--ql-hairline, rgba(17,17,16,.1)); --line2: var(--ql-hairline-strong, rgba(17,17,16,.22));
  --fill: var(--ql-surface-2, #eeede8); --btn: var(--ql-surface-3, #e5e3dc); --btnh: color-mix(in srgb, var(--btn) 90%, var(--ink)); --btnp: color-mix(in srgb, var(--btn) 80%, var(--ink));
  --bad: var(--ql-down, #b3261e); --badbg: var(--ql-down-wash, rgba(179,38,30,.08)); --good: var(--ql-up, #0b6e4d); --focus: var(--ql-focus, #2a4bd7);
  --t1: var(--ql-m-fast, 160ms); --t2: var(--ql-m-move, 400ms); --open: cubic-bezier(.32,.08,.24,1); --expand: cubic-bezier(.52,.16,.24,1);
  position: relative; width: 100%; max-width: calc(var(--cpw-w) + 8px); color: var(--ink); font: 400 var(--ql-t-16, 1rem)/1.47 var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); letter-spacing: -.02em; -webkit-font-smoothing: antialiased; text-align: left; }
.cpw.cpw-page { max-width: none; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 32px 16px; background: var(--ql-bg, #f3f2ee); }
.cpw .cpw-card { position: relative; isolation: isolate; overflow: hidden; width: 100%; max-width: var(--cpw-w); margin: 0 auto; padding: 36px; outline: 0; background: var(--card); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
.cpw .cpw-wave { position: absolute; inset: 0; pointer-events: none; z-index: 3; }
.cpw .cpw-wave canvas { width: 100%; height: 100%; }
.cpw .cpw-row { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; font-variant-numeric: tabular-nums; }
.cpw .cpw-row > span:first-child { min-width: 0; overflow-wrap: anywhere; }
.cpw .cpw-item + .cpw-item { margin-top: 8px; } .cpw .cpw-item > span:first-child { color: var(--muted); }
.cpw .cpw-save > span:first-child { color: var(--muted); } .cpw .cpw-save > span:last-child { color: var(--good); }

/* field */
.cpw .cpw-field { position: relative; height: 56px; margin-top: 24px; border: 1px solid var(--line2); border-radius: var(--ql-r-3, 16px); transition: border-color var(--t1) linear, background-color var(--t1) linear; }
.cpw .cpw-field:not(.cpw-ok):has(input:focus-visible) { outline: 2px solid var(--focus); outline-offset: 2px; }
.cpw .cpw-field.cpw-bad { border-color: var(--bad); background: var(--badbg); }
.cpw .cpw-field label { position: absolute; inset: 0; display: block; margin: 0; cursor: text; }
.cpw .cpw-field input { width: 100%; height: 100%; padding: 18px 104px 4px 18px; }
.cpw .cpw-label { position: absolute; left: 18px; top: 0; line-height: 54px; color: var(--muted); pointer-events: none; transform-origin: left center; transition: transform var(--t1) ease-in; }
.cpw .cpw-field input:focus ~ .cpw-label, .cpw .cpw-field:not(.cpw-empty) .cpw-label { transform: translateY(-12px) scale(.706); }
/* the button and the applied code are one shape: the button opens until it is the field */
.cpw .cpw-shape { position: absolute; inset: -1px; border-radius: var(--ql-r-3, 16px); background: var(--btn); clip-path: inset(6px 6px 6px calc(100% - 88px) round var(--ql-r-pill, 999px)); transition: clip-path calc(var(--t2) * 1.4) var(--expand), background-color var(--t1) linear; pointer-events: none; }
.cpw .cpw-apply { position: absolute; right: 0; top: 0; bottom: 0; width: 93px; font-weight: 500; transition: opacity var(--t1) linear; }
.cpw .cpw-apply:disabled { cursor: default; opacity: .5; }
.cpw .cpw-apply:focus-visible, .cpw .cpw-done button:focus-visible, .cpw .cpw-pay:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; border-radius: var(--ql-r-pill, 999px); }
.cpw .cpw-field:has(.cpw-apply:active:not(:disabled)) .cpw-shape { background: var(--btnp); }
.cpw .cpw-spin { position: absolute; right: 35px; top: 17px; width: 20px; height: 20px; opacity: 0; pointer-events: none; }
.cpw .cpw-spin i { position: absolute; left: 9px; top: 0; width: 2px; height: 6px; border-radius: 1px; background: var(--ink); transform-origin: 1px 10px; opacity: .15; animation: cpw-sp .8s linear infinite paused; }
@keyframes cpw-sp { 0% { opacity: .9 } 100% { opacity: .15 } }
.cpw .cpw-wait .cpw-apply { opacity: 0; } .cpw .cpw-wait .cpw-spin { opacity: 1; } .cpw .cpw-wait .cpw-spin i { animation-play-state: running; }
.cpw .cpw-done { position: absolute; inset: 0; display: flex; align-items: center; gap: 8px; padding: 0 6px 0 18px; opacity: 0; visibility: hidden; }
.cpw .cpw-done svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
.cpw .cpw-tick { color: var(--good); }
.cpw .cpw-tick path { stroke-dasharray: 14; stroke-dashoffset: 14; }
.cpw .cpw-done b { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cpw .cpw-done em { color: var(--muted); white-space: nowrap; }
.cpw .cpw-done button { margin-left: auto; width: 44px; height: 44px; display: grid; place-items: center; color: var(--muted); flex: none; }
.cpw .cpw-done button span { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; transition: background-color var(--t1) linear; } .cpw .cpw-done button svg { width: 14px; height: 14px; }
.cpw .cpw-field.cpw-ok { border-color: transparent; }
.cpw .cpw-ok .cpw-shape { clip-path: inset(0 0 0 0 round var(--ql-r-3, 16px)); background: var(--fill); transition: clip-path calc(var(--t2) * 1.4) var(--expand), background-color var(--t2) linear var(--t1); }
.cpw .cpw-ok label, .cpw .cpw-ok .cpw-apply, .cpw .cpw-ok .cpw-spin { opacity: 0; visibility: hidden; }
.cpw .cpw-ok .cpw-done { opacity: 1; visibility: visible; transition: opacity calc(var(--t2) * .9) var(--open) calc(var(--t2) * .6); }
.cpw .cpw-ok .cpw-tick path { stroke-dashoffset: 0; transition: stroke-dashoffset calc(var(--t2) * .9) var(--open) var(--t2); }

/* rows that unfold */
.cpw .cpw-fold { display: grid; grid-template-rows: 0fr; opacity: 0; visibility: hidden; transition: grid-template-rows var(--t2) var(--open), opacity calc(var(--t2) * .5) linear, visibility 0s var(--t2); }
.cpw .cpw-fold.cpw-on { grid-template-rows: 1fr; opacity: 1; visibility: visible; transition: grid-template-rows var(--t2) var(--open), opacity calc(var(--t2) * .75) linear calc(var(--t2) * .2); }
.cpw .cpw-fold > div { overflow: hidden; min-height: 0; margin: 0 -10px; padding: 0 10px; }
.cpw .cpw-err { color: var(--bad); font-size: var(--ql-t-14, .875rem); line-height: 1.43; padding: 8px 0 0 18px; } .cpw .cpw-save { padding-top: 20px; }
.cpw .cpw-total { margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--line); align-items: center; }
.cpw .cpw-sum { position: relative; font: 600 var(--ql-t-40, 2.5rem)/1.1 var(--ql-font-display, Inter, sans-serif); letter-spacing: -.035em; white-space: nowrap; }
.cpw .cpw-digits { display: inline-flex; }
.cpw .cpw-roll { display: inline-block; overflow: hidden; height: 1.1em; } .cpw .cpw-roll > span { display: block; transition: transform calc(var(--t2) * 2.25) cubic-bezier(.2,.9,.25,1); } .cpw .cpw-roll i { display: block; height: 1.1em; text-align: center; }

.cpw .cpw-pay { position: relative; z-index: 4; overflow: hidden; display: block; width: 100%; min-height: 52px; margin-top: 20px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font-weight: 500; text-align: center; transition: filter var(--t1) linear, transform var(--ql-m-press, 150ms) ease; }
.cpw .cpw-pay:active { filter: brightness(.94); transform: scale(.98); }
.cpw .cpw-glint { position: absolute; inset: 0; transform: translateX(100%); background: linear-gradient(100deg, transparent 30%, color-mix(in srgb, var(--ql-on-accent, #faf9f6) 38%, transparent) 50%, transparent 70%); pointer-events: none; }
@media (hover: hover) { .cpw .cpw-pay:hover:not(:active) { filter: brightness(1.12); } .cpw .cpw-field:not(.cpw-ok, .cpw-wait):has(.cpw-apply:hover:not(:disabled, :active)) .cpw-shape { background: var(--btnh); } .cpw .cpw-done button:hover span { background: var(--btn); color: var(--ink); } }
.cpw .cpw-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (max-width: 420px) { .cpw .cpw-card { padding: 28px 22px; } .cpw .cpw-sum { font-size: var(--ql-t-28, 1.75rem); } }
@media (prefers-reduced-motion: reduce) { .cpw * { transition-duration: .01s !important; transition-delay: 0s !important; } }
`;
