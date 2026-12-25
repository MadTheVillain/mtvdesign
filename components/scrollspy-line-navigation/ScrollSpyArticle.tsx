// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import React, { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react"

export type ScrollSpySection = {
  id: string
  /** Short name, shown beside the line. */
  label: string
  title: string
  paragraphs: string[]
  /** Optional boxed example under the paragraphs. */
  note?: { title: string; rows: [string, string][] }
}

export type ScrollSpyArticleProps = {
  sections?: ScrollSpySection[]
  kicker?: string
  title?: string
  meta?: string
  /** CSS height of the reading area. The article scrolls inside it. */
  height?: string | number
  /** Index of the section to show on first render. */
  initialSection?: number
  /** Scroll animation length in ms. */
  scrollDuration?: number
  /** Space kept above a heading after a jump, in px. */
  offset?: number
  /** A line was pressed. */
  onNavigate?: (id: string) => void
  /** The section in view changed. */
  onSectionChange?: (id: string) => void
  className?: string
  style?: CSSProperties
}

const SECTIONS: ScrollSpySection[] = [
  {
    id: "stop",
    label: "The stop",
    title: "Start with the stop",
    paragraphs: [
      "Before you think about size, find the price where your idea is wrong. That price is your stop. It comes from the chart, not from how much you would like to risk.",
      "If the stop is too far away for your plan, the answer is a smaller size or no trade. It is never a closer stop that the market will not respect.",
    ],
  },
  {
    id: "one-r",
    label: "One R",
    title: "One R is your risk",
    paragraphs: [
      "One R is the amount you lose if the stop is hit. Pick it once, write it down, and keep it the same across trades. A win of 2R then means you made twice what you risked.",
      "Journaling in R makes days comparable. A quiet day and a busy day can be read side by side, whatever the contract or the account.",
    ],
  },
  {
    id: "size",
    label: "The size",
    title: "Work out the size",
    paragraphs: [
      "Divide the money you risk by the money lost per contract at the stop. Round down, never up. If the result is zero contracts, skip the trade.",
    ],
    note: {
      title: "Made-up example",
      rows: [["Risk per trade (1R)", "$100"], ["Stop distance", "2 points"], ["Loss per contract at the stop", "$10"], ["Size", "10 contracts"]],
    },
  },
  {
    id: "rule",
    label: "The rule",
    title: "Check it against your rules",
    paragraphs: [
      "Look at your limits before you click. If a loss would take you past your daily limit, cut the size until it fits. Your rules were set on a calm day for a reason.",
      "Keep the unit of each rule in mind. A limit in R and a limit in dollars are two different checks, so run both.",
    ],
  },
  {
    id: "note",
    label: "Write it down",
    title: "Write it down",
    paragraphs: [
      "Log the stop, the size and the planned R before the trade, then the result after. In your weekly review, look for the days where the plan and the size did not match.",
      "That gap is where most of the lessons are.",
    ],
  },
]

const ease = (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2)
const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect

