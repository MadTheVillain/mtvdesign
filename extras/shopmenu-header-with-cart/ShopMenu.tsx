"use client"
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * ShopMenu: a shop header with three different menus and a cart, one open at a time (React 18/19 + TypeScript, no dependencies).
 *
 * Left pill: your menus. Point at one and the soft pill slides to it, the panel drops in and the page behind goes quiet.
 *   - kind "groups": cards of links, each card with a picture that follows the link you point at.
 *   - kind "places": big names beside one whole picture.
 *   - kind "notes": short answers under a line figure. Five lines bend from one figure into the next.
 * Right pill: ZIP code and Cart (n). The cart has quantity, remove with "Put it back", a total and a checkout in two steps.
 * The menu and the cart are never open together. Escape, a click outside or leaving the menu closes it.
 * Add to Cart: a copy of the box lifts off, turns into the product picture and lands on Cart; the count changes as it lands.
 *
 * Pictures are drawn in code. An image value of "art:0" to "art:5" draws a built-in print from the page colors; any
 * other string is used as an image address. Colors come from the page tokens, so it follows light and dark.
 *
 * What you get: the header with its panels. It is a 42px row as wide as its parent; the panels float over what is below.
 * demoPage (default false) adds a quiet shop page under it: a line of text and three boxes with Add to Cart.
 *   <ShopMenu menus={...} products={...} apiRef={shop} onCheckout={...} />
 * From your own product cards call
 *   shop.current?.add("mug", event.currentTarget)   // the element the copy flies from
 *
 * Checkout: onCheckout={async ({ items, total, zip }) => { ... }}. Throw to show an error. Without it the order is only pretend.
 * No card details are asked for here: send people to your payment page from onCheckout.
 *
 * Demo tour (autoplay, off by default): it shows every menu, adds two prints, changes the cart and checks out. It stops
 * when someone touches it and starts again after `autoplayIdle` ms. It never calls your callbacks. Reduced motion: no tour.
 */
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"

export type ShopProduct = { id: string; name: string; /** Small line above the name, e.g. "Poster". */ kind?: string; price: number; image: string }
export type ShopLink = { label: string; image: string; href?: string; /** Demo page only: the sentence shown after choosing it. */ note?: string }
export type ShopFigure = "rings" | "sheets" | "arrows" | "return"
export type ShopMenuItem =
  | { label: string; kind: "groups"; groups: { title: string; links: ShopLink[] }[] }
  | { label: string; kind: "places"; links: ShopLink[] }
  | { label: string; kind: "notes"; notes: { label: string; text: string; figure?: ShopFigure }[] }
export type ShopCartItem = { id: string; quantity: number }
export type ShopOrder = { items: (ShopProduct & { quantity: number })[]; subtotal: number; delivery: number; total: number; zip: string }
export type ShopMenuApi = {
  /** Adds one. Pass the element it should fly from (a card or a photo). */
  add: (id: string, from?: Element | null) => void
  /** "cart", the index of a menu, or null to close. */
  open: (panel: "cart" | number | null) => void
  clear: () => void
}

export type ShopMenuProps = {
  /** First button of the left pill. */
  brand?: string
  menus?: ShopMenuItem[]
  products?: ShopProduct[]
  /** Demo page: ids of the three products in the boxes. */
  featured?: string[]
  defaultCart?: ShopCartItem[]
  maxQuantity?: number
  /** Flat delivery price added to the total. */
  delivery?: number
  zip?: string
  showZip?: boolean
  formatPrice?: (amount: number) => string
  /** Demo page: the small line at the top. */
  tagline?: string
  /** ms before the menu opens on hover, and closes after leaving. */
  openDelay?: number
  closeDelay?: number
  /** Length of the Add to Cart flight in ms. */
  flightTime?: number
  apiRef?: { current: ShopMenuApi | null }
  text?: Partial<typeof TEXT>
  autoplay?: boolean
  autoplayIdle?: number
  /** Adds a quiet shop page under the header: a line of text and three boxes with Add to Cart. Default false. */
  demoPage?: boolean
  /** Start with a menu (its index) or the cart open. */
  initialPanel?: number | "cart"
  className?: string
  style?: React.CSSProperties
  onBrand?: () => void
  onLinkSelect?: (link: ShopLink, menu: string) => void
  onAdd?: (product: ShopProduct) => void
  onCartChange?: (items: ShopCartItem[]) => void
  onZipChange?: (zip: string) => void
  onCheckout?: (order: ShopOrder) => Promise<unknown> | unknown
  onOpenChange?: (panel: "menu" | "cart" | null) => void
}

