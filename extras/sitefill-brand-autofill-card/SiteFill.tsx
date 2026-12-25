"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * SiteFill - a "fill it from my website" form card (React 18/19, no deps).
 * The user types their website and presses "Fill it for me". Every field turns into a soft shimmer while the site is
 * read, then the profile lands: the mark sharpens out of big pixel blocks, the name and handle fade in, and the fields
 * fill one by one (each fades up out of a light blur, with "from site" next to its label). Anything that was not found
 * stays empty with "Not found, add it yourself". Every field stays editable; a click on a colour removes it.
 *
 * Real use: pass onFetch(url) and return what your lookup found (any SiteData keys).
 * Without onFetch, `simulate` (on by default) makes up demo data from the domain so the card works anywhere.
 * The mark is drawn in code from a number (`logo`), so there are no pictures.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

export type SiteData = {
  host?: string;
  logo?: number;          // a seed: the mark is drawn from it, shown round
  name?: string;
  category?: string;
  tagline?: string;
  about?: string;
  email?: string;
  handle?: string;        // also shown under the name
  colors?: string[];      // any CSS colours
  link?: string;
  [key: string]: unknown;
};

export type SiteFillField = {
  key: string;
  label: string;
  placeholder?: string;
  type?: "text" | "area" | "colors";
  full?: boolean;         // take the whole row
};

export type SiteFillLabels = {
  title: string;
  subtitle: string;
  urlPlaceholder: string;
  fill: string;
  cancel: string;
  continue: string;
  clear: string;
  reading: string;        // "{host}" is replaced
  filled: string;         // "{got}", "{total}", "{host}" are replaced
  fromSite: string;
  notFound: string;
  namePlaceholder: string;
  handlePlaceholder: string;
  saved: string;
  failed: string;
};

export type SiteFillProps = {
  fields?: SiteFillField[];
  labels?: Partial<SiteFillLabels>;
  defaultUrl?: string;
  simulate?: boolean;                                        // demo data when there is no onFetch (true)
  onFetch?: (url: string) => Promise<SiteData>;              // your real lookup
  readDuration?: number;                                     // simulate only: ms spent "reading" (1300)
  fieldDelay?: number;                                       // ms between fields landing (220)
  autoFill?: boolean;                                        // fill defaultUrl as soon as it mounts (false)
  onFill?: (data: SiteData) => void;                         // every field has landed
  onFieldChange?: (key: string, value: unknown, data: SiteData) => void;
  onClear?: () => void;
  onContinue?: (data: SiteData) => void;
  onCancel?: () => void;
  onClose?: () => void;
  autoplay?: boolean;                                        // demo loop: types demoUrl, fills, holds, clears, repeats; stops on the first click or key (false)
  demoUrl?: string;                                          // what autoplay types
  autoplayHold?: number;                                     // ms the filled card stays before the loop restarts (3500)
  className?: string;
  style?: CSSProperties;
};

const DEFAULT_FIELDS: SiteFillField[] = [
  { key: "name", label: "Name", placeholder: "Quiet Desk" },
  { key: "category", label: "Category", placeholder: "Trading journal" },
  { key: "tagline", label: "Tagline", placeholder: "What you do, in one line", full: true },
  { key: "about", label: "About", placeholder: "A few lines about you", type: "area", full: true },
  { key: "email", label: "Email", placeholder: "hello@example.com" },
  { key: "handle", label: "Handle", placeholder: "@handle" },
  { key: "colors", label: "Colours", type: "colors" },
  { key: "link", label: "Profile link", placeholder: "yoursite.com/you" },
];

const DEFAULT_LABELS: SiteFillLabels = {
  title: "Add your profile",
  subtitle: "Paste your website and we will fill in the rest.",
  urlPlaceholder: "yourwebsite.com",
  fill: "Fill it for me",
  cancel: "Cancel",
  continue: "Continue",
  clear: "Clear",
  reading: "Reading {host}...",
  filled: "Filled {got} of {total} from {host}",
  fromSite: "from site",
  notFound: "Not found, add it yourself",
  namePlaceholder: "Your name",
  handlePlaceholder: "@handle",
  saved: "Saved. On to the next step.",
  failed: "Could not read that site. Fill it in yourself.",
};

