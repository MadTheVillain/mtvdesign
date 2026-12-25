// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useRef, useState, type CSSProperties } from "react";

export type LineRevealProps = {
  text?: string; // the paragraph
  caption?: string; // the small line under it ("" = none)
  align?: "center" | "left";
  fontSize?: string; // any CSS size
  fontWeight?: number;
  tracking?: string; // letter-spacing
  lineHeight?: number;
  maxWidth?: string; // width of the paragraph
  stagger?: number; // ms between lines
  duration?: number; // ms for one line to rise
  threshold?: number; // share that must be in view to play, 0 to 1
  replay?: boolean; // hide again when scrolled back below it
  autoplay?: boolean; // reveal, hold, hide, repeat, until the first touch or key
  holdMs?: number; // autoplay: how long the text stays
  onReveal?: () => void;
  onHide?: () => void;
  className?: string;
  style?: CSSProperties; // set --qllr-ink and --qllr-soft here to change the colors
};

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

// One paragraph and caption: measured into lines after mount, played by an IntersectionObserver.
export default function LineReveal({
  text = "A good day is mostly decided before the open. Write the plan, size the risk, then let the market come to you.",
  caption = "Plan the trade, then trade the plan.",
  align = "center",
  fontSize = "clamp(1.75rem, 4.2vw, 4rem)",
  fontWeight = 500,
  tracking = "-0.035em",
  lineHeight = 1.06,
  maxWidth = "min(88%, 52rem)",
  stagger = 110,
  duration = 1000,
  threshold = 0.4,
  replay = true,
  autoplay = false,
  holdMs = 2600,
  onReveal,
  onHide,
  className,
  style,
}: LineRevealProps) {
  const root = useRef<HTMLDivElement>(null);
  const para = useRef<HTMLParagraphElement>(null);
  const [lines, setLines] = useState<string[] | null>(null);
  const [state, setState] = useState<"" | "in" | "out">("");
  const cb = useRef({ onReveal, onHide });
  cb.current = { onReveal, onHide };

  // split into the lines the browser makes: measure each word's top and group by it; again when the width changes
  useEffect(() => {
    const el = para.current;
    if (!el) return;
    let w = -1, raf = 0;
    const measure = () => {
      const words = text.split(" ");
      const cs = getComputedStyle(el);
      const probe = document.createElement("p");
      probe.setAttribute("aria-hidden", "true");
      Object.assign(probe.style, { position: "absolute", visibility: "hidden", left: "0", top: "0", margin: "0", width: el.clientWidth + "px", font: cs.font, letterSpacing: cs.letterSpacing, textAlign: cs.textAlign });
      probe.innerHTML = words.map((x) => `<span>${x.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`).join(" ");
      el.parentElement!.appendChild(probe);
      const rows: string[][] = [];
      let top: number | null = null;
      probe.querySelectorAll("span").forEach((s, i) => {
        const t = (s as HTMLElement).offsetTop;
        if (t !== top) { rows.push([]); top = t; }
        rows[rows.length - 1].push(words[i]);
      });
      probe.remove();
      setLines(rows.map((r) => r.join(" ")));
    };
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === w) return;
      w = el.clientWidth;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    });
    ro.observe(el);
    document.fonts?.ready.then(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); });
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, [text, fontSize, fontWeight, tracking, lineHeight]);

  // alone with autoplay: reveal, hold, hide, again, until the first touch or key
  useEffect(() => {
    if (!autoplay || reducedMotion()) return;
    let stopped = false, t = 0;
    const cycle = (show: boolean) => {
      if (stopped) return;
      setState(show ? "in" : "out");
      if (show) cb.current.onReveal?.(); else cb.current.onHide?.();
      t = window.setTimeout(() => cycle(!show), show ? holdMs + duration + (lines?.length ?? 3) * stagger : 1100);
    };
    t = window.setTimeout(() => cycle(true), 600);
    const evs = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    const stop = () => { stopped = true; clearTimeout(t); setState("in"); off(); };
    const off = () => evs.forEach((e) => window.removeEventListener(e, stop));
    evs.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return () => { stopped = true; clearTimeout(t); off(); };
  }, [autoplay, holdMs]); // eslint-disable-line react-hooks/exhaustive-deps

  // play when it comes into view; put away when it goes back below the view
  useEffect(() => {
    const el = root.current;
    if (!el || autoplay) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setState((s) => { if (s !== "in") cb.current.onReveal?.(); return "in"; });
      } else if (replay) {
        const bottom = e.rootBounds?.bottom ?? window.innerHeight;
        if (e.boundingClientRect.top >= bottom) setState((s) => { if (s === "in") cb.current.onHide?.(); return s === "" ? "" : "out"; });
      }
    }, { root: scrollParent(el), threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, replay, autoplay]);

  const vars = { "--qllr-stagger": `${stagger}ms`, "--qllr-dur": `${duration}ms`, "--n": lines ? lines.length : 1 } as CSSProperties;
  return (
    <div
      ref={root}
      className={`qllr-root${state === "in" ? " qllr-in" : state === "out" ? " qllr-out" : ""}${className ? " " + className : ""}`}
      style={{ ...vars, width: maxWidth, maxWidth: "100%", textAlign: align, ...style }}
    >
      <style>{CSS}</style>
      <p
        ref={para}
        className={`qllr-p${lines ? "" : " qllr-whole"}`}
        style={{ font: `${fontWeight} ${fontSize}/${lineHeight} var(--ql-font-display, var(--ql-font, Inter, system-ui, sans-serif))`, letterSpacing: tracking }}
      >
        <span className="qllr-sr">{text}</span>
        {lines
          ? lines.map((l, i) => (
              <span key={i} className="qllr-line" aria-hidden="true">
                <span style={{ ["--i" as string]: i, ["--r" as string]: lines.length - 1 - i }}>{l}</span>
              </span>
            ))
          : <span aria-hidden="true">{text}</span>}
      </p>
      {caption && <p className="qllr-cap" style={{ marginLeft: align === "left" ? 0 : undefined }}>{caption}</p>}
    </div>
  );
}

