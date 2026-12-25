"use client"
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * ProductGrid: a calm product grid where the card you pick grows in place (React 18/19 + TypeScript, no dependencies).
 *
 * Soft cards, one small drawn object in the middle of each, a lot of empty space. Click a card and it grows; the others
 * line up beside it, so the next one is always one click away. No popup, no new page. The price is the button: point at
 * it and it says Add. Filters move the cards and they always fill the whole space again.
 *
 * The objects are drawn in code by <Art/> (simple SVG shapes in ink tones), so there are no picture files. To show your own
 * pictures pass `renderArt` and return any element; it is sized to the box the item gets (`ratio` = height / width).
 *
 * `--pgd-page` must be the color of the page behind the grid (default: --ql-bg): it draws the gap between the cards while
 * they move over each other. The grid is as wide as its parent and `height` tall. Under 760px of its own width it
 * becomes two columns with its own height.
 *
 * onAddToCart may be async: the button shows a spinner, then a tick, and if you throw it says so and lets people retry.
 * Demo tour (autoplay): shows every feature, stops when someone touches it, starts again after `autoplayIdle` ms.
 * It never calls your callbacks. Reduced motion: no tour.
 */
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"

export type ArtKind = "notebook" | "set" | "timer" | "pouch" | "lamp"
export type GridItem = {
  id: string
  name: string
  /** Makes the filters. */
  category: string
  price: number
  /** One or two short sentences, shown when the card is open. */
  note: string
  /** Which drawing <Art/> makes. Ignored when you pass renderArt. */
  art?: ArtKind
  /** Height / width of the drawing (1 = square). */
  ratio?: number
  /** Label for screen readers. */
  alt?: string
  sizes?: string[]
  defaultSize?: string
  /** A card two rows high. Use it for one tall drawing. */
  tall?: boolean
  /** How much of a small card, and of the open card, the drawing may fill (0 to 1). */
  small?: number
  big?: number
}

export type ProductGridProps = {
  items?: GridItem[]
  /** Name at the top left. "" hides it. */
  brand?: React.ReactNode
  /** Filters in this order. Default: the categories of your items. */
  categories?: string[]
  showFilters?: boolean
  showCart?: boolean
  cartCount?: number
  /** Controlled open card: an item id or null. Leave out to let the component handle it. */
  openId?: string | null
  /** Any CSS height for the wide layout, top row included. */
  height?: string
  formatPrice?: (amount: number) => string
  text?: Partial<typeof TEXT>
  /** Your own picture for an item. It fills a box of the right size. */
  renderArt?: (item: GridItem) => React.ReactNode
  /** May be async; throw to show an error. */
  onAddToCart?: (item: GridItem, size?: string) => void | Promise<void>
  /** The spinner is shown at least this long, in ms, so a fast answer does not flicker. */
  loadTime?: number
  onOpenChange?: (item: GridItem | null) => void
  onSizeChange?: (item: GridItem, size: string) => void
  onFilterChange?: (category: string | null) => void
  /** Makes the cart count a button. */
  onCartClick?: () => void
  autoplay?: boolean
  autoplayIdle?: number
  /** Padding and the page color around the grid. false = just the component. */
  backdrop?: boolean
  className?: string
  style?: React.CSSProperties
}

/* ---- sample content: made up, replace all of it ---- */
const ITEMS: GridItem[] = [
  { id: "notebook", name: "Ruled Notebook", category: "Paper", price: 18, note: "Stitched spine, 120 pages. Lies flat on the desk.", art: "notebook", ratio: 1.2, sizes: ["A6", "A5", "A4"], defaultSize: "A5", small: 0.4, big: 0.7 },
  { id: "set", name: "The Desk Set", category: "Tools", price: 196, note: "Lamp, timer and notebook together, for the days you do not want to think.", art: "set", ratio: 1.86, tall: true, small: 0.7, big: 0.8 },
  { id: "timer", name: "Desk Timer", category: "Tools", price: 58, note: "One twist sets a focus block. It ticks only when you ask.", art: "timer", ratio: 1.1, small: 0.42, big: 0.62 },
  { id: "pouch", name: "Canvas Pouch", category: "Carry", price: 24, note: "Waxed canvas with a brass zip. Holds pens, a card and a cable.", art: "pouch", ratio: 0.8, sizes: ["S", "M", "L"], defaultSize: "M", small: 0.44, big: 0.7 },
  { id: "lamp", name: "Task Lamp", category: "Tools", price: 96, note: "A low arm and a warm, even light. No glare on the page.", art: "lamp", ratio: 1.15, small: 0.42, big: 0.66 },
]
const TEXT = {
  all: "All", cart: (n: number) => `Cart ${n}`, add: "Add", added: "Added", adding: "Adding…", retry: "Retry", addToCart: "Add to cart", again: "Try again", failed: "Could not add it.",
  open: (name: string) => `Open ${name}`, close: "Close", size: "Size", products: "Products", filter: "Filter",
}
const money = (n: number) => "$" + (Number.isInteger(n) ? n : n.toFixed(2))

