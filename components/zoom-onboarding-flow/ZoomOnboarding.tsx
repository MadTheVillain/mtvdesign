// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import React, { useEffect, useLayoutEffect, useRef, useState } from "react"

export type StepId = "journal" | "account" | "rule"
export type SetupValue = { journal: string; market: string; account: string; kind: string; rule: string; limit: number }
export type RuleOption = { id: string; label: string; min: number; max: number; start: number; format: (n: number) => string }
export type StepWords = { word: string; title: string; text: string }

export type ZoomOnboardingProps = {
  /** Markets to pick from. */
  markets?: string[]
  /** Account types to pick from. */
  kinds?: string[]
  /** Rules to pick from. */
  rules?: RuleOption[]
  /** Pill word, title and line of each step. */
  words?: Partial<Record<StepId, Partial<StepWords>>>
  /** Every other word. */
  text?: Partial<typeof TEXT>
  defaultValue?: Partial<SetupValue>
  defaultStep?: number
  onChange?: (value: SetupValue) => void
  onStepChange?: (step: StepId, index: number) => void
  /** After the last step. May be async. Throw to stay on the step and show an error. */
  onFinish?: (value: SetupValue) => void | Promise<void>
  /** The main button of the ready screen. May be async. */
  onOpen?: (value: SetupValue) => void | Promise<void>
  onStartOver?: () => void
  /** Spinners show at least this long, in ms. */
  loadTime?: number
  /** Any CSS height of the card. */
  height?: string | number
  className?: string
  style?: React.CSSProperties
}

const STEPS: StepId[] = ["journal", "account", "rule"]
const WORDS: Record<StepId, StepWords> = {
  journal: { word: "Journal", title: "Name your journal", text: "Pick the market you trade most. You can add more later." },
  account: { word: "Account", title: "Add your first account", text: "A prop firm evaluation, a funded account or your own money." },
  rule: { word: "Rule", title: "Set one rule", text: "You choose it, you can change it any time. We never decide for you." },
}
const MARKETS = ["ES", "NQ", "CL", "GC"]
const KINDS = ["Evaluation", "Funded", "Own capital"]
const RULES: RuleOption[] = [
  { id: "loss", label: "Max daily loss", min: 1, max: 4, start: 2, format: (n) => `${n}R` },
  { id: "trades", label: "Max trades per day", min: 1, max: 8, start: 3, format: (n) => `${n} ${n === 1 ? "trade" : "trades"}` },
  { id: "streak", label: "Stop after losses in a row", min: 1, max: 4, start: 2, format: (n) => `${n} ${n === 1 ? "loss" : "losses"}` },
]
const TEXT = {
  next: "Continue", finish: "Finish", back: "Back", journalName: "Journal name", market: "Market", accountName: "Account name", kind: "Account type", rule: "Rule", limit: "Limit",
  less: "Lower the limit", more: "Raise the limit", notSaved: "That did not work. Please try again.", readyTitle: "Your journal is ready", open: "Open journal", startOver: "Start over", steps: "Steps",
  yourJournal: "Your journal", today: "Today", trades: "Trades", review: "Review", accounts: "Accounts", noAccount: "No account yet", rules: "Rules", noRule: "No rule yet",
  net: "Net", streak: "Streak", noTrades: "No trades yet. Import a file or log one.", used: (f: string) => `0 of ${f} used`,
  step: (n: number, total: number, word: string) => `Step ${n} of ${total}, ${word}`,
  summary: (v: SetupValue, rule: string) => `${v.journal.trim() || "Your journal"} follows ${v.market}. ${v.account.trim() || "Your account"} is added, with the rule: ${rule}.`,
}

type Part = "journal" | "account" | "rule"
/** The part left bright, the zoom, the thing the camera looks at, where it lands (px), the fog width (wide, phone). */
const SHOT: Record<StepId, { on: Part; zoom: number; look: "window" | "rule"; at: [number, number]; fog: [number, number] }> = {
  journal: { on: "journal", zoom: 2.05, look: "window", at: [92, 150], fog: [240, 110] },
  account: { on: "account", zoom: 1.75, look: "window", at: [92, 84], fog: [240, 110] },
  rule: { on: "rule", zoom: 1.55, look: "rule", at: [84, 150], fog: [160, 40] },
}

