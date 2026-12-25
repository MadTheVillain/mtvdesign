// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import React, { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react"

export type ProfileMenuItem = {
  label: string
  icon?: ReactNode
  onSelect?: () => void
  /** Red row, for sign out. */
  danger?: boolean
}
export type ProfileMenuTheme = "light" | "dark" | "system"

export type ProfileMenuProps = {
  name?: string
  /** Quiet line under the name. */
  subtitle?: string
  /** Small tag after the name, with an up-colored dot. "" hides it. */
  badge?: string
  /** Menu groups. A divider is drawn between groups. */
  sections?: ProfileMenuItem[][]
  /** "system" follows the page (the nearest data-theme above). */
  defaultTheme?: ProfileMenuTheme
  theme?: ProfileMenuTheme
  onThemeChange?: (theme: ProfileMenuTheme) => void
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onItemSelect?: (item: ProfileMenuItem) => void
  closeOnSelect?: boolean
  /** Card width in px. */
  width?: number
  className?: string
  style?: CSSProperties
}

const ic = (d: ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg>
const SECTIONS: ProfileMenuItem[][] = [
  [
    { label: "Today's plan", icon: ic(<><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16" /></>) },
    { label: "Trade journal", icon: ic(<><path d="M5 4.5A1.5 1.5 0 0 1 6.500 3H19v16H6.500A1.500 1.500 0 0 0 5 20.500z" /><path d="M5 20.500A1.500 1.500 0 0 0 6.500 22H19M9 8h6" /></>) },
    { label: "Weekly review", icon: ic(<path d="M3 17l6-6 4 4 8-8M15 7h6v6" />) },
    { label: "Rules and limits", icon: ic(<><path d="M12 3l8 3v6c0 4.500-3.200 7.500-8 9-4.800-1.500-8-4.500-8-9V6z" /><path d="M9 12l2 2 4-4" /></>) },
  ],
  [
    { label: "Profile and accounts", icon: ic(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>) },
    { label: "Help and lessons", icon: ic(<><circle cx="12" cy="12" r="9" /><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.6.300-1 .9-1 1.600M12 17h.01" /></>) },
    { label: "Sign out", danger: true, icon: ic(<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 16l4-4-4-4M19 12H9" />) },
  ],
]
const THEMES: { t: ProfileMenuTheme; word: string; label: string }[] = [
  { t: "light", word: "Light", label: "Light theme" },
  { t: "dark", word: "Dark", label: "Dark theme" },
  { t: "system", word: "System", label: "Follow the page theme" },
]
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("")

const CSS = `
.qlpm-root{--i:var(--ql-text,#111110);--i3:var(--ql-text-3,#6d6b64);--s1:var(--ql-surface-1,#faf9f6);--s2:var(--ql-surface-2,#eeede8);--hl:var(--ql-hairline,rgba(17,17,16,.1));--ease:cubic-bezier(.16,1,.3,1);display:inline-block;max-width:100%;font-family:var(--ql-font,system-ui,sans-serif);color:var(--i);-webkit-font-smoothing:antialiased}
.qlpm-root *{box-sizing:border-box}
.qlpm-root button{font:inherit;color:inherit;background:none;border:0;margin:0;padding:0;cursor:pointer;text-align:left}
.qlpm-card{position:relative;width:var(--qlpm-w,280px);max-width:100%;isolation:isolate}
.qlpm-lift{position:absolute;inset:0;z-index:-1;pointer-events:none;filter:drop-shadow(0 0 .6px color-mix(in srgb,var(--i) 45%,transparent)) drop-shadow(0 18px 22px color-mix(in srgb,var(--i) 13%,transparent)) drop-shadow(0 3px 5px color-mix(in srgb,var(--i) 9%,transparent))}
.qlpm-goo{position:absolute;inset:0}
.qlpm-sh{position:absolute;left:0;top:0;border-radius:var(--ql-r-4,24px);background:var(--s1);will-change:transform}
.qlpm-defs{position:absolute;width:0;height:0}
.qlpm-gap{height:0;transition:height 550ms cubic-bezier(.34,1.4,.5,1)}
.qlpm-open .qlpm-gap{height:10px;transition-delay:160ms}
.qlpm-grow{display:grid;grid-template-rows:0fr;transition:grid-template-rows 500ms var(--ease)}
.qlpm-open .qlpm-grow{grid-template-rows:1fr}
.qlpm-grow-in{overflow:hidden;min-height:0;visibility:hidden;transition:visibility 0s 500ms}
.qlpm-open .qlpm-grow-in{visibility:visible;transition-delay:0s}
.qlpm-content{padding:8px;opacity:0;transform:translateY(10px);transition:opacity 250ms ease,transform 500ms var(--ease)}
.qlpm-open .qlpm-content{opacity:1;transform:none;transition-delay:30ms}
.qlpm-panel{position:relative;padding:2px 0 6px}
.qlpm-hl{position:absolute;left:0;right:0;top:0;border-radius:var(--ql-r-2,12px);background:var(--s2);opacity:0;pointer-events:none;transition:opacity var(--ql-m-fast,160ms) ease}
.qlpm-hl[data-on="true"]{opacity:1}
.qlpm-hl[data-slide="true"]{transition:opacity var(--ql-m-fast,160ms) ease,transform var(--ql-m-move,320ms) cubic-bezier(.22,.8,.24,1),height var(--ql-m-move,320ms) cubic-bezier(.22,.8,.24,1),background-color var(--ql-m-fast,160ms)}
.qlpm-hl[data-danger="true"]{background:var(--ql-down-wash,rgba(179,38,30,.1))}
.qlpm-group{position:relative;z-index:1}
.qlpm-sep{height:1px;margin:6px 12px;background:var(--hl)}
.qlpm-row{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:0 12px;border-radius:var(--ql-r-2,12px);font-size:var(--ql-t-14,.875rem);letter-spacing:-.006em;opacity:0;transform:translateY(6px);transition:opacity 300ms ease,transform 500ms var(--ease),color var(--ql-m-fast,160ms)}
.qlpm-open .qlpm-row{opacity:1;transform:none;transition-delay:var(--d,0ms),var(--d,0ms),0ms}
.qlpm-open .qlpm-row:active{transform:scale(.985);transition-delay:0ms}
.qlpm-row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.qlpm-row svg{width:17px;height:17px;flex:none;fill:none;stroke:var(--i3);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.qlpm-row[data-danger="true"]{color:var(--ql-down,#b3261e)}
.qlpm-row[data-danger="true"] svg{stroke:var(--ql-down,#b3261e)}
.qlpm-seg{position:relative;display:flex;padding:3px;border-radius:var(--ql-r-2,12px);background:var(--s2)}
.qlpm-thumb{position:absolute;top:3px;bottom:3px;left:3px;width:calc((100% - 6px) / 3);border-radius:calc(var(--ql-r-2,12px) - 3px);background:var(--s1);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09)),0 2px 4px color-mix(in srgb,var(--i) 10%,transparent);transition:transform 400ms cubic-bezier(.22,.8,.24,1)}
.qlpm-seg-btn{position:relative;z-index:1;flex:1;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:calc(var(--ql-r-2,12px) - 3px);font-size:var(--ql-t-13,.8125rem);font-weight:500;color:var(--i3);transition:color 250ms ease}
.qlpm-seg-btn[aria-checked="true"]{color:var(--i)}
.qlpm-me{display:flex;align-items:center;gap:12px;width:100%;min-height:64px;padding:12px 16px 12px 12px;border-radius:var(--ql-r-4,24px);transition:transform var(--ql-m-press,150ms) ease}
.qlpm-me:active{transform:scale(.985)}
.qlpm-avatar{width:40px;height:40px;flex:none;border-radius:50%;display:grid;place-items:center;font-size:var(--ql-t-13,.8125rem);font-weight:600;letter-spacing:.02em;color:var(--ql-on-accent,#faf9f6);background:linear-gradient(135deg,color-mix(in srgb,var(--i) 70%,var(--s1)),var(--i));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--s1) 20%,transparent)}
.qlpm-info{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
.qlpm-line{display:flex;align-items:center;gap:8px;min-width:0}
.qlpm-name{font-size:var(--ql-t-14,.875rem);font-weight:600;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qlpm-badge{display:inline-flex;align-items:center;gap:5px;flex:none;font-size:var(--ql-t-12,.75rem);color:var(--i3)}
.qlpm-badge i{width:6px;height:6px;border-radius:50%;background:var(--ql-up,#0b6e4d)}
.qlpm-sub{font-size:var(--ql-t-12,.75rem);color:var(--i3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qlpm-chev{width:16px;height:16px;flex:none;fill:none;stroke:var(--i3);stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;transform:rotate(180deg);transition:transform 400ms cubic-bezier(.22,.8,.24,1)}
.qlpm-open .qlpm-chev{transform:none}
.qlpm-root :focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:2px}
.qlpm-row:focus-visible,.qlpm-seg-btn:focus-visible{outline-offset:-2px}
@media (hover:hover){.qlpm-seg-btn:hover{color:var(--i)}.qlpm-me:hover .qlpm-chev{stroke:var(--i)}}
@media (prefers-reduced-motion:reduce){.qlpm-root *{transition-duration:1ms!important;transition-delay:0ms!important}}
`

export default function ProfileMenu({
  name = "Demo Trader",
  subtitle = "Evaluation, day 12",
  badge = "6 day streak",
  sections = SECTIONS,
  defaultTheme = "system",
  theme: themeProp,
  onThemeChange,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  onItemSelect,
  closeOnSelect = true,
  width = 280,
  className,
  style,
}: ProfileMenuProps) {
  const uid = useId().replace(/:/g, "")
  const [openState, setOpenState] = useState(defaultOpen)
  const open = openProp ?? openState
  const [themeState, setThemeState] = useState<ProfileMenuTheme>(defaultTheme)
  const theme = themeProp ?? themeState
  const [hl, setHl] = useState({ top: 0, height: 44, on: false, danger: false, slide: false })
  const card = useRef<HTMLDivElement>(null)
  const grow = useRef<HTMLDivElement>(null)
  const me = useRef<HTMLButtonElement>(null)
  const shPanel = useRef<HTMLDivElement>(null)
  const shMe = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const keyboard = useRef(false)
  const latest = useRef({ open, onOpenChange, openProp })
  latest.current = { open, onOpenChange, openProp }

  const setOpen = (v: boolean) => {
    if (v === latest.current.open) return
    if (latest.current.openProp === undefined) setOpenState(v)
    latest.current.onOpenChange?.(v)
  }
  const pickTheme = (t: ProfileMenuTheme) => {
    if (themeProp === undefined) setThemeState(t)
    onThemeChange?.(t)
  }

  // close on outside press or Escape
  useEffect(() => {
    const down = (e: PointerEvent) => { if (card.current && !card.current.contains(e.target as Node)) setOpenRef.current(false) }
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && latest.current.open) { setOpenRef.current(false); me.current?.focus() }
    }
    document.addEventListener("pointerdown", down)
    document.addEventListener("keydown", key)
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key) }
  }, [])
  const setOpenRef = useRef(setOpen)
  setOpenRef.current = setOpen

  // the highlight rests when the menu closes; keyboard opening moves focus to the first row
  useEffect(() => {
    if (!open) { setHl((h) => ({ ...h, on: false, slide: false })); return }
    if (keyboard.current) { keyboard.current = false; panel.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus() }
  }, [open])

  // the liquid: two soft shapes follow the menu and the profile row. A goo filter melts them together while they are close.
  useEffect(() => {
    const el = card.current
    if (!el) return
    const place = () => {
      const c = el.getBoundingClientRect()
      const set = (sh: HTMLDivElement | null, t: Element | null) => {
        if (!sh || !t) return
        const b = t.getBoundingClientRect()
        sh.style.transform = `translate(${b.left - c.left}px,${b.top - c.top}px)`
        sh.style.width = b.width + "px"
        sh.style.height = b.height + "px"
      }
      set(shPanel.current, grow.current)
      set(shMe.current, me.current)
    }
    let raf = 0
    const t0 = performance.now()
    const loop = (t: number) => { place(); if (t - t0 < 900) raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    const ro = new ResizeObserver(place)
    ro.observe(el)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [open])

  const slideTo = (el: HTMLElement, danger: boolean) =>
    setHl((h) => ({ top: el.offsetTop + ((el.parentElement as HTMLElement | null)?.offsetTop ?? 0), height: el.offsetHeight, on: true, danger, slide: h.on }))

  const onMenuKey = (e: React.KeyboardEvent) => {
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])
    const at = items.indexOf(document.activeElement as HTMLElement)
    const to = e.key === "ArrowDown" ? at + 1 : e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : null
    if (to === null || !items.length) return
    e.preventDefault()
    items[(to + items.length) % items.length].focus()
  }
  const onThemeKey = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0
    if (!d) return
    e.preventDefault()
    const i = (THEMES.findIndex((x) => x.t === theme) + d + THEMES.length) % THEMES.length
    pickTheme(THEMES[i].t)
    ;(e.currentTarget.children[i + 1] as HTMLElement | undefined)?.focus()
  }

  const themeIdx = Math.max(0, THEMES.findIndex((x) => x.t === theme))
  return (
    <div
      className={`qlpm-root${open ? " qlpm-open" : ""}${className ? " " + className : ""}`}
      data-theme={theme === "system" ? undefined : theme}
      style={{ ["--qlpm-w" as string]: width + "px", ...style }}
    >
      <style>{CSS}</style>
      <div ref={card} className="qlpm-card">
        <svg className="qlpm-defs" aria-hidden="true">
          <filter id={`qlpm-goo-${uid}`}><feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b" /><feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" /></filter>
        </svg>
        <div className="qlpm-lift" aria-hidden="true">
          <div className="qlpm-goo" style={{ filter: `url(#qlpm-goo-${uid})` }}><div ref={shPanel} className="qlpm-sh" /><div ref={shMe} className="qlpm-sh" /></div>
        </div>
        <div ref={grow} className="qlpm-grow">
          <div className="qlpm-grow-in">
            <div className="qlpm-content">
              <div ref={panel} className="qlpm-panel" role="menu" aria-label="Account" onKeyDown={onMenuKey} onPointerLeave={() => setHl((h) => ({ ...h, on: false }))}>
                <div className="qlpm-hl" data-on={hl.on} data-slide={hl.slide} data-danger={hl.danger} style={{ transform: `translateY(${hl.top}px)`, height: hl.height }} />
                {sections.map((sec, si) => (
                  <div key={si} className="qlpm-group" role="group">
                    {si > 0 && <div className="qlpm-sep" role="separator" />}
                    {sec.map((it, ii) => (
                      <button
                        key={ii}
                        type="button"
                        role="menuitem"
                        className="qlpm-row"
                        data-danger={!!it.danger}
                        style={{ ["--d" as string]: `${(sections.length - si) * 30 + (sec.length - ii) * 26}ms` }}
                        onPointerEnter={(e) => slideTo(e.currentTarget, !!it.danger)}
                        onFocus={(e) => slideTo(e.currentTarget, !!it.danger)}
                        onClick={() => { it.onSelect?.(); onItemSelect?.(it); if (closeOnSelect) { setOpen(false); me.current?.focus() } }}
                      >
                        {it.icon}
                        <span>{it.label}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
              <div className="qlpm-seg" role="radiogroup" aria-label="Theme" onKeyDown={onThemeKey}>
                <div className="qlpm-thumb" style={{ transform: `translateX(${themeIdx * 100}%)` }} />
                {THEMES.map((x) => (
                  <button key={x.t} type="button" role="radio" aria-checked={theme === x.t} aria-label={x.label} tabIndex={theme === x.t ? 0 : -1} className="qlpm-seg-btn" onClick={() => pickTheme(x.t)}>
                    {x.word}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="qlpm-gap" />
        <button
          ref={me}
          type="button"
          className="qlpm-me"
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={(e) => { keyboard.current = e.detail === 0; setOpen(!latest.current.open) }}
        >
          <span className="qlpm-avatar" aria-hidden="true">{initials(name)}</span>
          <span className="qlpm-info">
            <span className="qlpm-line">
              <span className="qlpm-name">{name}</span>
              {badge && <span className="qlpm-badge"><i />{badge}</span>}
            </span>
            {subtitle && <span className="qlpm-sub">{subtitle}</span>}
          </span>
          <svg className="qlpm-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.500 10 8 6.500 11.500 10" /></svg>
        </button>
      </div>
    </div>
  )
}

const NAV = ["Today", "Trades", "Review"]
const BARS = [38, 56, 44, 72, 30, 64, 52]

export function Demo() {
  const sk = { background: "var(--ql-surface-2,#eeede8)", borderRadius: "var(--ql-r-2,12px)" } as const
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box", fontFamily: "var(--ql-font,system-ui,sans-serif)", color: "var(--ql-text,#111110)" }}>
      <div style={{ display: "flex", width: "min(960px,100%)", height: "min(704px,calc(100dvh - 48px))", minHeight: 680, background: "var(--ql-surface-1,#faf9f6)", borderRadius: "var(--ql-r-4,24px)", boxShadow: "var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28))", overflow: "hidden" }}>
        <aside style={{ width: 312, maxWidth: "100%", flex: "none", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 20, background: "var(--ql-bg,#f3f2ee)", borderRight: "1px solid var(--ql-hairline,rgba(17,17,16,.1))", boxSizing: "border-box" }}>
          <div>
            <div style={{ fontWeight: 600, letterSpacing: "-.03em", fontSize: "var(--ql-t-20,1.25rem)", padding: "4px 12px 16px" }}>quantlab</div>
            {NAV.map((n, i) => (
              <div key={n} style={{ padding: "11px 12px", borderRadius: "var(--ql-r-2,12px)", fontSize: "var(--ql-t-14,.875rem)", background: i === 0 ? "var(--ql-surface-2,#eeede8)" : "none", color: i === 0 ? "var(--ql-text,#111110)" : "var(--ql-text-3,#6d6b64)", fontWeight: i === 0 ? 600 : 400 }}>{n}</div>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end" }}>
            <ProfileMenu defaultOpen width={272} />
          </div>
        </aside>
        <main style={{ flex: 1, minWidth: 0, padding: 40, display: "grid", gap: 16, alignContent: "start" }} className="qlpm-demo-main" aria-hidden="true">
          <div style={{ ...sk, width: 180, height: 28 }} />
          <div style={{ display: "flex", gap: 12 }}>{[0, 1, 2].map((i) => <div key={i} style={{ ...sk, flex: 1, height: 88 }} />)}</div>
          <div style={{ ...sk, height: 220, display: "flex", alignItems: "flex-end", gap: 14, padding: 24 }}>
            {BARS.map((h, i) => <div key={i} style={{ flex: 1, height: h + "%", borderRadius: 8, background: "color-mix(in srgb, var(--ql-text,#111110) 14%, transparent)" }} />)}
          </div>
          <div style={{ ...sk, height: 56 }} />
          <div style={{ ...sk, height: 56 }} />
        </main>
      </div>
      <style>{`@media (max-width:720px){.qlpm-demo-main{display:none!important}aside{width:100%!important}}`}</style>
    </div>
  )
}