const notebookG = (H: number) => (<>
  <rect x="18" y="8" width="64" height={H - 16} rx="7" className="pg-a1" />
  <rect x="18" y="8" width="12" height={H - 16} rx="6" className="pg-a2" />
  <rect x="40" y="22" width="30" height="20" rx="4" className="pg-a4" />
  <path d={`M40 ${H - 30}h30M40 ${H - 22}h30M40 ${H - 14}h18`} className="pg-ln pg-thin pg-card" />
</>)
const timerG = (H: number) => (<>
  <rect x="42" y="6" width="16" height="10" rx="4" className="pg-a2" />
  <circle cx="50" cy={H / 2 + 6} r="38" className="pg-a1" />
  <circle cx="50" cy={H / 2 + 6} r="31" className="pg-a4" />
  {Array.from({ length: 12 }, (_, i) => <path key={i} d="M50 0v4" className="pg-ln pg-thin" transform={`translate(0 ${H / 2 + 6 - 27}) rotate(${i * 30} 50 27)`} />)}
  <path d={`M50 ${H / 2 + 6}V${H / 2 - 14}M50 ${H / 2 + 6}l14 8`} className="pg-ln pg-thick" />
  <circle cx="50" cy={H / 2 + 6} r="3.5" className="pg-a1" />
</>)
const lampG = (H: number) => (<>
  <ellipse cx="30" cy={H - 10} rx="22" ry="6" className="pg-a1" />
  <path d={`M30 ${H - 12}L42 ${H * 0.42}L66 ${H * 0.26}`} className="pg-ln pg-thick" />
  <circle cx="42" cy={H * 0.42} r="4" className="pg-a2" />
  <path d={`M52 ${H * 0.16}h34q4 20 -6 28h-24q-10 -8 -4 -28z`} className="pg-a1" transform={`rotate(-14 66 ${H * 0.26})`} />
  <path d={`M64 ${H * 0.5}l-4 22M76 ${H * 0.5}l4 22`} className="pg-ln pg-thin pg-fade" />
</>)
/** The drawings: simple shapes in ink tones, one per kind. Replace with your own pictures through `renderArt`. */
export function Art({ kind, ratio = 1, label }: { kind: ArtKind; ratio?: number; label?: string }) {
  const H = 100 * ratio
  let body: React.ReactNode
  if (kind === "notebook") body = notebookG(H)
  else if (kind === "timer") body = timerG(H)
  else if (kind === "lamp") body = lampG(H)
  else if (kind === "pouch") body = (<>
    <path d={`M12 ${H * 0.3}h76v${H * 0.42}q0 10 -10 10h-56q-10 0 -10 -10z`} className="pg-a1" />
    <path d={`M12 ${H * 0.3}q38 -18 76 0`} className="pg-a2" />
    <path d={`M20 ${H * 0.3 + 4}h60`} className="pg-ln pg-dash pg-card" />
    <rect x="44" y={H * 0.3 - 8} width="12" height="10" rx="3" className="pg-a4" />
    <rect x="30" y={H * 0.5} width="40" height="14" rx="4" className="pg-a3" />
  </>)
  else body = (<>   {/* the set: a lamp, a timer and a notebook, stacked */}
    <ellipse cx="50" cy={H - 4} rx="30" ry="4" className="pg-a3" />
    <g transform="translate(20 2) scale(.6)">{lampG(115)}</g>
    <g transform="translate(25 76) scale(.5)">{timerG(110)}</g>
    <g transform="translate(29 134) scale(.42)">{notebookG(120)}</g>
  </>)
  return <svg viewBox={`0 0 100 ${H}`} width="100%" height="100%" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} preserveAspectRatio="xMidYMid meet">{body}</svg>
}

