// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import React, { useEffect, useLayoutEffect, useRef, useState } from "react"

export type NotchActivity = {
  id: string
  /** Bottom label, shimmering. */
  label: string
  /** Top line. `tick` counts up from 0 while the activity is shown. */
  detail: (tick: number) => string
  /** The widest text `detail` can return. The notch is sized to fit it. */
  widest: string
  /** How long it stays when cycling, in ms. */
  ms?: number
  /** How often `tick` goes up, in ms. */
  every?: number
  /** "up" paints the glow and the label in the up color (done states). */
  tone?: "neutral" | "up"
}

export type DynamicNotchProps = {
  activities?: NotchActivity[]
  /** Id of the activity to show. When set, the notch does not cycle by itself. */
  current?: string
  /** false hides the notch above the edge. */
  open?: boolean
  /** Height of the bar the notch hangs from, in px. */
  top?: number
  onCycle?: (index: number, activity: NotchActivity) => void
  className?: string
  style?: React.CSSProperties
}

const pad = (n: number) => String(n).padStart(2, "0")
const clock = (s: number) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`
const rows = (n: number) => n.toLocaleString("en-US")

const ACTIVITIES: NotchActivity[] = [
  { id: "import", label: "Import running", every: 220, ms: 4200, widest: "ES fills.csv, 9,999 rows", detail: (t) => `ES fills.csv, ${rows(Math.min(240, 12 + t * 14))} rows` },
  { id: "timer", label: "Session timer", every: 1000, ms: 4000, widest: "NY open 00:00", detail: (t) => `NY open ${clock(41 * 60 + 52 + t)}` },
  { id: "sync", label: "Syncing accounts", every: 700, ms: 3600, widest: "Synced 3 of 3 accounts", detail: (t) => `Synced ${Math.min(3, t)} of 3 accounts` },
  { id: "rule", label: "Rule check", every: 1000, ms: 3200, widest: "Daily loss 0.0R of 0.0R used", detail: () => "Daily loss 0.6R of 2.0R used" },
  { id: "done", label: "All caught up", ms: 3000, tone: "up", widest: "2 imports, 1 sync, 0 errors", detail: () => "2 imports, 1 sync, 0 errors" },
]

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect
const calm = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

const CSS = `
.qlnotch-root{position:absolute;top:0;left:0;right:0;height:0;z-index:5;pointer-events:none;font-family:var(--ql-font,system-ui,sans-serif)}
.qlnotch-notch{--glow:color-mix(in srgb,var(--ql-text,#111110) 24%,transparent);--ink:var(--ql-accent,#111110);position:absolute;left:50%;top:var(--qlnotch-top,0);height:60px;max-width:calc(100% - 96px);transform:translate(-50%,-100%);display:flex;align-items:center;justify-content:center;background:var(--ink);color:var(--ql-on-accent,#faf9f6);border-radius:0 0 22px 22px;box-shadow:0 14px 30px -10px color-mix(in srgb,var(--ql-text,#111110) 30%,transparent),0 26px 60px -20px var(--glow);transition:width 600ms cubic-bezier(.34,1.4,.5,1),transform 700ms cubic-bezier(.34,1.4,.5,1),box-shadow var(--ql-m-move,320ms) ease;pointer-events:auto}
.qlnotch-notch[data-tone="up"]{--glow:var(--ql-up,#0b6e4d)}
.qlnotch-notch[data-open="true"]{transform:translate(-50%,0)}
.qlnotch-notch::before,.qlnotch-notch::after{content:"";position:absolute;top:-1px;width:20px;height:20px;pointer-events:none}
.qlnotch-notch::before{right:100%;border-top-right-radius:20px;box-shadow:10px -10px 0 10px var(--ink)}
.qlnotch-notch::after{left:100%;border-top-left-radius:20px;box-shadow:-10px -10px 0 10px var(--ink)}
.qlnotch-content{display:flex;flex-direction:column;align-items:center;gap:6px;padding:0 28px;white-space:nowrap;transition:opacity 200ms ease}
.qlnotch-content[data-fade="true"]{opacity:0}
.qlnotch-top{font-size:var(--ql-t-13,.8125rem);font-weight:500;letter-spacing:-.01em;font-variant-numeric:tabular-nums;color:color-mix(in srgb,var(--ql-on-accent,#faf9f6) 62%,transparent)}
.qlnotch-row{display:flex;align-items:center;gap:10px}
.qlnotch-pixel{width:14px;height:14px;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:1px;color:var(--ql-on-accent,#faf9f6)}
.qlnotch-notch[data-tone="up"] .qlnotch-pixel{color:var(--ql-up,#0b6e4d)}
.qlnotch-pixel span{background:currentColor;border-radius:1px;animation:qlnotch-flicker 1s infinite alternate ease-in-out}
.qlnotch-pixel span:nth-child(5){opacity:0;animation:none}
.qlnotch-pixel span:nth-child(2n){animation-delay:.7s}
.qlnotch-pixel span:nth-child(3n){animation-delay:.3s}
.qlnotch-pixel span:nth-child(4n){animation-delay:.9s}
@keyframes qlnotch-flicker{0%,15%{opacity:.12}85%,100%{opacity:1}}
.qlnotch-label{font-size:var(--ql-t-14,.875rem);font-weight:600;letter-spacing:-.005em;background:linear-gradient(110deg,var(--ql-on-accent,#faf9f6) 0%,color-mix(in srgb,var(--ql-on-accent,#faf9f6) 55%,transparent) 30%,var(--ql-on-accent,#faf9f6) 50%,color-mix(in srgb,var(--ql-on-accent,#faf9f6) 55%,transparent) 80%,var(--ql-on-accent,#faf9f6) 100%);background-size:200% auto;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:qlnotch-shimmer 3s linear infinite}
.qlnotch-notch[data-tone="up"] .qlnotch-label{background:none;-webkit-text-fill-color:var(--ql-up,#0b6e4d);color:var(--ql-up,#0b6e4d);animation:none}
@keyframes qlnotch-shimmer{to{background-position:-200% center}}
.qlnotch-size{position:absolute;visibility:hidden;pointer-events:none;height:0;overflow:hidden;white-space:nowrap;padding:0 28px;font-size:var(--ql-t-13,.8125rem);font-weight:500;display:inline-block}
@media (max-width:480px){.qlnotch-notch{height:56px;max-width:calc(100% - 72px)}.qlnotch-top{font-size:var(--ql-t-12,.75rem)}}
@media (prefers-reduced-motion:reduce){.qlnotch-pixel span,.qlnotch-label{animation:none!important}.qlnotch-notch,.qlnotch-content{transition-duration:1ms!important}}
`

export default function DynamicNotch({ activities = ACTIVITIES, current, open = true, top = 0, onCycle, className, style }: DynamicNotchProps) {
  const [target, setTarget] = useState(0)
  const targetIdx = current !== undefined ? Math.max(0, activities.findIndex((a) => a.id === current)) : target
  const [shown, setShown] = useState(targetIdx)
  const [fade, setFade] = useState(false)
  const [tick, setTick] = useState(0)
  const [width, setWidth] = useState<number>()
  const [entered, setEntered] = useState(false)
  const sizer = useRef<HTMLSpanElement>(null)
  const cb = useRef(onCycle)
  cb.current = onCycle
  const act = activities[Math.min(shown, activities.length - 1)]

  // drop in once after mount
  useEffect(() => {
    const t = window.setTimeout(() => setEntered(true), calm() ? 0 : 500)
    return () => clearTimeout(t)
  }, [])

  // cycle by itself unless `current` is given
  useEffect(() => {
    if (current !== undefined || activities.length < 2) return
    const t = window.setTimeout(() => {
      const next = (target + 1) % activities.length
      setTarget(next)
      cb.current?.(next, activities[next])
    }, activities[Math.min(target, activities.length - 1)]?.ms ?? 3000)
    return () => clearTimeout(t)
  }, [current, target, activities])

  // fade the old text out, swap, fade the new text in
  useEffect(() => {
    if (targetIdx === shown) return
    setFade(true)
    const t = window.setTimeout(() => { setShown(targetIdx); setTick(0); setFade(false) }, calm() ? 0 : 220)
    return () => clearTimeout(t)
  }, [targetIdx, shown])

  // the ticking number
  useEffect(() => {
    if (!act?.every) return
    const every = calm() ? Math.max(1000, act.every) : act.every
    const t = window.setInterval(() => setTick((n) => n + 1), every)
    return () => clearInterval(t)
  }, [act])

  // size the notch to the widest text this activity can show
  useIso(() => {
    if (sizer.current) setWidth(sizer.current.offsetWidth + 12)
  }, [act])

  if (!act) return null
  return (
    <div className={`qlnotch-root${className ? " " + className : ""}`} style={{ ["--qlnotch-top" as string]: top + "px", ...style }}>
      <style>{CSS}</style>
      <div className="qlnotch-notch" data-open={open && entered} data-tone={act.tone ?? "neutral"} style={{ width }}>
        <span ref={sizer} className="qlnotch-size" aria-hidden="true">
          <span style={{ display: "block" }}>{act.widest}</span>
          <span style={{ display: "block", fontSize: "var(--ql-t-14,.875rem)", fontWeight: 600, paddingLeft: 24 }}>{act.label}</span>
        </span>
        <div className="qlnotch-content" data-fade={fade}>
          <div className="qlnotch-top" aria-hidden="true">{act.detail(tick)}</div>
          <div className="qlnotch-row">
            <div className="qlnotch-pixel" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <span key={i} />)}</div>
            <div className="qlnotch-label" role="status" aria-live="polite">{act.label}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

const fmtR = (n: number) => (n === 0 ? "0.0R" : `${n > 0 ? "+" : "\u2212"}${Math.abs(n).toFixed(1)}R`)
const TRADES = [
  { sym: "ES", side: "Long", r: 1.2, t: "09:41" },
  { sym: "NQ", side: "Short", r: -0.6, t: "10:12" },
  { sym: "ES", side: "Long", r: 0.8, t: "10:58" },
]

export function Demo() {
  const net = TRADES.reduce((s, x) => s + x.r, 0)
  const cell = { background: "var(--ql-surface-2,#eeede8)", borderRadius: "var(--ql-r-3,16px)", padding: "12px 14px" } as const
  const small = { fontSize: "var(--ql-t-12,.75rem)", color: "var(--ql-text-3,#6d6b64)" } as const
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box", fontFamily: "var(--ql-font,system-ui,sans-serif)", color: "var(--ql-text,#111110)" }}>
      <div style={{ position: "relative", width: "min(1000px,100%)", minHeight: 560, background: "var(--ql-surface-1,#faf9f6)", borderRadius: "var(--ql-r-4,24px)", boxShadow: "var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28))", overflow: "hidden", boxSizing: "border-box" }}>
        <div style={{ height: 14, background: "var(--ql-accent,#111110)" }} />
        <DynamicNotch top={14} />
        <div style={{ padding: "96px clamp(20px,5vw,56px) 40px" }}>
          <div style={{ ...small, letterSpacing: ".04em", textTransform: "uppercase" }}>Tuesday</div>
          <h2 style={{ margin: "6px 0 24px", fontFamily: "var(--ql-font-display,inherit)", fontWeight: 500, fontSize: "var(--ql-t-40,2.5rem)", letterSpacing: "-.03em", lineHeight: 1.05 }}>Day review</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(88px,1fr))", gap: 12, marginBottom: 20 }}>
            <div style={cell}><div style={small}>Net</div><div style={{ fontSize: "max(var(--ql-t-20,1.25rem), min(3vw, var(--ql-t-28,1.75rem)))", fontWeight: 500, letterSpacing: "-.02em", color: net > 0 ? "var(--ql-up,#0b6e4d)" : "var(--ql-down,#b3261e)" }}>{fmtR(net)}</div></div>
            <div style={cell}><div style={small}>Trades</div><div style={{ fontSize: "max(var(--ql-t-20,1.25rem), min(3vw, var(--ql-t-28,1.75rem)))", fontWeight: 500, letterSpacing: "-.02em" }}>{TRADES.length}</div></div>
            <div style={cell}><div style={small}>Streak</div><div style={{ fontSize: "max(var(--ql-t-20,1.25rem), min(3vw, var(--ql-t-28,1.75rem)))", fontWeight: 500, letterSpacing: "-.02em" }}>6 days</div></div>
          </div>
          <div style={{ borderRadius: "var(--ql-r-3,16px)", boxShadow: "var(--ql-ring,0 0 0 1px rgba(17,17,16,.09))" }}>
            {TRADES.map((x, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, minHeight: 56, padding: "0 18px", borderTop: i ? "1px solid var(--ql-hairline,rgba(17,17,16,.1))" : 0, fontSize: "var(--ql-t-14,.875rem)" }}>
                <b style={{ fontWeight: 600, width: 28 }}>{x.sym}</b>
                <span style={{ color: "var(--ql-text-2,#4a4944)", flex: 1 }}>{x.side}</span>
                <span style={small}>{x.t}</span>
                <span style={{ width: 64, textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 500, color: x.r > 0 ? "var(--ql-up,#0b6e4d)" : "var(--ql-down,#b3261e)" }}>{fmtR(x.r)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