const CSS = `
.qlspy-root{--i:var(--ql-text,#111110);--i2:var(--ql-text-2,#4a4944);--i3:var(--ql-text-3,#6d6b64);--s2:var(--ql-surface-2,#eeede8);--s3:var(--ql-surface-3,#e5e3dc);--hl:var(--ql-hairline,rgba(17,17,16,.1));position:relative;width:100%;font-family:var(--ql-font,system-ui,sans-serif);color:var(--i2);background:var(--ql-surface-1,#faf9f6)}
.qlspy-root *{box-sizing:border-box}
.qlspy-stage{position:absolute;inset:0;container-type:size}
.qlspy-scroll{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none;overscroll-behavior:contain}
.qlspy-scroll::-webkit-scrollbar{display:none}
.qlspy-scroll:focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:-2px}
.qlspy-nav{position:absolute;left:5cqw;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;z-index:3}
.qlspy-line{position:relative;display:flex;align-items:center;width:44px;height:44px;text-decoration:none;color:inherit;border-radius:var(--ql-r-1,8px)}
.qlspy-line::before{content:"";display:block;width:8px;height:2px;border-radius:2px;background:color-mix(in srgb,var(--i) 22%,transparent);transition:width var(--ql-m-move,320ms) cubic-bezier(.25,.46,.45,.94),background-color var(--ql-m-move,320ms)}
.qlspy-line:hover::before,.qlspy-line[data-hover="true"]::before,.qlspy-line:focus-visible::before{width:14px;background:var(--i3)}
.qlspy-line[aria-current="true"]::before{width:22px;background:var(--i)}
.qlspy-line::after{content:attr(data-title);position:absolute;left:34px;top:50%;max-width:130px;overflow:hidden;text-overflow:ellipsis;transform:translate(-8px,-50%);opacity:0;pointer-events:none;font-size:var(--ql-t-12,.75rem);font-weight:500;color:var(--i3);white-space:nowrap;transition:opacity var(--ql-m-move,320ms) ease,transform var(--ql-m-move,320ms) ease}
.qlspy-line[aria-current="true"]::after{opacity:.75;transform:translate(0,-50%)}
.qlspy-line:hover::after,.qlspy-line:focus-visible::after{opacity:1;transform:translate(0,-50%);color:var(--i)}
.qlspy-line:focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:2px}
.qlspy-main{max-width:620px;margin:0 auto;padding:72px 28px 120px}
.qlspy-kicker{font-size:var(--ql-t-12,.75rem);font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--i3)}
.qlspy-title{margin:10px 0 8px;font-family:var(--ql-font-display,inherit);font-weight:500;font-size:var(--ql-t-40,2.5rem);line-height:1.04;letter-spacing:-.03em;color:var(--i);text-wrap:balance}
.qlspy-meta{font-size:var(--ql-t-13,.8125rem);color:var(--i3)}
.qlspy-art{position:relative;margin:28px 0 12px;height:200px;border-radius:var(--ql-r-3,16px);overflow:hidden;box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09));background:radial-gradient(color-mix(in srgb,var(--i) 20%,transparent) 1px,transparent 1.600px) 0 0/14px 14px,linear-gradient(135deg,var(--s2),var(--s3))}
.qlspy-art svg{position:absolute;inset:0;width:100%;height:100%}
.qlspy-sec{padding:44px 0 24px;min-height:52cqh;scroll-margin-top:24px}
.qlspy-sec h2{margin:0 0 16px;font-family:var(--ql-font-display,inherit);font-size:var(--ql-t-28,1.75rem);font-weight:500;letter-spacing:-.025em;line-height:1.12;color:var(--i)}
.qlspy-sec p{margin:0 0 18px;font-size:var(--ql-t-16,1rem);line-height:1.7;letter-spacing:-.005em;text-wrap:pretty}
.qlspy-note{margin:8px 0 18px;padding:6px 18px;border-radius:var(--ql-r-3,16px);background:var(--s2);font-size:var(--ql-t-14,.875rem)}
.qlspy-note b{display:block;padding:10px 0 4px;font-size:var(--ql-t-12,.75rem);font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--i3)}
.qlspy-note div{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-top:1px solid var(--hl)}
.qlspy-note div:first-of-type{border-top:0}
.qlspy-note span:last-child{font-weight:600;color:var(--i);font-variant-numeric:tabular-nums}
@container (max-width:768px){
.qlspy-nav{left:0;right:0;top:0;transform:none;flex-direction:row;justify-content:center;height:48px;background:color-mix(in srgb,var(--ql-surface-1,#faf9f6) 88%,transparent);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 1px 0 var(--hl)}
.qlspy-line{justify-content:center}
.qlspy-line::after{display:none}
.qlspy-main{padding:84px 20px 96px}
.qlspy-title{font-size:var(--ql-t-28,1.75rem)}
.qlspy-art{height:150px}
}
@media (prefers-reduced-motion:reduce){.qlspy-line::before,.qlspy-line::after{transition-duration:1ms!important}}
`

const BARS = [1.2, -1, 0.8, 2.4, -1, 1.6]