const CSS = `
.pgd *,.pgd *::before,.pgd *::after{box-sizing:border-box}
.pgd button{font:inherit;letter-spacing:inherit;color:inherit;background:none;border:0;padding:0;margin:0;border-radius:0;text-align:inherit;appearance:none;cursor:pointer;touch-action:manipulation}
.pgd h2,.pgd p,.pgd b,.pgd small{margin:0;font:inherit}.pgd i{font-style:normal}
.pgd{--page:var(--pgd-page,var(--ql-bg,#f3f2ee));--card:var(--ql-surface-1,#faf9f6);--ink:var(--ql-text,#111110);--mute:var(--ql-text-3,#6d6b64);--soft:var(--ql-surface-2,#eeede8);--soft2:var(--ql-surface-3,#e5e3dc);--hair:var(--ql-hairline,rgba(17,17,16,.1));--acc:var(--ql-accent,#111110);--on:var(--ql-on-accent,#faf9f6);--focus:var(--ql-focus,#2a4bd7);
--d1:var(--ql-m-fast,160ms);--d2:var(--ql-m-move,400ms);--d3:calc(var(--ql-m-move,400ms) * 1.9);--press:var(--ql-m-press,150ms);--e:cubic-bezier(.32,.72,0,1);--q:cubic-bezier(.165,.84,.44,1);
--r4:var(--ql-r-4,24px);--pill:var(--ql-r-pill,999px)}
.pgd :focus-visible{outline:2px solid var(--focus);outline-offset:2px}
.pgd .pg-pg{max-width:1240px;margin:auto;display:flex;flex-direction:column;gap:16px}
.pgd header{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;flex:none}
.pgd .pg-br{font:600 var(--ql-t-20,1.25rem)/1 var(--ql-font-display,Inter,sans-serif);letter-spacing:-.03em}
.pgd .pg-ct{justify-self:end;color:var(--mute);font-variant-numeric:tabular-nums;display:flex;align-items:center}
.pgd .pg-tabs{position:relative;display:flex;background:var(--card);border-radius:var(--pill);padding:5px;box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09),0 1px 2px rgba(17,17,16,.05),0 8px 24px -8px rgba(17,17,16,.12))}
.pgd .pg-tabs button{position:relative;height:44px;padding:0 20px;border-radius:var(--pill);color:var(--mute);transition:color var(--d1)}
.pgd .pg-tabs [aria-selected=true]{color:var(--ink)}
.pgd .pg-tabs i{position:absolute;left:0;top:5px;height:44px;border-radius:var(--pill);background:var(--soft);transition:transform var(--d3) var(--e),width var(--d3) var(--e)}
@media(hover:hover){.pgd .pg-tabs button:hover{color:var(--ink)}}
.pgd .pg-grid{position:relative;flex:none}
.pgd .pg-c{position:absolute;left:0;top:0;border-radius:var(--r4);background:var(--card);overflow:hidden;box-shadow:0 0 0 6px var(--page),inset 0 0 0 1px var(--hair);transition:transform var(--d3) var(--e),width var(--d3) var(--e),height var(--d3) var(--e),opacity var(--d2),visibility var(--d2)}
.pgd.pg-now *,.pgd.pg-now{transition:none!important}
.pgd .pg-c.pg-big{z-index:1}
.pgd .pg-c.pg-mini{z-index:2}
.pgd .pg-c.pg-no{opacity:0;visibility:hidden}
.pgd .pg-hit{position:absolute;inset:0;width:100%;height:100%;border-radius:var(--r4);outline-offset:-4px!important}
.pgd .pg-art{position:absolute;left:50%;top:50%;pointer-events:none;transition:width var(--d3) var(--e),height var(--d3) var(--e),transform var(--d3) var(--e)}
.pgd .pg-c .pg-im{position:absolute;inset:0;pointer-events:none;transition:transform var(--d3) var(--q)}
@media(hover:hover){.pgd .pg-c:not(.pg-big):hover .pg-im{transform:scale(1.06)}}
.pgd .pg-ar{position:absolute;right:17px;top:17px;width:14px;height:14px;pointer-events:none;transition:transform var(--d2) var(--q),opacity var(--d1)}
.pgd svg{display:block;max-width:none}
.pgd .pg-ar,.pgd .pg-x svg,.pgd .pg-lb svg{fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.pgd .pg-art svg{fill:none}
.pgd .pg-a1{fill:var(--ink)}.pgd .pg-a2{fill:color-mix(in srgb,var(--ink) 62%,transparent)}.pgd .pg-a3{fill:color-mix(in srgb,var(--ink) 16%,transparent)}.pgd .pg-a4{fill:var(--soft2)}
.pgd .pg-ln{fill:none;stroke:var(--ink);stroke-width:3;stroke-linecap:round}.pgd .pg-ln.pg-card{stroke:var(--card)}
.pgd .pg-thin{stroke-width:1.6}.pgd .pg-thick{stroke-width:4.5}.pgd .pg-dash{stroke-dasharray:2 4}.pgd .pg-fade{opacity:.35}
@media(hover:hover){.pgd .pg-c:hover .pg-ar{transform:translate(2px,-2px)}}
.pgd .pg-ft{position:absolute;left:18px;right:12px;bottom:12px;display:flex;align-items:flex-end;justify-content:space-between;gap:10px;pointer-events:none;transition:opacity var(--d2) var(--d1)}
.pgd .pg-ft b{display:block;font-weight:500}
.pgd .pg-ft small{display:block;font-size:var(--ql-t-13,.8125rem);color:var(--mute);margin:2px 0 5px}
.pgd .pg-ft>div{min-width:0;white-space:nowrap}
.pgd .pg-pr{position:relative;pointer-events:auto;flex:none;height:44px;min-width:66px;padding:0 14px;border-radius:var(--pill);background:var(--soft);font-variant-numeric:tabular-nums;overflow:hidden;transition:background-color var(--d1),color var(--d1),transform var(--press)}
.pgd .pg-pr:active{transform:scale(.95)}
.pgd .pg-pr span{display:block;transition:transform var(--d2) var(--q),opacity var(--d1)}
.pgd .pg-pr span+span{position:absolute;inset:0;display:grid;place-items:center;transform:translateY(100%);opacity:0}
@media(hover:hover){.pgd .pg-pr:hover,.pgd .pg-pr:focus-visible{background:var(--acc);color:var(--on)}
.pgd .pg-pr:hover span,.pgd .pg-pr:focus-visible span{transform:translateY(-100%);opacity:0}
.pgd .pg-pr:hover span+span,.pgd .pg-pr:focus-visible span+span{transform:none;opacity:1}}
.pgd .pg-pr.pg-ok{background:var(--acc);color:var(--on)}
.pgd .pg-mini .pg-ft,.pgd .pg-big .pg-ft,.pgd .pg-mini .pg-ar,.pgd .pg-big .pg-ar{opacity:0;visibility:hidden;transition:opacity calc(var(--d1) * .75),visibility calc(var(--d1) * .75)}
.pgd .pg-mini .pg-ft *,.pgd .pg-big .pg-ft *{pointer-events:none}
.pgd .pg-on{position:absolute;right:28px;bottom:28px;width:264px;opacity:0;visibility:hidden;transition:opacity var(--d1),visibility var(--d1)}
.pgd .pg-big .pg-on{opacity:1;visibility:visible;transition:opacity var(--d2) calc(var(--d2) * .8),visibility 0s calc(var(--d2) * .8)}
.pgd .pg-on h2{font:600 var(--ql-t-28,1.75rem)/1.08 var(--ql-font-display,Inter,sans-serif);letter-spacing:-.035em;text-wrap:balance}
.pgd .pg-on p{color:var(--mute);margin:9px 0 20px;text-wrap:pretty}
.pgd .pg-sz{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px}
.pgd .pg-sz button{min-width:44px;height:44px;padding:0 10px;border-radius:var(--pill);text-align:center;background:var(--soft);transition:background-color var(--d1),color var(--d1),transform var(--press)}
.pgd .pg-sz button:active{transform:scale(.96)}
@media(hover:hover){.pgd .pg-sz button:hover{background:var(--soft2)}}
.pgd .pg-sz [aria-pressed=true]{background:var(--ink)!important;color:var(--card)}
.pgd .pg-by{display:flex;align-items:center;gap:16px}
.pgd .pg-by>span{font-size:var(--ql-t-16,1rem);letter-spacing:-.02em;font-variant-numeric:tabular-nums;white-space:nowrap}
.pgd .pg-go{flex:none;min-width:132px;height:48px;border-radius:var(--pill);padding:0 20px;background:var(--acc);color:var(--on);text-align:center;white-space:nowrap;transition:filter var(--d1),transform var(--press)}
.pgd .pg-go:active{transform:scale(.98)}
@media(hover:hover){.pgd .pg-go:hover{filter:brightness(1.18)}}
.pgd .pg-x{position:absolute;right:16px;top:16px;width:44px;height:44px;border-radius:var(--pill);background:var(--soft);display:grid;place-items:center;opacity:0;visibility:hidden;transition:opacity var(--d1),transform var(--d2) var(--e),background-color var(--d1);transform:rotate(-90deg)}
.pgd .pg-big .pg-x{opacity:1;visibility:visible;transform:none;transition-delay:var(--d1),var(--d1),0s}
@media(hover:hover){.pgd .pg-x:hover{background:var(--soft2)}}
.pgd .pg-dk{color:var(--mute);min-height:44px;padding:0 8px}
@media(hover:hover){.pgd .pg-dk:hover{color:var(--ink)}}
@container pgd (max-width:760px){.pgd .pg-pg{gap:12px}
.pgd header{grid-template-columns:1fr 1fr;row-gap:12px}
.pgd .pg-tabs{grid-row:2;grid-column:span 2}
.pgd .pg-tabs button{flex:1;padding:0}
.pgd .pg-grid{flex:none;transition:height var(--d3) var(--e)}
.pgd .pg-ft{left:13px;right:9px;bottom:9px}
.pgd .pg-ft b{font-size:var(--ql-t-14,.875rem)}
.pgd .pg-ft small{display:none}
.pgd .pg-ft>div{white-space:normal;padding-bottom:7px;line-height:1.2}
.pgd .pg-pr{height:44px;min-width:54px;padding:0 10px;font-size:var(--ql-t-14,.875rem)}
.pgd .pg-on{left:18px;right:18px;bottom:18px;width:auto}
.pgd .pg-on h2{font-size:var(--ql-t-20,1.25rem)}
.pgd .pg-on p{margin:5px 0 14px}}
.pgd .pg-lb{display:grid;place-items:center}.pgd .pg-lb>span{grid-area:1/1;display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;position:static;transform:scale(.8);opacity:0;filter:blur(3px);transition:opacity var(--d1),transform var(--d2) var(--e),filter var(--d1)}
.pgd .pg-lb[data-at="0"]>span:nth-child(1),.pgd .pg-lb[data-at="1"]>span:nth-child(2),.pgd .pg-lb[data-at="2"]>span:nth-child(3){opacity:1;transform:none;filter:none}
.pgd .pg-lb .pg-spin{stroke-dasharray:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;animation:pg-spin .8s steps(8) infinite}.pgd .pg-lb:not([data-at="1"]) .pg-spin{animation-play-state:paused}
.pgd .pg-lb .pg-tick{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:14;stroke-dashoffset:14;animation:none}.pgd .pg-lb[data-at="2"] .pg-tick{stroke-dashoffset:0;transition:stroke-dashoffset var(--d2) calc(var(--d1) * .75) var(--q)}
@keyframes pg-spin{to{transform:rotate(360deg)}}
/* layout of the component itself */
.pgd{position:relative;width:100%;container:pgd/inline-size;color:var(--ink);font:400 var(--ql-t-14,.875rem)/1.35 var(--ql-font,Inter,-apple-system,"Segoe UI",sans-serif);letter-spacing:-.016em;text-align:left;-webkit-font-smoothing:antialiased}
.pgd :focus:not(:focus-visible){outline:0}.pgd .pg-pg{position:relative}.pgd :is(.pg-tabs button,.pg-sz button,.pg-pr){text-align:center}
.pgd .pg-ruler{position:absolute;left:0;top:0;width:0;height:var(--h);min-height:560px;visibility:hidden;pointer-events:none}
.pgd.bd{background:var(--page);min-height:100dvh}.pgd.bd .pg-pg{padding:16px 0 20px;width:calc(100% - 2*clamp(12px,2.4cqw,28px))}.pgd.bd .pg-ruler{top:16px}
.pgd:not(.rdy) .pg-c{visibility:hidden}.pgd [aria-busy=true]{cursor:progress}
.pgd .pg-ct>:last-child{margin-right:0}.pgd .pg-pr .pg-lb{height:100%;transform:none!important;opacity:1!important}.pgd .pg-pr .pg-lb>span{transform:scale(.8)!important;opacity:0!important}.pgd .pg-pr .pg-lb[data-at="1"]>span:nth-child(2),.pgd .pg-pr .pg-lb[data-at="2"]>span:nth-child(3){transform:none!important;opacity:1!important}.pgd .pg-pr .pg-lb>span:first-child{display:none}.pgd .pg-pr .pg-one{transform:none!important;opacity:1!important}.pgd .pg-by .pg-bad{font-size:var(--ql-t-14,.875rem);color:var(--ql-down,#b3261e)}
.pgd .pg-hv .pg-im{transform:scale(1.06)}.pgd .pg-hv .pg-ar{transform:translate(2px,-2px)}.pgd .pg-hv .pg-pr{background:var(--acc);color:var(--on)}.pgd .pg-hv .pg-pr span{transform:translateY(-100%);opacity:0}.pgd .pg-hv .pg-pr span+span{transform:none;opacity:1}
@media(prefers-reduced-motion:reduce){.pgd *{transition-duration:.01s!important;transition-delay:0s!important}.pgd .pg-lb .pg-spin{animation:none!important}}`

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches
type Rect = [number, number, number, number]