const mixInk = (p: number) => `color-mix(in srgb, var(--ql-text, #111110) ${p}%, var(--ql-surface-1, #faf9f6))`;
const hostOf = (url: string) => url.trim().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split("/")[0].toLowerCase();

// demo data, made up from the domain
function simulateSite(url: string): SiteData {
  const host = hostOf(url), base = host.split(".")[0] || "studio";
  const words = base.replace(/(studio|labs|design|desk|hq|app)$/, " $1").trim().split(/[\s_-]+/).filter(Boolean);
  const name = words.map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  return {
    host, logo: 3 + (base.length % 5), name, category: "Trading journal",
    tagline: "A calm place to review the week.",
    about: `${name} keeps a plain, honest record of the work so the next week starts clearer.`,
    email: `hello@${host}`, handle: `@${base.replace(/[^a-z0-9]/g, "")}`, colors: [mixInk(92), mixInk(55), mixInk(14)], link: "",
  };
}

type Phase = "idle" | "filling" | "land";
const has = (v: unknown) => (Array.isArray(v) ? v.length > 0 : !!v);
const fmt = (s: string, m: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(m[k] ?? ""));

// the mark: drawn in code from a seed, lands as big pixel blocks and sharpens step by step
function PixelLogo({ seed }: { seed: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const x = cv.getContext("2d"); if (!x) return;
    let alive = true;
    const timers: number[] = [];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const col = (css: string) => { cv.style.color = ""; cv.style.color = css; return getComputedStyle(cv).color; };
    const S = cv.width;
    // the full-size mark
    const full = document.createElement("canvas"); full.width = full.height = S;
    const f = full.getContext("2d"); if (!f) return;
    const g = f.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, col(mixInk(80 - (seed % 3) * 8))); g.addColorStop(1, col(mixInk(40 + (seed % 4) * 6)));
    f.fillStyle = g; f.fillRect(0, 0, S, S);
    f.fillStyle = col("var(--ql-surface-1, #faf9f6)");
    if (seed % 3 === 0) { f.beginPath(); f.arc(S * 0.5, S * 0.5, S * 0.28, 0, Math.PI * 2); f.fill(); }
    else if (seed % 3 === 1) { f.fillRect(S * 0.28, S * 0.28, S * 0.2, S * 0.44); f.fillRect(S * 0.54, S * 0.42, S * 0.2, S * 0.3); }
    else { f.beginPath(); f.moveTo(S * 0.5, S * 0.22); f.lineTo(S * 0.78, S * 0.74); f.lineTo(S * 0.22, S * 0.74); f.closePath(); f.fill(); }
    const tmp = document.createElement("canvas"), tx = tmp.getContext("2d"); if (!tx) return;
    const steps = [3, 5, 8, 13, 21, 34, S];
    let i = 0;
    const draw = () => {
      if (!alive) return;
      const r = steps[i];
      tmp.width = tmp.height = r; tx.drawImage(full, 0, 0, S, S, 0, 0, r, r);
      x.imageSmoothingEnabled = r === S; x.clearRect(0, 0, S, S); x.drawImage(tmp, 0, 0, r, r, 0, 0, S, S);
      if (r !== S) { i++; if (reduce) draw(); else timers.push(window.setTimeout(draw, 85)); }
    };
    draw();
    return () => { alive = false; timers.forEach(clearTimeout); };
  }, [seed]);
  return <canvas ref={ref} width={128} height={128} aria-hidden="true" />;
}