const TEXT = {
  cart: "Cart", add: "Add to Cart", added: "Added", clear: "Clear", checkout: "Quick Checkout", pay: "Pay", placing: "Placing order…", keep: "Keep Looking",
  startAgain: "Start Again", notYet: "Not Yet", viewTotal: "View Total", hideTotal: "Hide Total", putBack: "Put it back", empty: "Your cart is empty.",
  items: "Prints", deliveryTo: "Delivery to", total: "Total", free: "Free", zip: "Delivery ZIP code",
  removed: (name: string) => `${name} removed.`,
  placed: (zip: string) => `Order placed. It leaves for ${zip} tomorrow.`,
  error: "The order did not go through. Nothing was charged. Try again.",
}
const IMG = { sun: "art:0", arch: "art:1", rings: "art:2", stripes: "art:3", dots: "art:4", waves: "art:5" }
const PRODUCTS: ShopProduct[] = [
  { id: "waves", name: "Slow Waves", kind: "Framed print", price: 60, image: IMG.waves },
  { id: "sun", name: "Black Sun", kind: "Poster", price: 45, image: IMG.sun },
  { id: "stripes", name: "Night Stripes", kind: "Poster", price: 45, image: IMG.stripes },
  { id: "arch", name: "Arches", kind: "Framed print", price: 70, image: IMG.arch },
  { id: "rings", name: "Still Rings", kind: "Canvas", price: 90, image: IMG.rings },
  { id: "dots", name: "Halftone Field", kind: "Canvas", price: 85, image: IMG.dots },
]
const MENUS: ShopMenuItem[] = [
  { label: "Shop", kind: "groups", groups: [
    { title: "By Mood", links: [{ label: "Quiet", image: IMG.arch }, { label: "Bold", image: IMG.sun }, { label: "Dreamy", image: IMG.waves }] },
    { title: "By Type", links: [{ label: "Framed print", image: IMG.dots }, { label: "Poster", image: IMG.stripes }, { label: "Canvas", image: IMG.rings }] },
  ] },
  { label: "Explore", kind: "places", links: [
    { label: "Soft hills", image: IMG.arch }, { label: "By the water", image: IMG.waves }, { label: "Open fields", image: IMG.dots },
    { label: "Night shift", image: IMG.stripes, note: "Diagonal lines, no moon." }, { label: "The black sun", image: IMG.sun, note: "One disc, nothing else." },
  ] },
  { label: "About", kind: "notes", notes: [
    { label: "How we print", text: "Pigment ink on cotton paper, one sheet at a time.", figure: "rings" },
    { label: "Paper", text: "310 gram cotton. The blacks stay black.", figure: "sheets" },
    { label: "Delivery", text: "$6 anywhere in the country. It leaves the next day.", figure: "arrows" },
    { label: "Returns", text: "Send it back within 30 days if it does not suit the room.", figure: "return" },
  ] },
]
const FEATURED = ["waves", "rings", "dots"]
const CART: ShopCartItem[] = [{ id: "waves", quantity: 1 }, { id: "sun", quantity: 1 }, { id: "stripes", quantity: 1 }]
type Pal = { ink: string; paper: string; paper2: string }
/** Reads a CSS color (token plus fallback) as an opaque rgb string. */
function resolveCss(host: HTMLElement, expr: string): string {
  const d = document.createElement("span")
  d.style.color = expr; d.style.display = "none"; host.appendChild(d)
  const c = getComputedStyle(d).color; host.removeChild(d)
  const n = (c.match(/[\d.]+/g) || ["17", "17", "16"]).map(Number), k = /^color\(/.test(c) ? 255 : 1
  return `rgb(${Math.round(n[0] * k)},${Math.round(n[1] * k)},${Math.round(n[2] * k)})`
}
const tok = (host: HTMLElement, name: string, fb: number) => parseFloat(getComputedStyle(host).getPropertyValue(name)) || fb
const artCache = new Map<string, string>()
/** Draws print n (0 to 5) on a 300x400 canvas and returns a data address. */
function artUrl(n: number, P: Pal): string {
  const key = n + "|" + P.ink + P.paper + P.paper2, hit = artCache.get(key)
  if (hit) return hit
  const w = 300, h = 400, cv = document.createElement("canvas"); cv.width = w; cv.height = h
  const c = cv.getContext("2d")!, kind = ((n % 6) + 6) % 6, dark = kind === 0 || kind === 3
  const bg = dark ? P.ink : kind === 2 || kind === 5 ? P.paper2 : P.paper, fg = dark ? P.paper : P.ink
  c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.strokeStyle = fg
  if (kind === 0) { c.beginPath(); c.arc(w * 0.5, h * 0.44, w * 0.3, 0, 6.2832); c.fill(); c.fillStyle = bg; c.beginPath(); c.arc(w * 0.62, h * 0.38, w * 0.24, 0, 6.2832); c.fill() }
  else if (kind === 1) { for (let k = 0; k < 7; k++) { const r = w * (0.42 - k * 0.055); c.globalAlpha = k % 2 ? 0.45 : 1; c.beginPath(); c.arc(w / 2, h * 0.66, r, Math.PI, 0); c.lineTo(w / 2 + r, h * 0.8); c.lineTo(w / 2 - r, h * 0.8); c.closePath(); c.fill() } c.globalAlpha = 1 }
  else if (kind === 2) { c.lineWidth = 3; for (let k = 1; k < 14; k++) { c.globalAlpha = 1 - k * 0.055; c.beginPath(); c.arc(w * 0.3, h * 0.58, k * w * 0.075, 0, 6.2832); c.stroke() } c.globalAlpha = 1; c.beginPath(); c.arc(w * 0.3, h * 0.58, w * 0.05, 0, 6.2832); c.fill() }
  else if (kind === 3) { c.save(); c.translate(w / 2, h / 2); c.rotate(-0.5); for (let k = -16; k < 16; k++) { c.globalAlpha = 0.25 + 0.75 * ((k + 16) / 32); c.fillRect(-w, k * 24, w * 2, 8 + (k + 16) * 0.3) } c.restore(); c.globalAlpha = 1 }
  else if (kind === 4) { for (let y = 0; y < 32; y++) for (let x = 0; x < 22; x++) { const d = Math.hypot(x - 15, y - 10) / 26; c.beginPath(); c.arc(w * 0.08 + x * (w * 0.84) / 21, h * 0.08 + y * (h * 0.72) / 31, Math.max(1, 7 * (1 - d)), 0, 6.2832); c.fill() } }
  else { c.beginPath(); c.arc(w * 0.7, h * 0.28, w * 0.12, 0, 6.2832); c.fill(); c.lineWidth = 4; for (let k = 0; k < 10; k++) { c.globalAlpha = 1 - k * 0.08; c.beginPath(); for (let x = 0; x <= w; x += 6) { const y = h * (0.46 + k * 0.05) + Math.sin(x * 0.03 + k * 0.7) * 14; x ? c.lineTo(x, y) : c.moveTo(x, y) } c.stroke() } c.globalAlpha = 1 }
  const url = cv.toDataURL("image/png"); artCache.set(key, url); return url
}
const money = (n: number) => "$" + n.toFixed(2)

const CSS = `/* shield: a site's own resets must not change the component */
:where(.spm) *,:where(.spm) *::before,:where(.spm) *::after{box-sizing:border-box;border:0 solid;margin:0;padding:0}
:where(.spm) button,:where(.spm) input{font:inherit;letter-spacing:inherit;color:inherit;background:none;border-radius:0;text-align:inherit}
:where(.spm) a{color:inherit;text-decoration:none}:where(.spm) ul{list-style:none}:where(.spm) img,:where(.spm) svg{display:block;max-width:none}
.spm{--page:var(--ql-bg,#f3f2ee);--box:var(--ql-surface-1,#faf9f6);--card:var(--ql-surface-2,#eeede8);--picked:var(--ql-surface-3,#e5e3dc);--hover:color-mix(in srgb,var(--ql-surface-3,#e5e3dc) 80%,var(--ql-text,#111110));--ink:var(--ql-text,#111110);--muted:var(--ql-text-3,#6d6b64);--acc:var(--ql-accent,#111110);--onacc:var(--ql-on-accent,#faf9f6);--ring:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09),0 1px 2px rgba(17,17,16,.05));--e:cubic-bezier(.165,.84,.44,1);--x:0px;--mh:calc(100vh - 90px);position:relative;width:100%;box-sizing:border-box;container-type:inline-size;color:var(--ink);font:400 var(--ql-t-16,1rem)/1.15 var(--ql-font,Inter,-apple-system,"Segoe UI",sans-serif);letter-spacing:-.012em;text-align:left;-webkit-font-smoothing:antialiased}
.spm.bd{height:100%;min-height:440px;overflow:hidden;background:var(--page)}
.spm button,.spm a{cursor:pointer;-webkit-tap-highlight-color:transparent}.spm :focus-visible{outline:2px solid var(--ql-focus,#2a4bd7);outline-offset:2px}
.spm .sp-w{position:relative;height:100%;display:flex;flex-direction:column}.spm.bd .sp-w{--x:clamp(16px,3.2cqw,42px)}
.spm .sp-top{position:relative;z-index:5;flex:none;display:flex;justify-content:space-between;align-items:flex-start;height:42px;padding:0 var(--x);pointer-events:none}.spm.bd .sp-top{height:62px;padding-top:20px}.spm .sp-side{position:relative;pointer-events:auto}
.spm .sp-bar{position:relative;display:inline-flex;height:42px;padding:5px;border-radius:var(--ql-r-pill,999px);background:var(--card);box-shadow:var(--ring)}
.spm .sp-bar button::after,.spm .sp-bar label::after{content:"";position:absolute;inset:-6px 0}
.spm .sp-bar button,.spm .sp-bar label{position:relative;z-index:1;height:32px;padding:0 17px;border-radius:var(--ql-r-pill,999px);color:var(--muted);white-space:nowrap;transition:color var(--ql-m-fast,160ms);display:flex;align-items:center}
.spm .sp-bar button:hover,.spm .sp-bar [aria-expanded=true],.spm .sp-bar label:hover,.spm .sp-bar label:focus-within{color:var(--ink)}
.spm .sp-bar>i{position:absolute;z-index:0;top:5px;left:0;height:32px;border-radius:var(--ql-r-pill,999px);background:var(--picked);opacity:0;transition:transform var(--ql-m-move,400ms) var(--e),width var(--ql-m-move,400ms) var(--e),opacity var(--ql-m-fast,160ms)}
.spm .sp-zip input{width:54px;outline:0;cursor:text;font-variant-numeric:tabular-nums;text-align:center}.spm .sp-zip:has(:focus-visible){outline:2px solid var(--ql-focus,#2a4bd7)}
.spm .sp-got{animation:sp-got var(--ql-m-move,400ms) var(--e)}@keyframes sp-got{40%{transform:scale(1.08)}}
.spm .sp-drop{position:absolute;top:55px;left:0;width:282px;display:grid;gap:13px}.spm .sp-drop.places{width:460px}.spm .sp-drop.notes{width:430px}
.spm .sp-cart{position:absolute;top:55px;right:0;width:min(383px,calc(100cqw - 2*var(--x)));display:flex;flex-direction:column;gap:13px;max-height:var(--mh)}
.spm .sp-drop,.spm .sp-cart{transition:opacity var(--ql-m-fast,160ms) var(--e),transform var(--ql-m-move,400ms) var(--e),visibility 0s}.spm .shut{visibility:hidden;pointer-events:none;opacity:0;transition:opacity var(--ql-m-fast,160ms) var(--e),transform var(--ql-m-fast,160ms) var(--e),visibility 0s var(--ql-m-fast,160ms)}.spm .sp-cart.shut{transform:translateY(-8px)}
@keyframes sp-come{from{opacity:0;transform:translateY(-10px)}}.spm .go>*{animation:sp-come var(--ql-m-move,400ms) var(--e) backwards;animation-delay:calc(var(--i,0)*45ms)}
.spm .sp-card{position:relative;border-radius:var(--ql-r-4,24px);background:var(--card);box-shadow:var(--ring);transition:background-color var(--ql-m-fast,160ms) var(--e),color var(--ql-m-fast,160ms) var(--e)}.spm .sp-card small{display:block;font-size:var(--ql-t-11,.6875rem);letter-spacing:0;line-height:1}
.spm .sp-pic{position:absolute;right:11px;top:11px;width:100px;height:calc(100% - 22px);max-height:121px;border-radius:var(--ql-r-2,12px);overflow:hidden;background:var(--picked)}
.spm .sp-pic img,.spm .sp-one img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transform:scale(1.06);transition:opacity var(--ql-m-move,400ms) var(--e),transform var(--ql-m-move,400ms) var(--e)}.spm .sp-pic img.on,.spm .sp-one img.on{opacity:1;transform:none}
.spm .sp-grp{min-height:143px;padding:16px 16px 9px;color:var(--muted)}.spm .sp-grp.on{background:var(--picked);color:var(--ink)}.spm .sp-grp ul{margin-top:12px;width:max-content;max-width:150px}
.spm .sp-grp .lk{display:flex;align-items:center;min-height:44px;height:44px;transition:opacity var(--ql-m-fast,160ms),transform var(--ql-m-move,400ms) var(--e)}.spm .sp-grp .lk.h{transform:translateX(3px)}.spm .sp-grp.on.any .lk:not(.h){opacity:.5}.spm .sp-grp .sp-pic{opacity:0;transition:opacity var(--ql-m-fast,160ms)}.spm .sp-grp.on .sp-pic{opacity:1}
.spm .sp-places{display:flex;justify-content:space-between;gap:20px;padding:11px 11px 11px 16px}.spm .sp-places ul{display:flex;flex-direction:column;justify-content:space-between;padding:4px 0}.spm .sp-places .lk{display:flex;align-items:center;width:100%;height:44px;font-size:var(--ql-t-28,1.75rem);letter-spacing:-.025em;white-space:nowrap;color:var(--muted);transition:color var(--ql-m-fast,160ms)}.spm .sp-places .lk.on{color:var(--ink)}
.spm .sp-one{flex:none;position:relative;width:180px;height:240px;border-radius:var(--ql-r-2,12px);overflow:hidden;background:var(--picked)}
.spm .sp-tell{display:grid;grid-template-columns:110px 1fr;gap:20px;padding:10px 16px}.spm .sp-tell li button{width:100%;height:36px;color:var(--muted);transition:color var(--ql-m-fast,160ms)}.spm .sp-tell li .on{color:var(--ink)}
.spm .sp-out{display:flex;flex-direction:column;justify-content:space-between;gap:16px;padding:7px 0 5px}.spm .sp-out svg{margin:0 auto;width:160px;height:84px;overflow:visible;fill:none;stroke:var(--ink);stroke-width:1.3;stroke-linejoin:round;stroke-linecap:round}.spm .sp-out p{font-size:var(--ql-t-20,1.25rem);line-height:26px;min-height:52px;letter-spacing:-.02em;text-wrap:balance;animation:sp-come var(--ql-m-move,400ms) var(--e)}
.spm .sp-list{display:flex;flex-direction:column;gap:13px;min-height:0;overflow-y:auto;scrollbar-width:none;border-radius:var(--ql-r-4,24px);overscroll-behavior:contain}.spm .sp-list::-webkit-scrollbar{display:none}.spm .sp-list:empty{display:none}.spm .sp-list.more{-webkit-mask-image:linear-gradient(#000 calc(100% - 44px),#0000);mask-image:linear-gradient(#000 calc(100% - 44px),#0000)}.spm .sp-cart>*:not(.sp-list){flex:none}
.spm .sp-fold{display:grid;grid-template-rows:1fr;flex:none;transition:grid-template-rows var(--ql-m-move,400ms) var(--e),margin var(--ql-m-move,400ms) var(--e),opacity var(--ql-m-fast,160ms)}.spm .sp-fold>div{overflow:hidden;min-height:0;border-radius:var(--ql-r-4,24px)}.spm .sp-fold.out{grid-template-rows:0fr;margin-bottom:-13px;opacity:0;pointer-events:none}
.spm .sp-item{height:143px;padding:16px;display:flex;flex-direction:column}.spm .sp-item b{font-weight:400;margin-top:16px;max-width:min(232px,100% - 112px);line-height:1.08}.spm .sp-pr{margin-top:auto;font-variant-numeric:tabular-nums;display:flex;align-items:center;height:20px;gap:14px}
.spm .sp-qty{display:flex;align-items:center;gap:2px;opacity:0;transform:translateX(-6px);transition:opacity var(--ql-m-fast,160ms),transform var(--ql-m-move,400ms) var(--e);font-size:var(--ql-t-14,.875rem)}.spm .sp-qty button{width:28px;height:28px;border-radius:var(--ql-r-pill,999px);display:grid;place-items:center;transition:background-color var(--ql-m-fast,160ms)}.spm .sp-qty button:hover,.spm .sp-qty button.h{background:var(--hover)}.spm .sp-qty button:active{transform:scale(.92)}.spm .sp-qty span{min-width:16px;text-align:center}
.spm .sp-item.h,.spm .sp-item:focus-within{background:var(--picked)}.spm .sp-item.h .sp-qty,.spm .sp-item:focus-within .sp-qty{opacity:1;transform:none}
@media(hover:hover){.spm .sp-item:hover{background:var(--picked)}.spm .sp-item:hover .sp-qty{opacity:1;transform:none}.spm .sp-item:hover .sp-pic img{transform:scale(1.04)}}
@media(hover:none){.spm .sp-qty{opacity:1;transform:none}.spm .sp-qty button{width:44px;height:44px;margin:-8px 0}}
@media(max-height:760px){.spm .sp-item{height:128px}}
.spm .sp-acts{display:flex;flex-direction:column;gap:13px;align-items:flex-start}.spm .sp-sum.on+.sp-acts{flex-direction:row}
.spm .sp-pill{height:38px;padding:0 16px;border-radius:var(--ql-r-pill,999px);background:var(--picked);white-space:nowrap;transition:background-color var(--ql-m-fast,160ms),transform var(--ql-m-press,150ms) var(--e);font-variant-numeric:tabular-nums}.spm .sp-pill:active,.spm .sp-pill.h{transform:scale(.97)}.spm .sp-pill.ink{background:var(--acc);color:var(--onacc)}
@media(hover:hover){.spm .sp-pill:hover{background:var(--hover)}.spm .sp-pill.ink:hover{background:color-mix(in srgb,var(--acc) 86%,var(--page))}}.spm .sp-pill.ink:disabled{cursor:default;color:var(--muted);background:var(--card)}
.spm .sp-sum{width:100%;display:grid;grid-template-rows:0fr;margin-top:-13px;transition:grid-template-rows var(--ql-m-move,400ms) var(--e),margin var(--ql-m-move,400ms) var(--e)}.spm .sp-sum.on{grid-template-rows:1fr;margin-top:0}.spm .sp-sum>div{overflow:hidden;min-height:0}.spm .sp-sum dl{padding:13px 16px;border-radius:var(--ql-r-4,24px);background:var(--card);display:grid;grid-template-columns:1fr auto;gap:8px;font-variant-numeric:tabular-nums}.spm .sp-sum dt{color:var(--muted)}.spm .sp-sum dd{text-align:right}
.spm .sp-cart>[role=status]:empty{display:none}.spm .sp-note{padding:20px 16px;border-radius:var(--ql-r-4,24px);background:var(--card);width:100%;line-height:1.4;color:var(--muted)}.spm .sp-note button,.spm .sp-say button{color:var(--ink);text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px}
/* demo page */
.spm .sp-shop{flex:1;min-height:0;margin:18px var(--x) var(--x);display:grid;grid-template:1fr 1fr/1.6fr 1fr;gap:13px;transition:opacity var(--ql-m-move,400ms) var(--e),transform var(--ql-m-move,400ms) var(--e)}.spm .dim .sp-shop{opacity:.55;transform:scale(.985)}
.spm .sp-box{position:relative;min-width:0;border-radius:var(--ql-r-4,24px);background:var(--box)}.spm .sp-box:first-child{grid-row:span 2}
.spm .sp-m{position:absolute;left:16px;right:16px;bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:12px;transition:opacity var(--ql-m-fast,160ms) var(--e),transform var(--ql-m-move,400ms) var(--e)}.spm .sp-m p{min-width:0;line-height:1.3}.spm .sp-m p span{color:var(--muted);margin-left:8px;font-variant-numeric:tabular-nums}.spm .sp-m .sp-pill{flex:none;height:36px}
@media(hover:hover){.spm .sp-m{opacity:0;transform:translateY(8px)}.spm .sp-box:hover .sp-m,.spm .sp-box:focus-within .sp-m,.spm .sp-box.h .sp-m{opacity:1;transform:none}}
.spm .sp-veil{position:absolute;inset:0;z-index:4;display:none}.spm .dim .sp-veil{display:block}
.spm .sp-say{position:absolute;z-index:4;top:20px;left:50%;transform:translateX(-50%);height:42px;display:flex;align-items:center;white-space:nowrap;color:var(--muted);transition:opacity var(--ql-m-fast,160ms)}.spm .sp-say p{animation:sp-come var(--ql-m-move,400ms) var(--e)}.spm .dim .sp-say{opacity:0;pointer-events:none}
.spm .sp-th{position:absolute;z-index:3;right:12px;bottom:6px;font-size:var(--ql-t-13,.8125rem);color:var(--muted);padding:8px}
.spm .sp-fly{position:absolute;inset:0;z-index:20;pointer-events:none}.spm .sp-fly>div{position:absolute;left:0;top:0}.spm .sp-fly>div>div{overflow:hidden;background:var(--card);border-radius:var(--ql-r-4,24px);transform-origin:0 0}.spm .sp-fly img{width:100%;height:100%;object-fit:cover}
@container (max-width:760px){.spm .sp-w{font-size:var(--ql-t-16,1rem)}.spm .sp-bar button,.spm .sp-bar label{padding:0 9px;font-size:var(--ql-t-14,.875rem)}.spm .sp-drop.sp-drop{width:calc(100cqw - 2*var(--x));transform:none!important}.spm .sp-places .lk{font-size:var(--ql-t-20,1.25rem);height:36px}.spm .sp-one{width:144px;height:192px}.spm .sp-tell{grid-template-columns:1fr;gap:12px}.spm .sp-tell ul{display:grid;grid-template-columns:1fr 1fr}.spm .sp-out p{font-size:var(--ql-t-20,1.25rem)}.spm .sp-say{top:66px;font-size:var(--ql-t-14,.875rem)}.spm .sp-shop{margin-top:48px;margin-bottom:34px;grid-template:1.6fr 1fr/1fr 1fr}.spm .sp-box:first-child{grid-row:auto;grid-column:span 2}.spm .sp-m{left:12px;right:12px;bottom:12px}.spm .sp-box:not(:first-child) .sp-m{flex-direction:column;align-items:flex-start}.spm .sp-bar .sp-zip{display:none}.spm .sp-side.l>.sp-bar{transition:opacity var(--ql-m-fast,160ms)}.spm .incart .sp-side.l>.sp-bar{opacity:0;pointer-events:none}.spm .incart .sp-side.l{position:absolute}.spm .incart .sp-side.r{margin-left:auto}.spm .incart .sp-bar .sp-zip{display:flex}.spm .sp-item{height:132px}.spm .sp-grp .lk{height:36px}}
@media(prefers-reduced-motion:reduce){.spm *{transition-duration:.01ms!important;animation:none!important}}
/* 44px hit areas without changing the layout */
.spm .sp-bar button,.spm .sp-bar label,.spm .sp-pill,.spm .sp-qty button{position:relative}
.spm .sp-bar button::after,.spm .sp-bar label::after,.spm .sp-pill::after{content:"";position:absolute;inset:-6px 0}.spm .sp-qty button::after{content:"";position:absolute;inset:-8px}
@media(hover:none){.spm .sp-grp .lk{height:44px}.spm .sp-tell li button{height:44px}}
.spm .sp-boxart{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit;pointer-events:none}
.spm .sp-m{padding:8px 8px 8px 16px;border-radius:var(--ql-r-pill,999px);background:var(--box);box-shadow:var(--ring)}
.spm .sp-th{display:none}
`

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches

/* ---- the line figures: always five lines, each figure only places them differently ---- */
type Pt = [number, number]
const along = (P: Pt[], t: number): Pt => { const n = P.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f] }
const FORMS: Record<ShopFigure, (k: number, t: number) => Pt> = {
  rings: (k, t) => [42 + k * 19 - 40 * Math.cos(t * 2 * Math.PI), 42 - 40 * Math.sin(t * 2 * Math.PI)],
  sheets: (k, t) => { const y = 24 + k * 9; return along([[22, y], [80, y - 22], [138, y], [80, y + 22], [22, y]], t) },
  arrows: (k, t) => along([[22 + k * 19, 2], [62 + k * 19, 42], [22 + k * 19, 82]], t),
  return: (k, t) => { const R = 40 - k * 8; if (t < 0.25) return [138 - 308 * t, 42 - R]; if (t > 0.75) return [61 + 308 * (t - 0.75), 42 + R]; const a = (t - 0.25) * 2 * Math.PI; return [61 - R * Math.sin(a), 42 - R * Math.cos(a)] },
}
const ORDER: ShopFigure[] = ["rings", "sheets", "arrows", "return"]
function Figure({ name }: { name: ShopFigure }) {
  const el = useRef<SVGSVGElement>(null), now = useRef<Pt[][] | null>(null)
  useIso(() => {
    const L = [...el.current!.querySelectorAll("path")], N = 48, to = L.map((_, j) => Array.from({ length: N + 1 }, (_x, i) => FORMS[name](j, i / N)))
    const from = now.current, t0 = performance.now(); let raf = 0
    const step = (t: number) => {
      let busy = false
      now.current = to.map((line, j) => {
        const u = from ? Math.min(1, Math.max(0, (t - t0 - j * 35) / 620)) : 1, e = 1 - Math.pow(1 - u, 4); if (u < 1) busy = true
        const q = line.map((b, i): Pt => { const a = from ? from[j][i] : b; return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e] })
        L[j].setAttribute("d", "M" + q.map(p => p[0].toFixed(2) + " " + p[1].toFixed(2)).join("L")); return q
      })
      if (busy) raf = requestAnimationFrame(step)
    }
    if (from && still()) { now.current = null; step(t0 + 1e5) } else step(t0)
    return () => cancelAnimationFrame(raf)
  }, [name])
  return <svg ref={el} viewBox="0 0 160 84" aria-hidden="true"><path /><path /><path /><path /><path /></svg>
}