const CSS = `
.qlzo{--i:var(--ql-text,#111110);--i2:var(--ql-text-2,#4a4944);--i3:var(--ql-text-3,#6d6b64);--s1:var(--ql-surface-1,#faf9f6);--s2:var(--ql-surface-2,#eeede8);--s3:var(--ql-surface-3,#e5e3dc);--hl:var(--ql-hairline,rgba(17,17,16,.1));--hs:var(--ql-hairline-strong,rgba(17,17,16,.22));--cam:cubic-bezier(.5,.02,.12,1);--sl:cubic-bezier(.2,1,.25,1);position:relative;width:100%;color:var(--i);font:400 var(--ql-t-16,1rem)/1.45 var(--ql-font,system-ui,sans-serif);letter-spacing:-.01em;text-align:left;-webkit-font-smoothing:antialiased}
:where(.qlzo) *,:where(.qlzo) *::before,:where(.qlzo) *::after{box-sizing:border-box}
:where(.qlzo) :is(h2,h3,h4,p){margin:0;font:inherit}
:where(.qlzo) :is(button,input){font:inherit;letter-spacing:inherit;color:inherit;background:none;border:0;margin:0;padding:0;border-radius:0;text-align:inherit;appearance:none}
:where(.qlzo) button{cursor:pointer;touch-action:manipulation}
:where(.qlzo) svg{display:block;flex:none}
.qlzo :focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:2px}
.qlzo-frame{container:qlzo/size;width:100%;height:var(--h,680px)}
.qlzo-app{position:relative;width:100%;height:100%;background:var(--s1);border-radius:var(--ql-r-4,24px);box-shadow:var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28));overflow:hidden}
.qlzo-L{position:absolute;z-index:3;inset:0 auto 0 0;width:440px;padding:44px 0 40px 52px;display:flex;flex-direction:column;overflow:hidden auto;scrollbar-width:none;transition:opacity .3s,transform .8s var(--cam),visibility 0s}
.qlzo-fin .qlzo-L{opacity:0;transform:translateX(-80px);visibility:hidden;transition:opacity .25s,transform .8s var(--cam),visibility .25s}
.qlzo-top{display:flex;align-items:center;height:30px;flex:none}
.qlzo-dt{display:flex;align-items:center;margin-left:-4px}
.qlzo-dt button{display:flex;align-items:center;height:44px;padding:0 4px}
.qlzo-dt button:disabled{cursor:default}
.qlzo-dt i{height:12px;min-width:12px;border-radius:15px;background:var(--s3);display:grid;grid-template-columns:0fr;align-items:center;font-style:normal;transition:height .5s var(--sl),grid-template-columns .5s var(--sl),padding .5s var(--sl),background-color .3s}
.qlzo-dt b{overflow:hidden;min-width:0;white-space:nowrap;font-weight:500;font-size:var(--ql-t-13,.8125rem);line-height:30px;color:var(--ql-on-accent,#faf9f6);opacity:0;transition:opacity .15s}
.qlzo-dt [aria-current] i{height:30px;grid-template-columns:1fr;padding:0 14px;background:var(--ql-accent,#111110)}
.qlzo-dt [aria-current] b{opacity:1;transition:opacity .3s .15s}
.qlzo-mid{flex:1 0 auto;padding-top:56px;width:348px}
.qlzo-mid>*{animation:qlzo-in .55s var(--sl) both}
.qlzo-mid>.qlzo-sub{animation-delay:.05s}
.qlzo-mid>.qlzo-f{animation-delay:.1s}
@keyframes qlzo-in{from{opacity:0;transform:translateY(14px)}}
.qlzo-hh{font-family:var(--ql-font-display,inherit);font-weight:500;font-size:var(--ql-t-40,2.5rem);line-height:1.06;letter-spacing:-.03em;text-wrap:balance}
.qlzo-sub{color:var(--i3);margin-top:12px;line-height:1.45;text-wrap:pretty}
.qlzo-f{margin-top:30px;display:grid;gap:12px}
.qlzo-fl{position:relative;display:block}
.qlzo-in{height:56px;width:100%;border-radius:var(--ql-r-2,12px);box-shadow:inset 0 0 0 1px var(--hs);background:var(--s1);padding:20px 16px 4px;line-height:1.2;transition:box-shadow var(--ql-m-fast,160ms)}
.qlzo-in:focus{box-shadow:inset 0 0 0 2px var(--i)}
.qlzo-fl>span{position:absolute;left:17px;top:17px;line-height:22px;color:var(--i3);pointer-events:none;transform-origin:0 0;transition:transform .15s ease-in}
.qlzo-in:focus~span,.qlzo-in:not(:placeholder-shown)~span{transform:translateY(-9px) scale(.76)}
.qlzo-lab{font-size:var(--ql-t-12,.75rem);font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--i3);margin-top:4px}
.qlzo-ch{display:grid;gap:8px;grid-template-columns:repeat(var(--n),1fr)}
.qlzo-ch button{min-height:48px;border-radius:var(--ql-r-2,12px);box-shadow:inset 0 0 0 1px var(--hs);display:flex;align-items:center;justify-content:center;transition:box-shadow var(--ql-m-fast,160ms),transform var(--ql-m-press,150ms),background-color var(--ql-m-fast,160ms)}
.qlzo-ch button:active{transform:scale(.98)}
.qlzo-ch [aria-checked=true]{box-shadow:inset 0 0 0 2px var(--i);background:var(--s2)}
.qlzo-ch.qlzo-li button{justify-content:space-between;padding:0 16px}
.qlzo-ch.qlzo-li button::after{content:"";width:20px;height:20px;border-radius:50%;box-shadow:inset 0 0 0 1.5px var(--hs);transition:box-shadow var(--ql-m-fast,160ms),background-color var(--ql-m-fast,160ms)}
.qlzo-ch.qlzo-li [aria-checked=true]::after{box-shadow:inset 0 0 0 6px var(--ql-accent,#111110),inset 0 0 0 20px var(--ql-on-accent,#faf9f6)}
.qlzo-step{display:flex;align-items:center;justify-content:space-between;min-height:56px;padding:0 6px 0 16px;border-radius:var(--ql-r-2,12px);background:var(--s2)}
.qlzo-step output{font-size:var(--ql-t-20,1.25rem);font-weight:500;letter-spacing:-.02em;font-variant-numeric:tabular-nums;margin:0 auto}
.qlzo-step button{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--s1);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09));transition:transform var(--ql-m-press,150ms),opacity var(--ql-m-fast,160ms)}
.qlzo-step button:active:not(:disabled){transform:scale(.94)}
.qlzo-step button:disabled{opacity:.35;cursor:default}
.qlzo-step svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
.qlzo-er{font-size:var(--ql-t-14,.875rem);line-height:20px;color:var(--ql-down,#b3261e);padding-left:4px}
.qlzo-ft{display:flex;align-items:center;gap:22px;height:46px;flex:none;width:348px;margin-top:24px}
.qlzo-btn{display:inline-grid;place-items:center;border-radius:var(--ql-r-pill,999px);font-weight:500;white-space:nowrap;min-height:44px;transition:background-color .2s,opacity .2s,transform var(--ql-m-press,150ms)}
.qlzo-btn:active:not(:disabled){transform:translateY(1px) scale(.98)}
.qlzo-btn:disabled{opacity:.35;cursor:default}
.qlzo-ink{background:var(--ql-accent,#111110);color:var(--ql-on-accent,#faf9f6)}
.qlzo-soft{background:var(--s2);color:var(--i)}
.qlzo-go{height:46px;padding:0 24px}
.qlzo-gh{height:46px;min-width:44px;color:var(--i3)}
.qlzo-lb{display:grid;place-items:center}
.qlzo-lb>*{grid-area:1/1;transition:opacity .2s,transform .35s var(--sl)}
.qlzo-lb svg{width:18px;height:18px;opacity:0;transform:scale(.7);stroke:currentColor;stroke-width:1.7;stroke-linecap:round;fill:none}
.qlzo-busy .qlzo-lb span{opacity:0;transform:scale(.8)}
.qlzo-busy .qlzo-lb svg{opacity:1;transform:none;animation:qlzo-spin .8s linear infinite}
@keyframes qlzo-spin{to{transform:rotate(360deg)}}
.qlzo-R{position:absolute;z-index:4;inset:0 0 auto;padding:72px 24px 0;text-align:center;display:grid;justify-items:center;opacity:0;visibility:hidden;pointer-events:none}
.qlzo-R>*{transform:translateY(16px);transition:transform .8s var(--sl)}
.qlzo-fin .qlzo-R{opacity:1;visibility:visible;pointer-events:auto;transition:opacity .5s .4s}
.qlzo-fin .qlzo-R>*{transform:none;transition-delay:.4s}
.qlzo-R .qlzo-hh{font-size:var(--ql-t-56,3.5rem)}
.qlzo-R .qlzo-sub{max-width:440px;text-wrap:balance}
.qlzo-ac{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:28px}
.qlzo-ac .qlzo-btn{height:46px;padding:0 24px}
.qlzo-S{position:absolute;left:440px;top:0;right:0;bottom:0;overflow:hidden;transition:left .95s var(--cam),bottom .95s var(--cam)}
.qlzo-fin .qlzo-S{left:0}
.qlzo-S::after{content:"";position:absolute;inset:0 auto 0 0;width:64px;background:linear-gradient(90deg,var(--s1),transparent);pointer-events:none}
.qlzo-fin .qlzo-S::after{inset:auto 0 0;width:auto;height:150px;background:linear-gradient(0deg,var(--s1),transparent)}
.qlzo-fog{position:absolute;z-index:2;inset:0 0 0 auto;width:var(--fw,240px);pointer-events:none;transition:width .95s var(--cam),opacity .4s;background:linear-gradient(90deg,transparent 10%,color-mix(in srgb,var(--s1) 55%,transparent) 60%,color-mix(in srgb,var(--s1) 92%,transparent))}
.qlzo-fog i{position:absolute;inset:0;--m:linear-gradient(90deg,transparent var(--a),#000 var(--b));-webkit-mask-image:var(--m);mask-image:var(--m);-webkit-backdrop-filter:blur(var(--r));backdrop-filter:blur(var(--r))}
.qlzo-fog i:nth-child(1){--a:0%;--b:40%;--r:1px}
.qlzo-fog i:nth-child(2){--a:30%;--b:70%;--r:4px}
.qlzo-fog i:nth-child(3){--a:60%;--b:100%;--r:10px}
.qlzo-fin .qlzo-fog{opacity:0}
.qlzo-D{position:absolute;left:0;top:0;width:1160px;height:680px;transform:translate(92px,150px) scale(2.05);transform-origin:0 0;transition:transform .95s var(--cam);pointer-events:none;font-size:var(--ql-t-14,.875rem);line-height:1.35}
.qlzo-app[data-now] .qlzo-D,.qlzo-app[data-now] .qlzo-S{transition:none}
.qlzo-back{position:absolute;left:-30px;top:36px;width:200px;bottom:-40px;border-radius:22px;box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09));background:var(--s2);transition:opacity .4s}
.qlzo-fin .qlzo-back{opacity:0}
.qlzo-rim{position:absolute;inset:0;border-radius:24px;background:var(--s2);box-shadow:var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28));padding:7px}
.qlzo-win{height:100%;border-radius:17px;background:var(--s1);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09));overflow:hidden;display:grid;grid-template:52px 1fr/196px 1fr}
.qlzo-win>div{transition:opacity .6s}
.qlzo-dim{opacity:.28}
.qlzo-tb{grid-column:1/-1;border-bottom:1px solid var(--hl);display:flex;align-items:center;gap:11px;padding:0 20px;font-weight:600}
.qlzo-tb>div{display:flex;gap:11px;align-items:center;width:100%;transition:opacity .6s}
.qlzo-mark{width:20px;height:20px;border-radius:7px;background:var(--ql-accent,#111110);flex:none}
.qlzo-ph{color:var(--i3);font-weight:400}
.qlzo-chip{margin-left:auto;font-style:normal;font-size:var(--ql-t-12,.75rem);font-weight:600;padding:4px 10px;border-radius:var(--ql-r-pill,999px);background:var(--s2)}
.qlzo-sb{border-right:1px solid var(--hl);padding:16px 0}
.qlzo-sb>div{transition:opacity .6s}
.qlzo-sb p{display:flex;align-items:center;height:36px;padding:0 20px;color:var(--i3);margin:0}
.qlzo-sb .qlzo-at{color:var(--i);font-weight:600}
.qlzo-sb h4{margin:14px 0 4px;padding:0 20px;font-size:var(--ql-t-11,.6875rem);font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--i3)}
.qlzo-sb .qlzo-acc{height:48px;margin:0 12px;padding:0 8px;border-radius:var(--ql-r-2,12px);background:var(--s2);color:var(--i);font-weight:600;display:grid;align-content:center;animation:qlzo-nw .6s var(--sl)}
.qlzo-acc small{font-weight:400;font-size:var(--ql-t-11,.6875rem);color:var(--i3)}
@keyframes qlzo-nw{from{opacity:0;transform:translateX(-18px)}}
.qlzo-main{padding:22px 26px;display:flex;flex-direction:column;gap:14px;min-width:0}
.qlzo-main h3{margin:0;font-family:var(--ql-font-display,inherit);font-weight:500;font-size:var(--ql-t-28,1.75rem);letter-spacing:-.025em}
.qlzo-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.qlzo-stats div{border-radius:var(--ql-r-3,16px);background:var(--s2);padding:12px 16px;display:grid;gap:2px}
.qlzo-stats small{font-size:var(--ql-t-12,.75rem);color:var(--i3)}
.qlzo-stats b{font-size:var(--ql-t-20,1.25rem);font-weight:500;letter-spacing:-.02em}
.qlzo-rule{border-radius:var(--ql-r-3,16px);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09));padding:14px 18px 16px;transition:opacity .6s}
.qlzo-rule h4{margin:0 0 10px;font-size:var(--ql-t-11,.6875rem);font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--i3)}
.qlzo-rule .qlzo-rl{display:flex;align-items:center;gap:12px;font-weight:600;animation:qlzo-nw .6s var(--sl)}
.qlzo-rule .qlzo-rl em{font-style:normal;font-variant-numeric:tabular-nums;padding:2px 10px;border-radius:var(--ql-r-pill,999px);background:var(--s2)}
.qlzo-rule .qlzo-meter{height:6px;border-radius:6px;background:var(--s3);margin:12px 0 8px}
.qlzo-rule small{color:var(--i3);font-size:var(--ql-t-12,.75rem)}
.qlzo-rule p{margin:0;color:var(--i3)}
.qlzo-empty{flex:1;border-radius:var(--ql-r-3,16px);box-shadow:inset 0 0 0 1px var(--hl);display:grid;place-items:center;color:var(--i3);padding:12px;text-align:center;background:repeating-linear-gradient(135deg,transparent 0 10px,color-mix(in srgb,var(--i) 3%,transparent) 10px 11px)}
@container qlzo (max-width:760px){
.qlzo-L{width:auto;inset:auto 0 0;max-height:100%;padding:8px 22px 20px}
.qlzo-top{display:none}
.qlzo-fin .qlzo-fog{opacity:1}
.qlzo-ft{width:auto;display:grid;grid-template-columns:1fr auto auto;gap:0}
.qlzo-ft>*{grid-row:1}
.qlzo-ft .qlzo-dt{grid-column:1;margin-left:-3px}
.qlzo-ft .qlzo-gh{grid-column:2;padding:0 14px}
.qlzo-ft .qlzo-go{grid-column:3;padding:0 18px}
.qlzo-dt button{padding:0 3px}
.qlzo-dt i{height:10px;min-width:10px}
.qlzo-dt [aria-current] i{height:28px;padding:0 11px}
.qlzo-dt b{line-height:28px}
.qlzo-fin .qlzo-L{transform:translateY(80px)}
.qlzo-S{left:0;bottom:var(--lh,62%)}
.qlzo-S::after{inset:auto 0 0;width:auto;height:72px;background:linear-gradient(0deg,var(--s1),transparent)}
.qlzo-mid{padding-top:12px;width:auto}
.qlzo-hh{font-size:var(--ql-t-28,1.75rem)}
.qlzo-sub{margin-top:8px}
.qlzo-f{margin-top:16px;gap:10px}
.qlzo-R{padding-top:56px}
.qlzo-R .qlzo-hh{font-size:var(--ql-t-40,2.5rem)}
}
@container qlzo (max-height:644px) and (min-width:761px){.qlzo-L{padding-top:28px;padding-bottom:28px}.qlzo-mid{padding-top:22px}.qlzo-f{margin-top:20px}.qlzo-hh{font-size:var(--ql-t-28,1.75rem)}}
@media (prefers-reduced-motion:reduce){.qlzo *{animation:none!important;transition-duration:.01ms!important;transition-delay:0s!important}}
`

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const Label = ({ children }: { children: React.ReactNode }) => (
  <span className="qlzo-lb"><span>{children}</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2a6 6 0 1 0 6 6" /></svg></span>
)