export default function SiteFill({
  fields = DEFAULT_FIELDS, labels, defaultUrl = "", simulate = true, onFetch,
  readDuration = 1300, fieldDelay = 220, autoFill = false, onFill, onFieldChange, onClear, onContinue, onCancel, onClose,
  autoplay = false, demoUrl = "quiet-desk.example", autoplayHold = 3500, className, style,
}: SiteFillProps) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const [url, setUrl] = useState(defaultUrl);
  const [data, setData] = useState<SiteData>({});
  const [phase, setPhase] = useState<Record<string, Phase>>({});
  const [found, setFound] = useState<Record<string, boolean>>({});
  const [head, setHead] = useState<Phase>("idle");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; clear?: boolean }>({ text: "" });
  const run = useRef(0);
  const timers = useRef<number[]>([]);
  const urlRef = useRef<HTMLInputElement>(null);
  const cb = useRef({ onFill, onFieldChange, onClear, onContinue, onCancel, onClose });
  cb.current = { onFill, onFieldChange, onClear, onContinue, onCancel, onClose };
  useEffect(() => () => { run.current++; timers.current.forEach(clearTimeout); }, []);

  const wait = (ms: number) => new Promise<void>((r) => {
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timers.current.push(window.setTimeout(r, reduce ? 0 : ms));
  });

  const fill = useCallback(async (given?: string) => {
    const raw = (given ?? url).trim();
    if (!raw) { urlRef.current?.focus(); return; }
    const me = ++run.current, host = hostOf(raw);
    setBusy(true); setData({}); setFound({}); setHead("filling");
    setPhase(Object.fromEntries(fields.map((f) => [f.key, "filling" as Phase])));
    setStatus({ text: fmt(L.reading, { host }) });
    let res: SiteData;
    try {
      res = onFetch ? await onFetch(raw) : simulate ? (await wait(readDuration), simulateSite(raw)) : {};
    } catch {
      if (me !== run.current) return;
      setHead("idle"); setPhase({}); setBusy(false); setStatus({ text: L.failed });
      return;
    }
    if (me !== run.current) return;
    res = { host, ...res };
    // the identity lands first: mark, name, handle
    setData({ host: res.host, logo: res.logo, name: res.name, handle: res.handle }); setHead("land");
    await wait(360);
    let got = 0;
    for (const f of fields) {
      if (me !== run.current) return;
      const v = res[f.key];
      setData((d) => ({ ...d, [f.key]: v }));
      setPhase((p) => ({ ...p, [f.key]: "land" }));
      if (has(v)) { got++; setFound((s) => ({ ...s, [f.key]: true })); }
      await wait(fieldDelay);
    }
    if (me !== run.current) return;
    setData(res); setBusy(false);
    setStatus({ text: fmt(L.filled, { got, total: fields.length, host: res.host || host }), clear: true });
    cb.current.onFill?.(res);
    return true;
  }, [url, fields, onFetch, simulate, readDuration, fieldDelay, L.reading, L.failed, L.filled]);

  const reset = (focus = true) => {
    run.current++; setData({}); setPhase({}); setFound({}); setHead("idle"); setBusy(false); setStatus({ text: "" }); setUrl("");
    if (focus) urlRef.current?.focus();
  };

  const fillRef = useRef(fill); fillRef.current = fill;
  useEffect(() => { if (autoFill && defaultUrl) fillRef.current(defaultUrl); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // autoplay: a demo loop for previews; the first real click or key ends it for good
  const user = useRef(false);
  useEffect(() => {
    if (!autoplay || (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    let alive = true;
    const t: number[] = [];
    const sleep = (ms: number) => new Promise<void>((r) => t.push(window.setTimeout(r, ms)));
    const live = () => alive && !user.current;
    (async () => {
      while (live()) {
        await sleep(900); if (!live()) return;
        for (let i = 1; i <= demoUrl.length; i++) { setUrl(demoUrl.slice(0, i)); await sleep(70); if (!live()) return; }
        await sleep(350); if (!live()) return;
        const ok = await fillRef.current(demoUrl); if (!live()) return;
        await sleep(ok ? autoplayHold : 1200); if (!live()) return;
        reset(false);
      }
    })();
    return () => { alive = false; t.forEach(clearTimeout); };
  }, [autoplay, demoUrl, autoplayHold]); // eslint-disable-line react-hooks/exhaustive-deps
  const takeOver = () => { if (!autoplay || user.current) return; user.current = true; reset(false); };
  const change = (key: string, value: unknown) => {
    const n = { ...data, [key]: value };
    setData(n); cb.current.onFieldChange?.(key, value, n);
  };

  return (
    <div className={"sf" + (className ? " " + className : "")} style={style}
      onPointerDownCapture={takeOver} onKeyDownCapture={takeOver}>
      <style>{CSS}</style>
      <div className="sf-card">
        <div className="sf-body">
          <div className="sf-top">
            <h2>{L.title}</h2>
            <button className="sf-x" type="button" aria-label="Close" onClick={() => { reset(); cb.current.onClose?.(); }}>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </button>
          </div>
          <p className="sf-sub">{L.subtitle}</p>

          <form className="sf-url" onSubmit={(e) => { e.preventDefault(); fill(); }}>
            <input ref={urlRef} value={url} onChange={(e) => setUrl(e.target.value)} placeholder={L.urlPlaceholder}
              autoComplete="off" spellCheck={false} aria-label="Website" />
            <button className="sf-pill dark" type="submit" disabled={busy}>{L.fill}</button>
          </form>
          <div className="sf-status" aria-live="polite">
            {status.text}
            {status.clear && <> &middot; <button className="sf-link" type="button" onClick={() => { reset(); cb.current.onClear?.(); }}>{L.clear}</button></>}
          </div>

          <div className="sf-id">
            <div className="sf-logo">
              {head === "filling" ? <span className="sf-shim round" /> : typeof data.logo === "number" ? <PixelLogo seed={data.logo} /> : null}
            </div>
            <div className="sf-id-t">
              {head === "filling" ? <span className="sf-shim" style={{ width: 140, height: 18 }} />
                : <div className={"sf-name" + (head === "land" ? " land-t" : "")}>{data.name ? String(data.name) : <span className="ph">{L.namePlaceholder}</span>}</div>}
              {head === "filling" ? <span className="sf-shim" style={{ width: 90, height: 12, marginTop: 6 }} />
                : <div className={"sf-handle" + (head === "land" ? " land-t" : "")}>{data.handle ? String(data.handle) : <span className="ph">{L.handlePlaceholder}</span>}</div>}
            </div>
          </div>

          <div className="sf-fields">
            {fields.map((f) => {
              const ph = phase[f.key] || "idle", v = data[f.key];
              const cls = "sf-f" + (f.full ? " full" : "") + (ph !== "idle" ? " " + ph : "") + (found[f.key] ? " got" : "");
              const place = ph === "land" && !has(v) ? L.notFound : f.placeholder || "";
              return (
                <div key={f.key} className={cls}>
                  <label htmlFor={"sf-" + f.key}>{f.label}<em>{L.fromSite}</em></label>
                  {f.type === "colors" ? (
                    <div className="sf-colors" id={"sf-" + f.key}>
                      {Array.isArray(v) && v.length
                        ? (v as string[]).map((c, i) => (
                          <button key={c} className="sf-sw" type="button" style={{ ["--c" as string]: c } as CSSProperties} title={`Remove colour ${i + 1}`} aria-label={`Remove colour ${i + 1}`}
                            onClick={() => change(f.key, (v as string[]).filter((x) => x !== c))} />
                        ))
                        : ph === "land" ? <span className="none" /> : <><span className="none" /><span className="none" /><span className="none" /></>}
                    </div>
                  ) : f.type === "area" ? (
                    <textarea id={"sf-" + f.key} rows={2} value={typeof v === "string" ? v : ""} placeholder={place}
                      onChange={(e) => change(f.key, e.target.value)} />
                  ) : (
                    <input id={"sf-" + f.key} value={typeof v === "string" ? v : ""} placeholder={place}
                      onChange={(e) => change(f.key, e.target.value)} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="sf-foot">
          <button className="sf-pill" type="button" onClick={() => { reset(); cb.current.onCancel?.(); }}>{L.cancel}</button>
          <button className="sf-pill dark" type="button" disabled={busy}
            onClick={() => { setStatus({ text: L.saved }); cb.current.onContinue?.(data); }}>{L.continue}</button>
        </div>
      </div>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ padding: "16px 0" }}>
      <SiteFill defaultUrl="quiet-desk.example" autoFill readDuration={120} fieldDelay={40} />
    </div>
  );
}

const CSS = `
.sf, .sf *, .sf *::before, .sf *::after { box-sizing: border-box; }
.sf { width: 100%; font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; color: var(--ql-text, #111110); }
.sf .sf-card { width: 100%; max-width: 640px; margin: 0 auto; background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); overflow: hidden; text-align: left; }
.sf .sf-body { padding: 22px 28px 18px; }
.sf .sf-top { display: flex; align-items: center; justify-content: space-between; }
.sf .sf-top h2 { margin: 0; font-family: var(--ql-font-display, inherit); font-size: var(--ql-t-20, 1.25rem); font-weight: 500; letter-spacing: -.02em; line-height: 1.2; }
.sf .sf-x { width: 44px; height: 44px; margin: -6px -10px -6px 0; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--ql-text-3, #6d6b64); cursor: pointer; display: grid; place-items: center; transition: background-color var(--ql-m-fast, 160ms); }
.sf .sf-x:hover { background: var(--ql-surface-2, #eeede8); }
.sf button:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.sf .sf-url input:focus-visible { outline: none; }
.sf .sf-url:focus-within { box-shadow: 0 0 0 2px var(--ql-focus, #2a4bd7); }
.sf .sf-sub { margin: 2px 0 0; font-size: var(--ql-t-14, .875rem); line-height: 1.5; color: var(--ql-text-3, #6d6b64); }

.sf .sf-url { margin-top: 16px; display: flex; align-items: center; gap: 8px; padding: 4px 4px 4px 18px; border-radius: var(--ql-r-pill, 999px); background: var(--ql-surface-2, #eeede8); }
.sf .sf-url input { flex: 1; min-width: 0; min-height: 44px; border: 0; outline: 0; padding: 0; background: transparent; font: inherit; font-size: var(--ql-t-16, 1rem); color: var(--ql-text, #111110); }
.sf .sf-url input::placeholder { color: var(--ql-text-3, #6d6b64); }
.sf .sf-pill { min-height: 44px; border: 0; cursor: pointer; border-radius: var(--ql-r-pill, 999px); padding: 0 20px; font: inherit; font-size: var(--ql-t-14, .875rem); font-weight: 500; background: var(--ql-surface-3, #e5e3dc); color: var(--ql-text, #111110); transition: opacity var(--ql-m-fast, 160ms), transform var(--ql-m-press, 150ms); white-space: nowrap; }
.sf .sf-pill:hover { opacity: .88; }
.sf .sf-pill:active { transform: scale(.98); }
.sf .sf-pill.dark { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.sf .sf-pill:disabled { opacity: .45; cursor: default; }
.sf .sf-status { margin-top: 4px; padding-left: 18px; font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); min-height: 20px; }
.sf .sf-link { padding: 14px 6px; margin: -14px -6px; color: var(--ql-text, #111110); text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; cursor: pointer; background: none; border: 0; font: inherit; }

.sf .sf-id { margin-top: 8px; display: flex; align-items: center; gap: 14px; }
.sf .sf-logo { width: 52px; height: 52px; flex: none; border-radius: 50%; background: var(--ql-surface-2, #eeede8); overflow: hidden; }
.sf .sf-logo canvas { width: 100%; height: 100%; display: block; }
.sf .sf-id-t { display: flex; flex-direction: column; }
.sf .sf-name { font-size: var(--ql-t-16, 1rem); font-weight: 500; letter-spacing: -.02em; min-height: 24px; }
.sf .sf-handle { font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-3, #6d6b64); min-height: 20px; }
.sf .ph { color: var(--ql-text-3, #6d6b64); opacity: .55; }

.sf .sf-fields { margin-top: 14px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }
.sf .sf-f { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.sf .sf-f.full { grid-column: 1 / -1; }
.sf .sf-f label { font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); display: flex; justify-content: space-between; gap: 8px; }
.sf .sf-f label em { font-style: normal; opacity: 0; transition: opacity var(--ql-m-move, 400ms); }
.sf .sf-f.got label em { opacity: 1; }
.sf .sf-f input, .sf .sf-f textarea, .sf .sf-colors { width: 100%; min-height: 44px; border: 1px solid var(--ql-hairline-strong, rgba(17,17,16,.22)); border-radius: var(--ql-r-2, 12px); padding: 9px 14px; font: inherit; font-size: var(--ql-t-14, .875rem); line-height: 1.5; color: var(--ql-text, #111110); background: var(--ql-surface-1, #faf9f6); outline: 0; resize: none; transition: border-color var(--ql-m-fast, 160ms); }
.sf .sf-f input:focus, .sf .sf-f textarea:focus { border-color: var(--ql-text, #111110); }
.sf .sf-f input:focus-visible, .sf .sf-f textarea:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 1px; }
.sf .sf-f input::placeholder, .sf .sf-f textarea::placeholder { color: var(--ql-text-3, #6d6b64); opacity: .6; }
.sf .sf-colors { display: flex; gap: 0; align-items: center; padding: 0 4px; }
.sf .sf-sw { position: relative; width: 44px; height: 44px; padding: 0; border: 0; background: none; cursor: pointer; border-radius: 50%; }
.sf .sf-sw::before { content: ""; position: absolute; inset: 10px; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)); }
.sf .sf-colors .none { width: 24px; height: 24px; margin: 0 10px; border-radius: 50%; border: 1px dashed var(--ql-hairline-strong, rgba(17,17,16,.22)); }

/* reading: each box turns into a soft moving shimmer */
.sf { --sf-shim: linear-gradient(90deg, var(--ql-surface-2, #eeede8) 0%, var(--ql-surface-3, #e5e3dc) 40%, var(--ql-surface-2, #eeede8) 80%) 0 0 / 200% 100%; }
.sf .sf-f.filling input, .sf .sf-f.filling textarea, .sf .sf-f.filling .sf-colors { color: transparent; border-color: transparent; background: var(--sf-shim); animation: sfShim calc(var(--ql-m-move, 400ms) * 2.75) linear infinite; }
.sf .sf-f.filling input::placeholder, .sf .sf-f.filling textarea::placeholder { color: transparent; }
.sf .sf-f.filling .sf-colors > * { opacity: 0; }
.sf .sf-shim { display: block; border-radius: 6px; background: var(--sf-shim); animation: sfShim calc(var(--ql-m-move, 400ms) * 2.75) linear infinite; }
.sf .sf-shim.round { width: 100%; height: 100%; border-radius: 50%; }
@keyframes sfShim { to { background-position: -200% 0; } }
/* landing: the value fades up out of a light blur */
.sf .sf-f.land input, .sf .sf-f.land textarea, .sf .sf-f.land .sf-colors > *, .sf .land-t { animation: sfLand calc(var(--ql-m-move, 400ms) * 1.4) cubic-bezier(.2,.7,.2,1) both; }
@keyframes sfLand { from { opacity: 0; filter: blur(6px); transform: translateY(3px); } to { opacity: 1; filter: blur(0); transform: none; } }
@media (prefers-reduced-motion: reduce) { .sf .sf-shim, .sf .sf-f.filling input, .sf .sf-f.filling textarea, .sf .sf-f.filling .sf-colors, .sf .sf-f.land input, .sf .sf-f.land textarea, .sf .sf-f.land .sf-colors > *, .sf .land-t { animation: none; } }

.sf .sf-foot { border-top: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); padding: 14px 28px; display: flex; justify-content: space-between; align-items: center; }

@media (max-width: 560px) {
  .sf .sf-body { padding: 20px 18px 16px; } .sf .sf-foot { padding: 14px 18px; }
  .sf .sf-fields { grid-template-columns: 1fr; }
  .sf .sf-pill { padding: 0 16px; }
}
`;