/** Decides where every card goes. CSS moves them there. */
function layout(list: GridItem[], open: string | null, W: number, H0: number, phone: boolean, vh: number): { at: Record<string, Rect>; H: number } {
  const g = phone ? 6 : 8, at: Record<string, Rect> = {}, n = list.length
  if (!n || !W) return { at, H: phone ? 0 : H0 }
  if (open) {
    const rest = list.filter(o => o.id !== open)
    if (phone) {
      const s = (W - g * 3) / 4, h = Math.max(420, Math.min(W * 1.62, vh - s - 40)), rows = Math.ceil(rest.length / 4)
      at[open] = [0, 0, W, h]; rest.forEach((o, k) => { at[o.id] = [(k % 4) * (s + g), h + g + Math.floor(k / 4) * (s + g), s, s] })
      return { at, H: h + rows * (s + g) }
    }
    if (!rest.length) { at[open] = [0, 0, W, H0]; return { at, H: H0 } }
    const cols = Math.ceil(rest.length / 6), rows = Math.max(4, Math.ceil(rest.length / cols)), h = (H0 - g * (rows - 1)) / rows, w = Math.min(h, 150), side = cols * (w + g)
    at[open] = [0, 0, W - side, H0]; rest.forEach((o, k) => { at[o.id] = [W - side + g + (k % cols) * (w + g), Math.floor(k / cols) * (h + g), w, h] })
    return { at, H: H0 }
  }
  if (phone) {
    const w = (W - g) / 2, h = w * 1.22, sorted = [...list].sort((a, b) => +!!b.tall - +!!a.tall); let y = 0, right = false
    sorted.forEach((o, k) => {
      if (o.tall) { at[o.id] = [0, y, W, W * 1.12]; y += W * 1.12 + g; return }
      const alone = !right && k === n - 1
      at[o.id] = [right ? w + g : 0, y, alone ? W : w, h]; if (right || alone) y += h + g; right = !right && !alone
    })
    return { at, H: y - g }
  }
  if (n <= 3) { const w = (W - g * (n - 1)) / n; list.forEach((o, k) => { at[o.id] = [k * (w + g), 0, w, H0] }); return { at, H: H0 } }
  // two rows on one screen up to eight cells, then four columns and as many rows as it takes
  const lead = list.find(o => o.tall), cells = n + (lead ? 1 : 0), cols = cells <= 8 ? Math.ceil(cells / 2) : 4, rows = Math.ceil(cells / cols)
  const w = (W - g * (cols - 1)) / cols, h = (H0 - g) / 2, mid = Math.floor((cols - 1) / 2)
  if (lead) at[lead.id] = [mid * (w + g), 0, w, h * 2 + g]
  let c = 0, r = 0
  const others = list.filter(o => o !== lead)
  others.forEach((o, k) => {
    if (lead && c === mid && r < 2) c++
    if (c >= cols) { c = 0; r++; if (lead && c === mid && r < 2) c++ }
    const span = k === others.length - 1 ? cols - c : 1
    at[o.id] = [c * (w + g), r * (h + g), w * span + g * (span - 1), h]; c += span
  })
  return { at, H: rows * (h + g) - g }
}