export default function ZoomOnboarding({
  markets = MARKETS, kinds = KINDS, rules = RULES, words, text, defaultValue, defaultStep = 0,
  onChange, onStepChange, onFinish, onOpen, onStartOver, loadTime = 700, height, className, style,
}: ZoomOnboardingProps) {
  const T = { ...TEXT, ...text }
  const blank = (): SetupValue => ({ journal: "", market: "", account: "", kind: kinds[0] ?? "", rule: "", limit: 0, ...defaultValue })
  const [value, setValue] = useState<SetupValue>(blank)
  const [stepAt, setStepAt] = useState(defaultStep)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState<"" | "finish" | "open">("")
  const [error, setError] = useState("")
  const [phone, setPhone] = useState(false)
  const step = Math.max(0, Math.min(STEPS.length - 1, stepAt)), id = STEPS[step]
  const w = (s: StepId): StepWords => ({ ...WORDS[s], ...words?.[s] })
  const app = useRef<HTMLElement>(null), left = useRef<HTMLFormElement>(null), done = useRef<HTMLDivElement>(null)
  const win = useRef<HTMLDivElement>(null), rim = useRef<HTMLDivElement>(null), ruleBox = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null), openBtn = useRef<HTMLButtonElement>(null)
  const alive = useRef(true), lock = useRef(false), first = useRef(true)
  const rule = rules.find((r) => r.id === value.rule)

  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  /* ---- the camera: put one part of the drawn window at its place on the stage ---- */
  const shoot = () => {
    const A = app.current, D = win.current, L = left.current
    if (!A || !D || !L || !A.clientWidth) return
    const W = A.clientWidth, H = A.clientHeight, small = W <= 760, shot = SHOT[id]
    if (small !== phone) setPhone(small)
    D.style.width = Math.max(1160, small ? 0 : W) + "px"
    L.style.minHeight = ""
    let form = 0
    if (small) { form = Math.min(H, Math.max(L.offsetHeight, H * 0.55)); L.style.minHeight = form + "px"; A.style.setProperty("--lh", form + "px") }
    A.style.setProperty("--fw", (ready ? (small ? 90 : 0) : shot.fog[small ? 1 : 0]) + "px")
    if (ready) {
      const k = small ? 0.62 : 0.74
      D.style.transform = `translate(${small ? 22 : (W - D.offsetWidth * k) / 2}px,${(done.current?.offsetHeight ?? 0) + 44}px) scale(${k})`
      return
    }
    let zoom = shot.zoom, el: HTMLElement | null = (shot.look === "rule" ? ruleBox : rim).current, [px, py] = shot.at
    if (small) {
      zoom *= 0.66; px = shot.look === "window" ? 34 : 22; py *= 0.36
      if (shot.look === "rule" && el) zoom = Math.min(zoom, (W - 38) / el.offsetWidth)
    }
    let x = 0, y = 0
    while (el && el !== D) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent as HTMLElement | null }
    D.style.transform = `translate(${(px - x * zoom).toFixed(1)}px,${(py - y * zoom).toFixed(1)}px) scale(${zoom.toFixed(4)})`
  }
  const shootRef = useRef(shoot)
  shootRef.current = shoot
  useIso(shoot)
  useIso(() => {
    const A = app.current
    if (!A) return
    // no camera glide while the size changes or the font arrives
    const jump = () => { A.setAttribute("data-now", ""); shootRef.current(); void A.offsetWidth; requestAnimationFrame(() => A.removeAttribute("data-now")) }
    jump()
    document.fonts?.ready.then(() => { if (alive.current) jump() })
    if (typeof ResizeObserver === "undefined") return
    let size = A.clientWidth + "x" + A.clientHeight
    const o = new ResizeObserver(() => { const s = A.clientWidth + "x" + A.clientHeight; if (s !== size) { size = s; jump() } })
    o.observe(A)
    return () => o.disconnect()
  }, [])

  // `inert` is set by hand because React 18 does not know it
  useIso(() => { left.current?.toggleAttribute("inert", ready); done.current?.toggleAttribute("inert", !ready) }, [ready])
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (ready) openBtn.current?.focus({ preventScroll: true })
    else if ((app.current?.clientWidth ?? 0) > 760) field.current?.focus({ preventScroll: true })
  }, [step, ready])

  /* ---- actions ---- */
  const change = (patch: Partial<SetupValue>) => { const v = { ...value, ...patch }; setValue(v); setError(""); onChange?.(v) }
  const go = (n: number) => {
    n = Math.max(0, Math.min(STEPS.length - 1, n))
    setError(""); setStepAt(n)
    if (n !== step) onStepChange?.(STEPS[n], n)
  }
  const next = async () => {
    if (step < STEPS.length - 1) return go(step + 1)
    if (lock.current) return
    lock.current = true; setBusy("finish"); setError("")
    try {
      await Promise.all([onFinish?.(value), wait(loadTime)])
      if (alive.current) setReady(true)
    } catch { if (alive.current) setError(T.notSaved) } finally { lock.current = false; if (alive.current) setBusy("") }
  }
  const openJournal = async () => {
    if (lock.current || !onOpen) return
    lock.current = true; setBusy("open")
    try { await onOpen(value) } finally { lock.current = false; if (alive.current) setBusy("") }
  }
  const startOver = () => { setValue(blank()); setReady(false); setStepAt(0); setError(""); onStartOver?.() }
  const pickRule = (r: RuleOption) => change({ rule: r.id, limit: r.start })

  const blocked = (id === "journal" && !(value.journal.trim() && value.market)) || (id === "account" && !value.account.trim()) || (id === "rule" && !rule)
  const part = (p: Part) => (!ready && SHOT[id].on !== p ? "qlzo-dim" : undefined)

  const arrows = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key]
    const all = [...e.currentTarget.children] as HTMLElement[], at = all.indexOf(e.target as HTMLElement)
    if (!d || at < 0) return
    e.preventDefault()
    const n = all[(at + d + all.length) % all.length]
    n.focus(); n.click()
  }
  const input = (label: string, v: string, set: (v: string) => void) => (
    <label className="qlzo-fl"><input ref={field} className="qlzo-in" type="text" placeholder=" " value={v} maxLength={24} onChange={(e) => set(e.target.value)} /><span>{label}</span></label>
  )
  const radios = (items: string[], cur: string, set: (v: string) => void, cls: string, n: number, label: string) => (
    <div className={`qlzo-ch ${cls}`} style={{ "--n": n } as React.CSSProperties} role="radiogroup" aria-label={label} onKeyDown={arrows}>
      {items.map((m) => <button key={m} type="button" role="radio" aria-checked={m === cur} tabIndex={m === cur || (!cur && m === items[0]) ? 0 : -1} onClick={() => set(m)}>{m}</button>)}
    </div>
  )
  const limitBtn = (d: number, label: string, path: string) => (
    <button type="button" aria-label={label} disabled={!rule || (d < 0 ? value.limit <= rule.min : value.limit >= rule.max)} onClick={() => change({ limit: value.limit + d })}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={path} /></svg></button>
  )
  const forms: Record<StepId, () => React.ReactNode> = {
    journal: () => <>{input(T.journalName, value.journal, (journal) => change({ journal }))}<div className="qlzo-lab">{T.market}</div>{radios(markets, value.market, (market) => change({ market }), "", markets.length, T.market)}</>,
    account: () => <>{input(T.accountName, value.account, (account) => change({ account }))}<div className="qlzo-lab">{T.kind}</div>{radios(kinds, value.kind, (kind) => change({ kind }), "qlzo-li", 1, T.kind)}</>,
    rule: () => (
      <>
        <div className="qlzo-ch qlzo-li" style={{ "--n": 1 } as React.CSSProperties} role="radiogroup" aria-label={T.rule} onKeyDown={arrows}>
          {rules.map((r) => <button key={r.id} type="button" role="radio" aria-checked={r.id === value.rule} tabIndex={r.id === value.rule || (!rule && r === rules[0]) ? 0 : -1} onClick={() => pickRule(r)}>{r.label}</button>)}
        </div>
        <div className="qlzo-step" role="group" aria-label={T.limit}>
          <span>{T.limit}</span>
          <output aria-live="polite">{rule ? rule.format(value.limit) : "-"}</output>
          {limitBtn(-1, T.less, "M3 8h10")}{limitBtn(1, T.more, "M3 8h10M8 3v10")}
        </div>
      </>
    ),
  }
  const dots = (
    <nav className="qlzo-dt" aria-label={T.steps}>
      {STEPS.map((s, i) => (
        <button key={s} type="button" aria-label={T.step(i + 1, STEPS.length, w(s).word)} aria-current={i === step ? "step" : undefined} disabled={i >= step} onClick={() => go(i)}><i><b>{w(s).word}</b></i></button>
      ))}
    </nav>
  )
  const ruleText = rule ? `${rule.label.toLowerCase()}, ${rule.format(value.limit)}` : ""

  return (
    <div className={`qlzo${className ? " " + className : ""}`} style={{ ...(height !== undefined ? { "--h": typeof height === "number" ? height + "px" : height } : null), ...style } as React.CSSProperties}>
      <style>{CSS}</style>
      <div className="qlzo-frame">
        <section ref={app} className={`qlzo-app${ready ? " qlzo-fin" : ""}`} aria-label={w(id).title}>
          <form ref={left} className="qlzo-L" autoComplete="off" onSubmit={(e) => { e.preventDefault(); if (!blocked) next() }}>
            {!phone && <div className="qlzo-top">{dots}</div>}
            <div className="qlzo-mid" key={id}>
              <h2 className="qlzo-hh">{w(id).title}</h2><p className="qlzo-sub">{w(id).text}</p>
              <div className="qlzo-f">{forms[id]()}{error && <p className="qlzo-er" role="alert">{error}</p>}</div>
            </div>
            <div className="qlzo-ft">
              <button className={`qlzo-go qlzo-btn qlzo-ink${busy === "finish" ? " qlzo-busy" : ""}`} disabled={blocked} aria-busy={busy === "finish" || undefined}><Label>{step === STEPS.length - 1 ? T.finish : T.next}</Label></button>
              {phone && dots}
              {step > 0 && <button type="button" className="qlzo-gh" onClick={() => go(step - 1)}>{T.back}</button>}
            </div>
          </form>
          <div ref={done} className="qlzo-R">
            <h2 className="qlzo-hh">{T.readyTitle}</h2><p className="qlzo-sub">{T.summary(value, ruleText)}</p>
            <div className="qlzo-ac">
              <button ref={openBtn} type="button" className={`qlzo-btn qlzo-ink${busy === "open" ? " qlzo-busy" : ""}`} aria-busy={busy === "open" || undefined} onClick={openJournal}><Label>{T.open}</Label></button>
              <button type="button" className="qlzo-btn qlzo-soft" onClick={startOver}>{T.startOver}</button>
            </div>
          </div>
          {/* the window is a drawing of the answers: nothing in it can be pressed */}
          <div className="qlzo-S" aria-hidden="true">
            <div ref={win} className="qlzo-D">
              <div className="qlzo-back" />
              <div ref={rim} className="qlzo-rim"><div className="qlzo-win">
                <div className="qlzo-tb"><div className={part("journal")}><span className="qlzo-mark" /><span>{value.journal.trim() || <span className="qlzo-ph">{T.yourJournal}</span>}</span>{value.market && <em className="qlzo-chip" key={value.market}>{value.market}</em>}</div></div>
                <div className="qlzo-sb"><div className={part("account")}>
                  <p className="qlzo-at">{T.today}</p><p>{T.trades}</p><p>{T.review}</p>
                  <h4>{T.accounts}</h4>
                  {value.account.trim() ? <p className="qlzo-acc" key="a"><span>{value.account}</span><small>{value.kind}</small></p> : <p>{T.noAccount}</p>}
                </div></div>
                <div className="qlzo-main">
                  <div className={part("rule") ? "qlzo-dim" : undefined}><h3>{T.today}</h3></div>
                  <div className={`qlzo-stats ${part("rule") ?? ""}`}><div><small>{T.net}</small><b>0.0R</b></div><div><small>{T.trades}</small><b>0</b></div><div><small>{T.streak}</small><b>0</b></div></div>
                  <div ref={ruleBox} className={`qlzo-rule ${part("rule") ?? ""}`}>
                    <h4>{T.rules}</h4>
                    {rule ? <div key={rule.id}><div className="qlzo-rl"><span>{rule.label}</span><em>{rule.format(value.limit)}</em></div><div className="qlzo-meter" /><small>{T.used(rule.format(value.limit))}</small></div> : <p>{T.noRule}</p>}
                  </div>
                  <div className={`qlzo-empty ${part("rule") ?? ""}`}>{T.noTrades}</div>
                </div>
              </div></div>
            </div>
            <div className="qlzo-fog"><i /><i /><i /></div>
          </div>
        </section>
      </div>
    </div>
  )
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 28, boxSizing: "border-box" }}>
      <ZoomOnboarding
        style={{ width: "min(1144px,100%)" }}
        height="min(680px,calc(100dvh - 56px))"
        defaultStep={1}
        defaultValue={{ journal: "Morning ES", market: "ES", account: "Demo Eval 50K", kind: "Evaluation" }}
      />
    </div>
  )
}