function Go({ link, ...rest }: { link: ShopLink } & React.HTMLAttributes<HTMLElement>) {
  return link.href ? <a href={link.href} {...rest}>{link.label}</a> : <button type="button" {...rest}>{link.label}</button>
}

type Row = { id: string; q: number; out?: boolean }

export default function ShopMenu(props: ShopMenuProps) {
  const {
    brand = "quantlab", menus = MENUS, products = PRODUCTS, featured = FEATURED, defaultCart = CART, maxQuantity = 9, delivery = 6, zip: zip0 = "12345", showZip = true,
    formatPrice = money, tagline = "Prints, made to order.", openDelay = 90, closeDelay = 320, flightTime = 950, apiRef, text,
    autoplay = false, autoplayIdle = 6000, demoPage = false, initialPanel, className, style,
  } = props
  const T = { ...TEXT, ...text }, p = useRef(props); p.current = props
  const start = (): Row[] => defaultCart.map(c => ({ id: c.id, q: c.quantity }))
  const [panel, setPanel] = useState<"" | "menu" | "cart">(initialPanel === undefined ? "" : initialPanel === "cart" ? "cart" : "menu"), [cur, setCur] = useState(typeof initialPanel === "number" ? initialPanel : 0), [opens, setOpens] = useState(initialPanel === undefined ? 0 : 1)
  const [grp, setGrp] = useState(0), [hov, setHov] = useState<string>(""), [pics, setPics] = useState<Record<number, number>>({}), [at, setAt] = useState(0)
  const [rows, setRows] = useState<Row[]>(start), [stage, setStage] = useState(0), [gone, setGone] = useState<{ id: string; at: number } | null>(null), [sum, setSum] = useState(false), [bad, setBad] = useState(false)
  const [zip, setZip] = useState(zip0), [say, setSay] = useState<string | null>(null), [added, setAdded] = useState(""), [got, setGot] = useState(0), [hot, setHot] = useState("")
  const [pal, setPal] = useState<Pal | null>(null)
  const root = useRef<HTMLDivElement>(null), nav = useRef<HTMLDivElement>(null), cb = useRef<HTMLDivElement>(null), tabs = useRef<(HTMLButtonElement | null)[]>([]), ct = useRef<HTMLButtonElement>(null)
  const drop = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), buy = useRef<HTMLButtonElement>(null), air = useRef<HTMLDivElement>(null), boxes = useRef<Record<string, HTMLElement | null>>({})
  // the newest values, for timers and the tour
  const s = useRef({ panel: (initialPanel === undefined ? "" : initialPanel === "cart" ? "cart" : "menu") as string, cur: typeof initialPanel === "number" ? initialPanel : 0, rows, stage: 0, zip: zip0, good: zip0, touched: -1e9, touring: false, late: 0 as any, opened: 0, alive: true, note: 0 as any, addT: 0 as any })
  // the palette for the drawn pictures, read from the page tokens (again after every render that changes it)
  useIso(() => {
    const el = root.current; if (!el) return
    const next = { ink: resolveCss(el, "var(--ql-text, #111110)"), paper: resolveCss(el, "var(--ql-surface-1, #faf9f6)"), paper2: resolveCss(el, "var(--ql-surface-3, #e5e3dc)") }
    setPal(o => o && o.ink === next.ink && o.paper === next.paper && o.paper2 === next.paper2 ? o : next)
  })
  const pic = (src: string) => { const m = /^art:(\d+)$/.exec(src); return m ? (pal ? artUrl(+m[1], pal) : "") : src }
  const find = (id: string) => products.find(x => x.id === id)
  const live = rows.filter(r => !r.out && find(r.id)), count = stage === 3 ? 0 : live.reduce((a, r) => a + r.q, 0)
  const subtotal = live.reduce((a, r) => a + r.q * find(r.id)!.price, 0)
  const mine = () => !s.current.touring // callbacks are only for what a person does

  const put = (f: (r: Row[]) => Row[]) => { const n = f(s.current.rows); s.current.rows = n; setRows(n); if (mine()) p.current.onCartChange?.(n.filter(r => !r.out).map(r => ({ id: r.id, quantity: r.q }))) }
  const step = (n: number) => { s.current.stage = n; setStage(n) }
  const show = (to: "" | "menu" | "cart", k = s.current.cur) => {
    const x = s.current; clearTimeout(x.late); const fresh = to && (x.panel !== to || (to === "menu" && x.cur !== k)), changed = x.panel !== to
    x.panel = to; x.cur = k; setPanel(to); setCur(k)
    if (fresh) { x.opened = performance.now(); setOpens(n => n + 1); if (to === "menu") { setGrp(0); setPics({}); setHov(""); setAt(0) } }
    if (changed && mine()) p.current.onOpenChange?.(to || null)
  }
  const choose = (l: ShopLink) => { show(""); setSay(l.note || l.label + "."); if (mine()) p.current.onLinkSelect?.(l, menus[s.current.cur]?.label) }
  const reset = (r: Row[]) => { put(() => r); step(0); setGone(null); setSum(false); setBad(false) }

  const more = (id: string) => put(r => r.map(x => x.id === id ? { ...x, q: Math.min(maxQuantity, x.q + 1) } : x))
  const less = (id: string) => {
    const r = s.current.rows, i = r.findIndex(x => x.id === id && !x.out); if (i < 0) return
    if (r[i].q > 1) { put(a => a.map(x => x.id === id ? { ...x, q: x.q - 1 } : x)); return }
    if (mine() && list.current?.contains(document.activeElement)) buy.current?.focus({ preventScroll: true })
    put(a => a.map(x => x.id === id ? { ...x, out: true } : x)); setGone({ id, at: i }); setTimeout(() => sweep(), 460)
    clearTimeout(s.current.note); s.current.note = setTimeout(() => s.current.alive && setGone(null), 6000)
  }
  const sweep = () => { if (s.current.alive) { s.current.rows = s.current.rows.filter(x => !x.out); setRows(s.current.rows) } }
  const back = () => { if (!gone) return; const g = gone; put(r => r.some(x => x.id === g.id) ? r.map(x => x.id === g.id ? { id: x.id, q: 1 } : x) : [...r.slice(0, g.at), { id: g.id, q: 1 }, ...r.slice(g.at)]); setGone(null); if (mine()) buy.current?.focus({ preventScroll: true }) }
  const land = (id: string) => {
    if (!s.current.alive) return; const item = find(id); if (!item) return
    if (s.current.stage === 1 || s.current.stage === 3) step(0); setGone(null); setBad(false)
    put(r => { const k = r.filter(x => !x.out); return k.some(x => x.id === id) ? k.map(x => x.id === id ? { ...x, q: Math.min(maxQuantity, x.q + 1) } : x) : [{ id, q: 1 }, ...k] })
    setGot(n => n + 1); if (mine()) p.current.onAdd?.(item)
  }
  /* a copy of the box lifts off, turns into its photo and lands on Cart; the count changes as it lands */
  const add = (id: string, from?: Element | null) => {
    const item = find(id), host = air.current; if (!item) return
    if (!from || !host || still()) { land(id); return }
    const R4 = tok(host, "--ql-r-4", 24), R3 = tok(host, "--ql-r-3", 16), base = host.getBoundingClientRect(), a = from.getBoundingClientRect(), z = ct.current!.getBoundingClientRect(), o = document.createElement("div"), d = document.createElement("div"), m = new Image()
    m.src = pic(item.image); m.alt = ""; d.append(m); o.append(d); host.append(o)
    const X = a.left - base.left, Y = a.top - base.top, zx = z.left - base.left, zy = z.top - base.top, h = Math.min(a.height * 0.72, 300), w = h * 0.75, cx = X + a.width / 2, cy = Y + a.height / 2, k = 26 / h, t: KeyframeAnimationOptions = { duration: flightTime, fill: "forwards" }
    o.animate([{ transform: `translateX(${X}px)`, easing: "cubic-bezier(.3,0,.2,1)" }, { offset: 0.36, transform: `translateX(${cx - w / 2}px)`, easing: "cubic-bezier(.45,0,.5,1)" }, { transform: `translateX(${zx + z.width / 2 - (w * k) / 2}px)` }], t)
    d.animate([{ width: a.width + "px", height: a.height + "px", transform: `translateY(${Y}px)`, borderRadius: R4 + "px", easing: "cubic-bezier(.3,0,.2,1)" }, { offset: 0.36, width: w + "px", height: h + "px", transform: `translateY(${cy - h / 2 - 14}px)`, borderRadius: R3 + "px", easing: "cubic-bezier(.5,0,.2,1)" }, { width: w + "px", height: h + "px", transform: `translateY(${zy + z.height / 2 - 13}px) scale(${k})`, borderRadius: "60px" }], t)
    m.animate([{ opacity: 0 }, { offset: 0.3, opacity: 1 }, { opacity: 1 }], t)
    o.animate([{ opacity: 1 }, { offset: 0.9, opacity: 1 }, { opacity: 0 }], t).onfinish = () => { o.remove(); land(id) }
  }
  const press = (id: string) => { setAdded(id); clearTimeout(s.current.addT); s.current.addT = setTimeout(() => s.current.alive && setAdded(""), 1500); add(id, boxes.current[id]) }
  const pay = async () => {
    const x = s.current, own = mine() && p.current.onCheckout, has = x.rows.filter(r => !r.out && find(r.id))
    if (!has.length && x.stage === 0) { if (p.current.onCheckout) show(""); else reset(start()); return }
    if (x.stage === 0) { setBad(false); step(1); return }
    if (x.stage === 3) { show(""); await wait(300); if (x.alive && x.stage === 3) reset(own || p.current.onCheckout ? [] : start()); return }
    if (x.stage !== 1) return
    step(2); const tour = x.touring, items = has.map(r => ({ ...find(r.id)!, quantity: r.q })), sub = items.reduce((a, r) => a + r.price * r.quantity, 0)
    try { if (own) await own({ items, subtotal: sub, delivery, total: sub + delivery, zip: x.good }); else await wait(1300) } catch { if (x.alive) { step(0); setBad(true) } return }
    if (!x.alive || (x.stage as number) !== 2) return
    step(3); setSum(false); setGone(null); const was = x.touring; x.touring = tour; put(r => r.map(i => has.some(h => h.id === i.id) ? { ...i, out: true } : i)); x.touring = was; setTimeout(sweep, 460)
  }
  const typeZip = (v: string) => { v = v.replace(/\D/g, "").slice(0, 5); s.current.zip = v; setZip(v); if (v.length === 5) { s.current.good = v; if (mine()) p.current.onZipChange?.(v) } }

  const fns = { show, choose, press, more, less, back, pay, typeZip, reset, start }, A = useRef(fns); A.current = fns
  useEffect(() => { if (!apiRef) return; apiRef.current = { add: (id, from) => addRef.current(id, from), open: k => A.current.show(k === null ? "" : k === "cart" ? "cart" : "menu", typeof k === "number" ? k : undefined), clear: () => A.current.reset([]) }; return () => { apiRef.current = null } }, [apiRef])
  const addRef = useRef(add); addRef.current = add
  useEffect(() => { const x = s.current; x.alive = true; return () => { x.alive = false; clearTimeout(x.late); clearTimeout(x.note); clearTimeout(x.addT) } }, [])

  /* the grey pill under the open button, and the panel under its button */
  const slide = (bar: HTMLElement | null, b?: HTMLElement | null) => {
    const i = bar?.firstElementChild as HTMLElement | null; if (!i) return
    if (!b) { i.style.opacity = "0"; return }
    const first = i.style.opacity !== "1"; if (first) i.style.transition = "opacity .25s"
    i.style.width = b.offsetWidth + "px"; i.style.transform = `translateX(${b.offsetLeft}px)`; i.style.opacity = "1"; if (first) { void i.offsetWidth; i.style.transition = "" }
  }
  const fade = useCallback(() => { const l = list.current; l?.classList.toggle("more", l.scrollHeight - l.scrollTop - l.clientHeight > 6) }, [])
  const fit = () => { slide(nav.current, panel === "menu" ? tabs.current[cur] : null); slide(cb.current, panel === "cart" ? ct.current : null); const b = tabs.current[cur]; if (drop.current && b && panel === "menu") drop.current.style.transform = `translateX(${b.offsetLeft}px)`; fade() }
  const fitRef = useRef(fit); fitRef.current = fit
  useIso(() => { fitRef.current() }, [panel, cur, count, zip, opens])
  useEffect(() => { const t = setTimeout(fade, 480); fade(); return () => clearTimeout(t) }, [rows, sum, gone, stage, panel, fade])
  useEffect(() => { const ro = new ResizeObserver(() => fitRef.current()); root.current && ro.observe(root.current); nav.current && ro.observe(nav.current); return () => ro.disconnect() }, [])
  useEffect(() => {
    if (!panel) return
    const key = (e: KeyboardEvent) => { if (e.key !== "Escape" || e.defaultPrevented) return; const f = document.activeElement; if (f && f !== document.body && !root.current?.contains(f)) return; const b = s.current.panel === "menu" ? tabs.current[s.current.cur] : ct.current; A.current.show(""); b?.focus() }
    const out = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) A.current.show("") }
    document.addEventListener("keydown", key); document.addEventListener("pointerdown", out); return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", out) }
  }, [panel])

  /* the demo tour */
  const touch = (e: React.SyntheticEvent) => { if (e.nativeEvent.isTrusted) { s.current.touched = Date.now(); s.current.touring = false; setHot("") } }
  const tour = autoplay
  useEffect(() => {
    if (!tour || still()) return
    let on = true; const x = s.current, idle = () => on && Date.now() - x.touched > autoplayIdle
    const F = () => A.current
    // runs one step, then waits; false as soon as someone takes over
    const run = async (f: () => void, ms: number) => { if (!idle() || !x.touring) return false; f(); for (let t = 0; t < ms; t += 80) { await wait(80); if (!idle()) return false } return true }
    const one = async () => {
      const m = menus.slice(0), f = featured.filter(id => products.some(q => q.id === id)).slice(0, 3)
      if (!(await run(() => { F().show(""); F().reset(F().start()); setSay(null); setHot(""); F().typeZip(zip0) }, 1200))) return
      for (let k = 0; k < m.length; k++) {
        const e = m[k]; if (!(await run(() => F().show("menu", k), 1100))) return
        if (e.kind === "groups") {
          for (let g = 0; g < e.groups.length; g++) for (let l = g ? 0 : 1; l < e.groups[g].links.length; l++) if (!(await run(() => { setGrp(g); setHov(g + "." + l); setPics(q => ({ ...q, [g]: l })) }, 620))) return
        } else for (let i = 1; i < (e.kind === "places" ? e.links : e.notes).length; i++) if (!(await run(() => setAt(i), e.kind === "places" ? 850 : 1450))) return
      }
      const pl = m.find(e => e.kind === "places")
      if (!(await run(() => { if (pl && pl.kind === "places") { F().show(""); setSay(pl.links[pl.links.length - 1].note || pl.links[pl.links.length - 1].label + ".") } else F().show("") }, 1300))) return
      if (demoPage) for (const id of f.slice(0, 2)) { if (!(await run(() => setHot("b" + id), 700))) return; if (!(await run(() => F().press(id), flightTime + 650))) return }
      if (!(await run(() => { setHot(""); setSay(null); F().show("cart") }, 1300))) return
      const id = x.rows[0]?.id; if (!id) return
      if (!(await run(() => setHot("i" + id), 600)) || !(await run(() => F().more(id), 800)) || !(await run(() => F().less(id), 650)) || !(await run(() => F().less(id), 1300)) || !(await run(() => { setHot(""); F().back() }, 1000))) return
      if (!(await run(() => setSum(true), 1200))) return
      if (showZip) for (let i = 1; i <= 5; i++) if (!(await run(() => F().typeZip("54321".slice(0, i)), i === 5 ? 1000 : 110))) return
      if (!(await run(() => { setSum(false); F().pay() }, 1300)) || !(await run(() => { F().pay() }, 3600)) || !(await run(() => { F().pay() }, 1200))) return
    }
    ;(async () => {
      await wait(900)
      while (on) { if (!idle() || document.hidden) { await wait(300); continue } x.touring = true; await one(); x.touring = false; if (on) await wait(200) }
    })()
    return () => { on = false; x.touring = false }
  }, [tour, autoplayIdle, demoPage])

  const m = menus[cur], hover = (e: React.PointerEvent) => e.pointerType === "mouse"
  const note = stage === 3 ? T.placed(zip) : bad ? T.error : gone ? T.removed(find(gone.id)?.name ?? "") : !live.length ? T.empty : ""
  const short = (n: number) => formatPrice(n).replace(/\.00$/, "")
  return (
    <div ref={root} className={"spm" + (demoPage ? " bd" : "") + (className ? " " + className : "")} style={style} onPointerDownCapture={touch} onKeyDownCapture={touch}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className={"sp-w" + (panel ? " dim" : "") + (panel === "cart" ? " incart" : "")}>
        <header className="sp-top" onPointerMove={touch}>
          <nav className="sp-side l" aria-label={brand} onPointerEnter={() => { if (s.current.panel === "menu") clearTimeout(s.current.late) }}
            onPointerLeave={e => { if (!hover(e)) return; clearTimeout(s.current.late); if (s.current.panel === "menu" && !s.current.touring) s.current.late = setTimeout(() => A.current.show(""), closeDelay) }}>
            <div className="sp-bar" ref={nav}><i />
              <button type="button" onClick={() => { show(""); setSay(null); p.current.onBrand?.() }}>{brand}</button>
              {menus.map((e, k) => <button key={e.label} type="button" ref={el => { tabs.current[k] = el }} aria-expanded={panel === "menu" && cur === k}
                onClick={() => { if (panel === "menu" && cur === k) { if (performance.now() - s.current.opened > 450) show("") } else show("menu", k) }}
                onKeyDown={ev => { if (ev.key === "ArrowDown") { ev.preventDefault(); show("menu", k); setTimeout(() => (drop.current?.querySelector("button,a") as HTMLElement | null)?.focus(), 60) } }}
                onPointerEnter={ev => { const x = s.current; if (!hover(ev) || x.touring || x.panel === "cart") return; clearTimeout(x.late); if (x.panel === "menu") { if (x.cur !== k) show("menu", k) } else x.late = setTimeout(() => A.current.show("menu", k), openDelay) }}>{e.label}</button>)}
            </div>
            <div ref={drop} className={"sp-drop go " + (m?.kind ?? "") + (panel === "menu" ? "" : " shut")}>
              {opens > 0 && m?.kind === "groups" && m.groups.map((g, gi) => <div key={opens + g.title} className={"sp-card sp-grp" + (grp === gi ? " on" : "") + (hov.startsWith(gi + ".") ? " any" : "")} style={{ "--i": gi } as any} onPointerEnter={() => setGrp(gi)} onPointerLeave={() => setHov("")} onFocus={() => setGrp(gi)}>
                <small>{g.title}</small>
                <ul>{g.links.map((l, li) => { const see = () => { setHov(gi + "." + li); setPics(q => ({ ...q, [gi]: li })) }; return <li key={l.label}><Go link={l} className={"lk" + (hov === gi + "." + li ? " h" : "")} onPointerEnter={see} onFocus={see} onClick={() => choose(l)} /></li> })}</ul>
                <div className="sp-pic">{g.links.map((l, li) => <img key={l.label} src={pic(l.image)} alt="" className={(pics[gi] ?? 0) === li ? "on" : ""} />)}</div>
              </div>)}
              {opens > 0 && m?.kind === "places" && <div key={opens} className="sp-card sp-places">
                <ul>{m.links.map((l, i) => <li key={l.label}><Go link={l} className={"lk" + (at === i ? " on" : "")} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => choose(l)} /></li>)}</ul>
                <div className="sp-one">{m.links.map((l, i) => <img key={l.label} src={pic(l.image)} alt="" className={at === i ? "on" : ""} />)}</div>
              </div>}
              {opens > 0 && m?.kind === "notes" && <div key={opens} className="sp-card sp-tell">
                <ul>{m.notes.map((n, i) => <li key={n.label}><button type="button" className={at === i ? "on" : ""} aria-pressed={at === i} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => setAt(i)}>{n.label}</button></li>)}</ul>
                <div className="sp-out"><Figure name={m.notes[at]?.figure ?? ORDER[at % 4]} /><div aria-live="polite"><p key={at}>{m.notes[at]?.text}</p></div></div>
              </div>}
            </div>
          </nav>
          <section className="sp-side r" aria-label={T.cart}>
            <div className="sp-bar" ref={cb}><i />
              {showZip && <label className="sp-zip"><input inputMode="numeric" maxLength={5} value={zip} aria-label={T.zip} onChange={e => typeZip(e.target.value)} onBlur={() => { if (s.current.zip.length < 5) { s.current.zip = s.current.good; setZip(s.current.good) } }} /></label>}
              <button ref={ct} type="button" aria-expanded={panel === "cart"} onClick={() => show(panel === "cart" ? "" : "cart")}><span key={got} className={got ? "sp-got" : ""}>{T.cart} ({count})</span></button>
            </div>
            <div className={"sp-cart" + (panel === "cart" ? "" : " shut")}>
              <div key={"l" + (panel === "cart" ? opens : 0)} ref={list} className={"sp-list" + (panel === "cart" ? " go" : "")} onScroll={fade}>{rows.map((r, i) => { const it = find(r.id); return it && <div key={r.id} className={"sp-fold" + (r.out ? " out" : "")} style={{ "--i": i } as any}><div><article className={"sp-card sp-item" + (hot === "i" + r.id ? " h" : "")}>
                <small>{it.kind}</small><b>{it.name}</b>
                <div className="sp-pr"><span>{formatPrice(it.price * r.q)}</span><div className="sp-qty"><button type="button" aria-label={"One less " + it.name} onClick={() => less(r.id)}>−</button><span aria-live="polite">{r.q}</span><button type="button" aria-label={"One more " + it.name} aria-disabled={r.q >= maxQuantity} onClick={() => more(r.id)}>+</button></div></div>
                <div className="sp-pic"><img className="on" src={pic(it.image)} alt="" /></div>
              </article></div></div> })}</div>
              <div role="status">{note && <p className="sp-note">{note}{gone && stage !== 3 && !bad && <> <button type="button" onClick={back}>{T.putBack}</button></>}</p>}</div>
              <div className={"sp-sum" + (sum && live.length ? " on" : "")}><div aria-hidden={!sum}><dl><dt>{T.items}</dt><dd>{formatPrice(subtotal)}</dd><dt>{T.deliveryTo} {zip || "…"}</dt><dd>{delivery ? formatPrice(delivery) : T.free}</dd><dt>{T.total}</dt><dd>{formatPrice(subtotal + delivery)}</dd></dl></div></div>
              <div className="sp-acts">
                <button ref={buy} type="button" className="sp-pill ink" disabled={stage === 2} onClick={pay}>{!live.length && stage === 0 ? (props.onCheckout ? T.keep : T.startAgain) : [T.checkout, `${T.pay} ${formatPrice(subtotal + delivery)}`, T.placing, T.keep][stage]}</button>
                {live.length > 0 && stage < 2 && <button type="button" className="sp-pill" onClick={() => { if (stage === 1) step(0); else setSum(!sum) }}>{stage === 1 ? T.notYet : sum ? T.hideTotal : T.viewTotal}</button>}
              </div>
            </div>
          </section>
        </header>
        {demoPage && <>
          <div className="sp-veil" onClick={() => show("")} />
          <div className="sp-say" aria-live="polite"><p key={say ?? ""}>{say ?? tagline} {say !== null && <button type="button" onClick={() => setSay(null)}>{T.clear}</button>}</p></div>
          <main className="sp-shop">{featured.slice(0, 3).map(id => { const it = find(id); return it && <article key={id} ref={el => { boxes.current[id] = el }} className={"sp-box" + (hot === "b" + id ? " h" : "")}>{pal && <img className="sp-boxart" src={pic(it.image)} alt="" />}<div className="sp-m"><p>{it.name}<span>{short(it.price)}</span></p><button type="button" className="sp-pill" aria-label={`${T.add}: ${it.name}`} onClick={() => press(id)}>{added === id ? T.added : T.add}</button></div></article> })}</main>
        </>}
      </div>
      <div ref={air} className="sp-fly" aria-hidden="true" />
    </div>
  )
}

export function Demo() {
  return (
    <div style={{ height: 800 }}>
      <ShopMenu demoPage initialPanel={0} />
    </div>
  )
}