export default function ScrollSpyArticle({
  sections = SECTIONS,
  kicker = "Lesson 3",
  title = "Sizing a trade in R",
  meta = "4 min read",
  height = "100%",
  initialSection,
  scrollDuration = 1000,
  offset = 100,
  onNavigate,
  onSectionChange,
  className,
  style,
}: ScrollSpyArticleProps) {
  const scroller = useRef<HTMLDivElement>(null)
  const secs = useRef<(HTMLElement | null)[]>([])
  const [active, setActive] = useState(sections[initialSection ?? 0]?.id ?? "")
  const activeRef = useRef(active)
  const anim = useRef(0)
  const cb = useRef({ onNavigate, onSectionChange })
  cb.current = { onNavigate, onSectionChange }

  const stopAnim = () => cancelAnimationFrame(anim.current)

  useIso(() => {
    const sc = scroller.current, el = initialSection === undefined ? null : secs.current[initialSection]
    if (sc && el) sc.scrollTop = Math.max(0, el.offsetTop - offset)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // scroll spy: the detection line sits one third down the scroller
  useEffect(() => {
    const sc = scroller.current
    if (!sc) return
    const update = () => {
      const pos = sc.scrollTop + sc.clientHeight / 3
      let cur = ""
      secs.current.forEach((s, i) => { if (s && pos >= s.offsetTop && pos < s.offsetTop + s.offsetHeight) cur = sections[i].id })
      if (sc.clientHeight + sc.scrollTop >= sc.scrollHeight - 50) cur = sections[sections.length - 1]?.id ?? cur
      if (cur && cur !== activeRef.current) { activeRef.current = cur; setActive(cur); cb.current.onSectionChange?.(cur) }
    }
    sc.addEventListener("scroll", update, { passive: true })
    // the person takes over: stop the animated jump
    const events = ["wheel", "touchstart", "pointerdown"] as const
    events.forEach((e) => sc.addEventListener(e, stopAnim, { passive: true }))
    update()
    return () => { sc.removeEventListener("scroll", update); events.forEach((e) => sc.removeEventListener(e, stopAnim)); stopAnim() }
  }, [sections])

  const go = (i: number) => {
    const sc = scroller.current, el = secs.current[i]
    if (!sc || !el) return
    stopAnim()
    const target = Math.max(0, Math.min(sc.scrollHeight - sc.clientHeight, el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - offset))
    const start = sc.scrollTop, dist = target - start
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { sc.scrollTop = target; return }
    let t0 = 0
    const step = (ts: number) => {
      t0 = t0 || ts
      const p = Math.min((ts - t0) / scrollDuration, 1)
      sc.scrollTop = start + dist * ease(p)
      if (p < 1) anim.current = requestAnimationFrame(step)
    }
    anim.current = requestAnimationFrame(step)
  }

  return (
    <div className={`qlspy-root${className ? " " + className : ""}`} style={{ height, ...style }}>
      <style>{CSS}</style>
      <div className="qlspy-stage">
        <nav className="qlspy-nav" aria-label="Sections">
          {sections.map((s, i) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              data-title={s.label}
              aria-label={s.label}
              aria-current={active === s.id ? "true" : undefined}
              className="qlspy-line"
              onClick={(e) => { e.preventDefault(); go(i); cb.current.onNavigate?.(s.id) }}
            />
          ))}
        </nav>
        <div className="qlspy-scroll" ref={scroller} tabIndex={0} role="region" aria-label={title}>
          <article className="qlspy-main">
            <header>
              <div className="qlspy-kicker">{kicker}</div>
              <h1 className="qlspy-title">{title}</h1>
              <div className="qlspy-meta">{meta}</div>
              <div className="qlspy-art" aria-hidden="true">
                <svg viewBox="0 0 560 200" preserveAspectRatio="xMidYMid meet">
                  <line x1="0" x2="560" y1="130" y2="130" stroke="currentColor" strokeOpacity=".35" strokeDasharray="3 5" />
                  {BARS.map((r, i) => {
                    const h = Math.abs(r) * 42
                    return <rect key={i} x={50 + i * 84} y={r >= 0 ? 130 - h : 130} width="46" height={h} rx="10" style={{ fill: r >= 0 ? "var(--ql-up,#0b6e4d)" : "var(--ql-down,#b3261e)" }} opacity=".9" />
                  })}
                </svg>
              </div>
            </header>
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="qlspy-sec" ref={(el) => { secs.current[i] = el }}>
                <h2>{s.title}</h2>
                {s.paragraphs.map((p, j) => <p key={j}>{p}</p>)}
                {s.note && (
                  <div className="qlspy-note">
                    <b>{s.note.title}</b>
                    {s.note.rows.map(([k, v]) => <div key={k}><span>{k}</span><span>{v}</span></div>)}
                  </div>
                )}
              </section>
            ))}
          </article>
        </div>
      </div>
    </div>
  )
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box" }}>
      <div style={{ width: "min(1040px,100%)", height: "min(700px,calc(100dvh - 48px))", borderRadius: "var(--ql-r-4,24px)", overflow: "hidden", boxShadow: "var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28))" }}>
        <ScrollSpyArticle />
      </div>
    </div>
  )
}