const PAGES = [
  { text: "A good day is mostly decided before the open. Write the plan, size the risk, then let the market come to you.", caption: "Plan the trade, then trade the plan." },
  { text: "Every loss you review is tuition you only pay once. Write down what it taught you.", caption: "One lesson a week, read back on Sunday." },
  { text: "Skip the setup you would not explain to a friend. Fewer trades, cleaner reviews.", caption: "A quiet day is still a good day." },
];

export function Demo() {
  const screen = useRef<HTMLDivElement>(null);

  // the demo scrolls its pages by itself in a slow loop, until the first touch or key
  useEffect(() => {
    if (reducedMotion()) return;
    let stopped = false, k = 0, t = 0, raf = 0;
    const glide = (to: number, ms: number) => {
      cancelAnimationFrame(raf);
      const sc = screen.current;
      if (!sc) return;
      const from = sc.scrollTop, t0 = performance.now();
      const step = (now: number) => {
        if (stopped) return;
        const x = Math.min(1, (now - t0) / ms);
        sc.scrollTop = from + (to - from) * (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
        if (x < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const next = () => {
      if (stopped) return;
      const ps = Array.from(screen.current?.querySelectorAll<HTMLElement>(".qllr-page") ?? []);
      if (!ps.length) return;
      k = (k + 1) % ps.length;
      glide(ps[k].offsetTop, 2200);
      t = window.setTimeout(next, 2200 + 4500);
    };
    t = window.setTimeout(next, 3500);
    const evs = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    const stop = () => { stopped = true; clearTimeout(t); cancelAnimationFrame(raf); off(); };
    const off = () => evs.forEach((e) => window.removeEventListener(e, stop));
    evs.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return () => { stopped = true; clearTimeout(t); cancelAnimationFrame(raf); off(); };
  }, []);

  return (
    <div className="qllr-stage">
      <style>{DEMO_CSS}</style>
      <div ref={screen} className="qllr-screen" tabIndex={0} aria-label="Scrolling demo">
        {PAGES.map((p, i) => (
          <section key={i} className={`qllr-page qllr-sec qllr-p${i + 1}`}>
            <span className="qllr-tag">{i === 0 ? "quantlab" : `Page ${i + 1}`}</span>
            <span className="qllr-num">0{i + 1} / 03</span>
            <LineReveal text={p.text} caption={p.caption} fontSize="clamp(22px, 4.4cqw, 60px)" maxWidth="86%" />
          </section>
        ))}
      </div>
    </div>
  );
}

const DEMO_CSS = `
.qllr-stage{box-sizing:border-box;min-height:100vh;display:grid;place-items:center;padding:clamp(16px,4vw,48px);font-family:var(--ql-font,Inter,system-ui,sans-serif)}
.qllr-screen{position:relative;box-sizing:border-box;width:min(1040px,100%);aspect-ratio:16/10;max-height:calc(100vh - 64px);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:none;container-type:size;isolation:isolate;border-radius:var(--ql-r-4,24px);box-shadow:var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28))}
.qllr-screen::-webkit-scrollbar{display:none}
.qllr-screen:focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:3px}
@media(max-width:640px){.qllr-screen{aspect-ratio:9/16}}
.qllr-page{position:relative;min-height:100cqh;color:var(--ql-text,#111110)}
.qllr-tag,.qllr-num{position:absolute;top:2.4cqw;font-size:var(--ql-t-12,.75rem);letter-spacing:-0.01em}
.qllr-tag{left:2.6cqw;opacity:.7}
.qllr-num{right:2.6cqw;opacity:.5;font-variant-numeric:tabular-nums}
.qllr-sec{display:grid;justify-items:center;align-content:center;padding:14cqh 6cqw}
.qllr-p1{background:var(--ql-surface-1,#faf9f6)}
.qllr-p2{background:radial-gradient(circle at center,color-mix(in srgb,var(--ql-text,#111110) 14%,transparent) 1.2px,transparent 1.6px) 0 0/22px 22px,var(--ql-surface-2,#eeede8)}
.qllr-p3{background:var(--ql-accent,#111110);color:var(--ql-on-accent,#faf9f6)}
.qllr-p3 .qllr-root{position:relative;--qllr-ink:var(--ql-on-accent,#faf9f6);--qllr-soft:color-mix(in srgb,var(--ql-on-accent,#faf9f6) 28%,transparent)}
`;

const CSS = `
.qllr-root{position:relative;--qllr-ink:var(--ql-text,#111110);--qllr-soft:color-mix(in srgb,var(--ql-text,#111110) 22%,transparent);font-family:var(--ql-font,Inter,system-ui,sans-serif);color:var(--qllr-ink)}
.qllr-p{margin:0;color:var(--qllr-ink)}
.qllr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.qllr-line{display:block;overflow:hidden;padding-bottom:.1em;margin-bottom:-.1em}
.qllr-line>span{display:block;transform:translateY(110%);color:var(--qllr-soft);transition:transform var(--qllr-dur) cubic-bezier(.19,1,.22,1),color calc(var(--qllr-dur)*1.2) ease;transition-delay:calc(var(--i)*var(--qllr-stagger))}
.qllr-in .qllr-line>span{transform:none;color:var(--qllr-ink)}
.qllr-out .qllr-line>span{transition-duration:calc(var(--qllr-dur)*.6),calc(var(--qllr-dur)*.4);transition-delay:calc(var(--r)*60ms)}
.qllr-whole{opacity:0}
.qllr-cap{margin:2.6rem auto 0;max-width:26rem;font-size:var(--ql-t-14,.875rem);line-height:1.3;letter-spacing:-0.01em;color:var(--qllr-ink);opacity:0;transform:translateY(8px);transition:opacity .7s ease,transform .9s cubic-bezier(.19,1,.22,1)}
.qllr-in .qllr-cap{opacity:.8;transform:none;transition-delay:calc(var(--n)*var(--qllr-stagger) + 350ms)}
@media (prefers-reduced-motion:reduce){
  .qllr-line>span,.qllr-cap{transition:none!important;transform:none!important;color:var(--qllr-ink)!important;opacity:1!important}
  .qllr-whole{opacity:1}
}
`;