export default function ProductGrid(props: ProductGridProps = {}) {
  const {
    items = ITEMS, brand = "quantlab", categories, showFilters = true, showCart = true, cartCount = 0, openId, height, formatPrice = money, text, renderArt,
    loadTime = 700, onAddToCart, onOpenChange, onSizeChange, onFilterChange, onCartClick, autoplay = false, autoplayIdle = 6000, backdrop = false, className, style,
  } = props
  const T = { ...TEXT, ...text }
  const root = useRef<HTMLDivElement>(null), ruler = useRef<HTMLDivElement>(null), head = useRef<HTMLElement>(null), grid = useRef<HTMLElement>(null), tabs = useRef<HTMLDivElement>(null)
  const cats = categories ?? [...new Set(items.map(o => o.category))]
  const [cat, setCat] = useState<string | null>(null), [mine, setMine] = useState<string | null>(null)
  const [box, setBox] = useState({ cw: 1240, w: 1184, h: 700, vh: 800, ready: false }), [pill, setPill] = useState({ x: 5, w: 0 })
  const [sizes, setSizes] = useState<Record<string, string>>({}), [buy, setBuy] = useState<{ id: string; s: "busy" | "done" | "bad" } | null>(null), [cart, setCart] = useState(0), [hot, setHot] = useState("")
  const want = openId !== undefined ? openId : mine
  const list = cat ? items.filter(o => o.category === cat) : items, open = list.some(o => o.id === want) ? want : null
  const s = useRef({ touched: -1e9, touring: false, seen: true, run: 0, timer: 0, calm: 0 })
  // your callbacks hear about people, never about the demo tour
  const tell = (f?: () => void) => { if (!s.current.touring) f?.() }

  /* new sizes are applied at once, only choices are animated */
  const calm = () => { const e = root.current; if (!e) return; e.classList.add("pg-now"); clearTimeout(s.current.calm); s.current.calm = window.setTimeout(() => e.classList.remove("pg-now"), 80) }
  useIso(() => {
    let last = ""
    const read = () => {
      const r = root.current, g = grid.current, u = ruler.current, h = head.current; if (!r || !g || !u) return
      const cw = r.clientWidth, w = g.clientWidth, hh = Math.max(280, u.clientHeight - (h ? h.offsetHeight + 16 : 0)), key = [cw, w, hh].join()
      // on a phone the browser bar changes the window height while scrolling: only a new size of the component counts
      if (key === last) return
      last = key; calm(); setBox({ cw, w, h: hh, vh: innerHeight, ready: true })
    }
    read(); const o = new ResizeObserver(read); for (const e of [root.current, ruler.current, head.current]) if (e) o.observe(e)
    return () => { o.disconnect(); clearTimeout(s.current.calm) }
  }, [])
  const ph = box.cw <= 760, { at, H } = layout(list, open, box.w, box.h, ph, box.vh)
  useIso(() => {
    const t = tabs.current, b = t?.querySelector<HTMLElement>("[aria-selected=true]"); if (!t || !b) return
    const put = () => setPill(p => (p.x === b.offsetLeft && p.w === b.offsetWidth ? p : { x: b.offsetLeft, w: b.offsetWidth }))
    put(); const o = new ResizeObserver(put); o.observe(b); return () => o.disconnect()
  }, [cat, cats.join()])
  useEffect(() => { root.current?.querySelectorAll<HTMLElement>("[data-off]").forEach(e => { (e as HTMLElement & { inert: boolean }).inert = e.dataset.off === "1" }) })

  /* ---- actions ---- */
  const rest = () => { s.current.run++; clearTimeout(s.current.timer); setBuy(null) }
  const go = (id: string | null) => {
    if (id === open) return
    rest(); setHot(""); setMine(id); tell(() => onOpenChange?.(items.find(o => o.id === id) ?? null))
    const e = grid.current; if (id && ph && !s.current.touring && e && e.getBoundingClientRect().top < 0) e.scrollIntoView({ behavior: still() ? "auto" : "smooth", block: "start" })
  }
  const shut = () => { const id = open; go(null); if (id && !s.current.touring) requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-hit="${CSS_ESC(id)}"]`)?.focus({ preventScroll: true })) }
  const filter = (c: string | null) => { if (c === cat && !open) return; const was = open; rest(); setHot(""); setMine(null); setCat(c); tell(() => { if (was) onOpenChange?.(null); if (c !== cat) onFilterChange?.(c) }) }
  const sizeOf = (o: GridItem) => (o.sizes?.length ? sizes[o.id] ?? o.defaultSize ?? o.sizes[0] : undefined)
  const pick = (o: GridItem, z: string) => { setSizes(q => ({ ...q, [o.id]: z })); tell(() => onSizeChange?.(o, z)) }
  const add = async (o: GridItem) => {
    if (buy?.id === o.id && buy.s === "busy") return
    const x = s.current, id = ++x.run; clearTimeout(x.timer)
    setBuy({ id: o.id, s: "busy" })
    try { await Promise.all([onAddToCart && !x.touring ? onAddToCart(o, sizeOf(o)) : null, wait(loadTime)]) } catch { if (x.run === id) setBuy({ id: o.id, s: "bad" }); return }
    setCart(c => c + 1); if (x.run !== id) return
    setBuy({ id: o.id, s: "done" }); x.timer = window.setTimeout(() => setBuy(null), 1600)
  }
  useEffect(() => () => { clearTimeout(s.current.timer); s.current.run++ }, [])
  const A = useRef({ go, filter, pick, add }); A.current = { go, filter, pick, add }
  const key = (e: React.KeyboardEvent) => {
    if (!open) return
    if (e.key === "Escape") { e.stopPropagation(); shut(); return }
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d || (e.target as Element).closest('[role="tablist"]')) return
    e.preventDefault(); const next = list[(list.findIndex(o => o.id === open) + d + list.length) % list.length].id
    go(next); requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-hit="${CSS_ESC(next)}"]`)?.focus({ preventScroll: true }))
  }
  const tabKey = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return
    e.preventDefault(); const l = [...tabs.current!.querySelectorAll<HTMLElement>("button")], b = l[(l.indexOf(document.activeElement as HTMLElement) + d + l.length) % l.length]; b.focus(); b.click()
  }

  /* ---- the demo tour ---- */
  const touch = useCallback((e: React.SyntheticEvent) => { if (e.nativeEvent.isTrusted) { s.current.touched = Date.now(); s.current.touring = false; setHot("") } }, [])
  useEffect(() => {
    if (!autoplay || still()) return
    let live = true; const x = s.current, idle = () => live && x.seen && Date.now() - x.touched > autoplayIdle, F = () => A.current
    const io = new IntersectionObserver(e => { x.seen = e[e.length - 1].isIntersecting }, { threshold: 0.2 }); io.observe(root.current!)
    // runs one step, then waits; false as soon as someone takes over
    const run = async (f: () => void, ms: number) => { if (!idle() || !x.touring) return false; f(); for (let t = 0; t < ms; t += 80) { await wait(80); if (!idle()) return false } return true }
    const one = async () => {
      const sized = items.find(o => o.sizes && o.sizes.length > 1), first = sized ?? items[0], others = items.filter(o => o !== first); if (!first) return
      const seq: [() => void, number][] = [
        [() => { F().filter(null); setSizes({}); setHot("") }, 2600],
        [() => setHot(first.id), 800], [() => { void F().add(first) }, 2400], [() => setHot(""), 400], [() => F().go(first.id), 1500],
      ]
      if (sized) seq.push([() => F().pick(sized, sized.sizes![Math.min(2, sized.sizes!.length - 1)]), 700])
      seq.push([() => { void F().add(first) }, 2500]); others.slice(0, 2).forEach(o => seq.push([() => F().go(o.id), 1600])); seq.push([() => F().go(null), 1300])
      if (showFilters) cats.forEach(c => seq.push([() => F().filter(c), 1500])); seq.push([() => F().filter(null), 1200])
      const end = others[others.length - 2] ?? others[0]; if (end) seq.push([() => F().go(end.id), 1800], [() => F().go(null), 1200])
      for (const [f, ms] of seq) if (!(await run(f, ms))) return
      setCart(0)
    }
    ;(async () => {
      await wait(900)
      while (live) { if (!idle() || document.hidden) { await wait(300); continue } x.touring = true; await one(); x.touring = false; if (live) await wait(200) }
    })()
    return () => { live = false; x.touring = false; io.disconnect() }
    // the tour reads the rest through A
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, autoplayIdle])

  const vars = { "--h": height ?? (backdrop ? "calc(100dvh - 36px)" : "min(720px, 100dvh)") } as React.CSSProperties
  const cls = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(" "), total = cartCount + cart
  return (
    <div ref={root} className={cls("pgd", backdrop && "bd", box.ready && "rdy", className)} style={{ ...vars, ...style }} onPointerDownCapture={touch} onKeyDownCapture={touch} onKeyDown={key}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="pg-pg">
        <div ref={ruler} className="pg-ruler" aria-hidden="true" />
        {(brand || showFilters || showCart) && <header ref={head}>
          <span className="pg-br">{brand}</span>
          {showFilters ? <div ref={tabs} className="pg-tabs" role="tablist" aria-label={T.filter} onKeyDown={tabKey}>
            <i style={{ width: pill.w, transform: `translateX(${pill.x}px)` }} />
            {[null, ...cats].map(k => <button type="button" key={k ?? "*"} role="tab" aria-selected={cat === k} tabIndex={cat === k ? 0 : -1} onClick={() => filter(k)}>{k ?? T.all}</button>)}
          </div> : <span />}
          <div className="pg-ct">
            {showCart && (onCartClick ? <button type="button" className="pg-dk pg-cb" onClick={onCartClick}>{T.cart(total)}</button> : <span aria-live="polite">{T.cart(total)}</span>)}
          </div>
        </header>}
        <section ref={grid} className="pg-grid" aria-label={T.products} style={{ height: H }}>
          {items.map(o => {
            const r = at[o.id], big = open === o.id, mini = !!open && !big, q = o.ratio || 1, b = buy?.id === o.id ? buy.s : "", z = sizeOf(o)
            let w = r?.[2] ?? 0, h = r?.[3] ?? 0, dx = 0, dy = 0; const k = mini ? 0.72 : big ? o.big ?? 0.82 : o.small ?? 0.46
            if (big) { if (ph) { h -= o.sizes?.length ? 246 : 194; dy = -(r[3] - h) / 2 + 8 } else { w -= 250; dx = -125 } } else if (!mini) dy = -12
            // a wide thing is judged by width, a tall one by height, so they all look the same size
            const iw = Math.min(w * (mini ? 0.7 : big ? 0.8 : k * (q < 0.5 ? 1 : 1.05)), (h * k) / q)
            return (
              <article key={o.id} className={cls("pg-c", !r && "pg-no", big && "pg-big", mini && "pg-mini", hot === o.id && "pg-hv")} data-off={r ? "0" : "1"} style={r ? { transform: `translate(${r[0]}px,${r[1]}px)`, width: r[2], height: r[3] } : undefined}>
                <button type="button" className="pg-hit" data-hit={o.id} aria-label={big ? o.name : T.open(o.name)} aria-expanded={big} onClick={() => go(o.id)} />
                <div className="pg-im"><div className="pg-art" style={{ width: r ? iw : 0, height: r ? iw * q : 0, transform: `translate(-50%,-50%) translate(${dx}px,${dy}px)` }}>{renderArt ? renderArt(o) : <Art kind={o.art ?? "notebook"} ratio={q} label={o.alt} />}</div></div>
                <svg className="pg-ar" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 12 12 2M4 2h8v8" /></svg>
                <div className="pg-ft" data-off={open ? "1" : "0"}>
                  <div><b>{o.name}</b><small>{o.category}</small></div>
                  <button type="button" className={cls("pg-pr", !!b && "pg-ok")} aria-label={`${T.add} ${o.name}, ${formatPrice(o.price)}`} aria-busy={b === "busy"} onClick={() => void add(o)}>
                    {b === "bad" ? <span className="pg-one">{T.retry}</span> : b ? <Label state={b} busy={T.adding}>{null}</Label> : <><span>{formatPrice(o.price)}</span><span>{T.add}</span></>}
                  </button>
                </div>
                <div className="pg-on" data-off={big ? "0" : "1"}>
                  <h2>{o.name}</h2><p>{o.note}</p>
                  {!!o.sizes?.length && <div className="pg-sz" role="group" aria-label={T.size}>{o.sizes.map(v => <button type="button" key={v} aria-pressed={v === z} onClick={() => pick(o, v)}>{v}</button>)}</div>}
                  <div className="pg-by"><button type="button" className="pg-go" aria-busy={b === "busy"} onClick={() => void add(o)}><Label state={b} done={T.added} busy={T.adding}>{b === "bad" ? T.again : T.addToCart}</Label></button><span aria-live="polite" className={b === "bad" ? "pg-bad" : undefined}>{b === "bad" ? T.failed : formatPrice(o.price)}</span></div>
                </div>
                <button type="button" className="pg-x" data-off={big ? "0" : "1"} aria-label={T.close} onClick={shut}><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="m2 2 10 10M12 2 2 12" /></svg></button>
              </article>
            )
          })}
        </section>
      </div>
    </div>
  )
}
/** Button words that turn into a spinner, then a tick. The button keeps its width the whole time. */
function Label({ state, children, done, busy }: { state: string; children: React.ReactNode; done?: string; busy: string }) {
  const at = state === "busy" ? 1 : state === "done" ? 2 : 0
  return (
    <span className="pg-lb" data-at={at}>
      <span aria-hidden={at !== 0}>{children}</span>
      <span aria-hidden={at !== 1}><svg className="pg-spin" viewBox="0 0 16 16" role="img" aria-label={busy}>{[0, 1, 2, 3, 4, 5, 6, 7].map(k => <path key={k} d="M8 1.500v3" transform={`rotate(${k * 45} 8 8)`} opacity={0.25 + (0.75 * k) / 7} />)}</svg></span>
      <span aria-hidden={at !== 2}><svg className="pg-tick" viewBox="0 0 14 14" aria-hidden="true"><path d="m2.500 7.500 3 3 6-7" /></svg>{done}</span>
    </span>
  )
}

function CSS_ESC(v: string) { return v.replace(/["\\]/g, "\\$&") }

export function Demo() {
  return <ProductGrid backdrop autoplay />
}
