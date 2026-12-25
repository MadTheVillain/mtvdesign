"use client"
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * MailEmptyScreen: a mail app whose empty folders have something to say (React 18/19 + TypeScript, no dependencies).
 *
 * One envelope tells every story: letters stick out when the inbox is full, it shuts when there is room, it stands open and
 * empty in Sent and Trash. Clear Space really clears: the letters fly out one by one and the storage ring empties. New
 * Message works: write, send, and the letter leaves the envelope and lands in the Sent list.
 *
 * The storage numbers and the texts are DEMO CONTENT, and nothing is really sent or deleted until you connect it:
 *   1. Pass real numbers: `storage={{ used, total }}`, and `inbox="clear"` when there is room.
 *   2. Connect `onClearSpace`, `onUpgrade`, `onUndo`, `onSend`, `onDeleteSent`. They may be async; throw to fail.
 *   3. A folder that has mail shows YOUR list: `content={{ inbox: <MyMailList /> }}`. Leave a folder out of
 *      `content` and its empty screen is shown.
 * Clear Space deletes mail in a real app: only offer Undo if you can really undo it.
 *
 * It is as wide as its parent and `height` tall. Under 760px of its own width it becomes a phone screen: folder bar and
 * New Message at the bottom. Colors come from the --ql-* tokens, so it follows light and dark by itself.
 *
 * Demo tour (`autoplay`): shows every folder, clears, upgrades and sends a message. It stops when someone touches it,
 * starts again after `autoplayIdle` ms, and never calls your callbacks. Reduced motion: no tour.
 */
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"

export type Folder = "inbox" | "starred" | "sent" | "archive" | "trash"
/** full: no room. clear: space was freed, or there simply is room. upgraded: a bigger plan. */
export type InboxState = "full" | "clear" | "upgraded"
type Scene = InboxState | Exclude<Folder, "inbox">
export type SentMessage = { id: string; to: string; text: string; time: string }
export type Storage = { used: number; total: number }
export type Words = { title: string; text: string }

export type MailEmptyScreenProps = {
  /** Before anything is cleared. The ring turns soft red from `warnAt` (0 to 1, default 0.9). */
  storage?: Storage
  /** After Clear Space. */
  clearedStorage?: Storage
  /** After the upgrade. */
  upgradedStorage?: Storage
  warnAt?: number
  /** "GB", "MB"… */
  unit?: string
  /** Which folders, in which order. */
  folders?: Folder[]
  /** Controlled folder. Leave out to let the component handle it. */
  folder?: Folder
  defaultFolder?: Folder
  /** Controlled inbox state. */
  inbox?: InboxState
  defaultInbox?: InboxState
  /** Your own content for folders that have mail. It replaces the empty screen. */
  content?: Partial<Record<Folder, React.ReactNode>>
  /** Messages already in Sent. */
  defaultSent?: SentMessage[]
  /** Title and line of each screen. */
  screens?: Partial<Record<Scene, Partial<Words>>>
  /** Every other word. */
  text?: Partial<typeof TEXT>
  /** May be async; throw to show an error. */
  onClearSpace?: () => void | Promise<void>
  onUpgrade?: () => void | Promise<void>
  /** Undo after clearing or upgrading. */
  onUndo?: (what: "clear" | "upgraded") => void
  onSend?: (message: { to: string; text: string }) => void | Promise<void>
  onDeleteSent?: (message: SentMessage) => void
  onFolderChange?: (folder: Folder) => void
  onCompose?: (open: boolean) => void
  /** Spinners are shown at least this long, in ms, so a fast answer does not flicker. */
  loadTime?: number
  /** The envelope leans a little towards the mouse. */
  followPointer?: boolean
  /** Any CSS height of the card. */
  height?: string | number
  /** Demo tour while nobody touches it. */
  autoplay?: boolean
  /** ms before the tour makes its first move. */
  autoplayDelay?: number
  autoplayIdle?: number
  className?: string
  style?: React.CSSProperties
}

/* ---- DEMO CONTENT: numbers and words, replace them with your own ---- */
const FULL: Storage = { used: 14.7, total: 15 }, CLEARED: Storage = { used: 4.3, total: 15 }, UPGRADED: Storage = { used: 14.7, total: 50 }
const DEMO_MESSAGE = { to: "hello@example.com", text: "The files are ready." }
const TEXT = {
  inbox: "Inbox", starred: "Starred", sent: "Sent", archive: "Archive", trash: "Trash", newMessage: "New Message", upgrade: "Get 50 GB", clear: "Clear Space",
  undo: "Undo", goToInbox: "Go to Inbox", write: "Write a Message", to: "To", placeholder: "Write something", message: "Message", send: "Send", close: "Close",
  failed: "That did not work. Please try again.", notSent: "Not sent. Try again.", folders: "Folders",
  storage: (used: string, total: number, unit: string) => `${used} of ${total} ${unit}`, remove: (to: string) => `Delete message to ${to}`,
}
const ALL: Folder[] = ["inbox", "starred", "sent", "archive", "trash"]
const num = (n: number) => String(Math.round(n * 10) / 10)

const ICON: Record<Folder | "new" | "x", string> = {
  inbox: "M2 9.5V12A1.5 1.5 0 0 0 3.5 13.5h9A1.5 1.5 0 0 0 14 12V9.5M2 9.5l2-6.5h8l2 6.5M2 9.5h3.5l1 2h3l1-2H14",
  starred: "M8 2l1.800 3.800 4.200.6-3 2.900.7 4.200L8 11.500l-3.700 2 .7-4.200-3-2.900 4.200-.6z",
  sent: "M14 2L7 9M14 2L9.5 14 7 9 2 6.5z", archive: "M2 3h12v3.500H2zM3 6.500V13h10V6.500M6.500 9.500h3",
  trash: "M2.5 4.5h11M6 4.5V2.5h4v2M4 4.5l.7 9h6.600l.7-9",
  new: "M7.5 2.5H4A1.5 1.5 0 0 0 2.5 4v8A1.5 1.5 0 0 0 4 13.5h8a1.5 1.5 0 0 0 1.5-1.5V8.5M12 2l2 2-6 6-2.500.5L6 8z", x: "M4 4l8 8M12 4l-8 8",
}
/** How the envelope looks in each screen, and what its bubble says. */
const POSE: Record<Scene, ["in" | "open" | "shut", "alert" | "tick" | "star" | "up" | "box" | "bin"]> = {
  full: ["in", "alert"], clear: ["shut", "tick"], upgraded: ["in", "tick"], starred: ["shut", "star"], sent: ["open", "up"], archive: ["shut", "box"], trash: ["open", "bin"],
}
/** Where each letter drifts and how it turns when it flies out. */
const LETTERS = [[-7, -6], [9, 7], [-10, -8], [7, 5], [-5, -7]]

const CSS = `:where(.mlempty) *,:where(.mlempty) *::before,:where(.mlempty) *::after{box-sizing:border-box;border:0 solid;margin:0;padding:0}
:where(.mlempty) :is(button,input,textarea){font:inherit;letter-spacing:inherit;color:inherit;background:none;border-radius:0;text-align:inherit;appearance:none}
:where(.mlempty) svg{display:block;max-width:none;height:auto}:where(.mlempty) :is(h1,h2){font:inherit}
.mlempty{--red:var(--ql-down,#b3261e);--redt:var(--ql-down-wash,rgba(179,38,30,.08));--card:var(--ql-surface-1,#faf9f6);--ink:var(--ql-text,#111110);--mute:var(--ql-text-3,#6d6b64);--blue:var(--ql-accent,#111110);--bluet:var(--ql-on-accent,#faf9f6);--ok:var(--ql-up,#0b6e4d);--soft:var(--ql-surface-2,#eeede8);--soft2:var(--ql-surface-3,#e5e3dc);--line:var(--ql-hairline,rgba(17,17,16,.1));--q:cubic-bezier(.2,.9,.25,1);--s:cubic-bezier(.3,1.32,.45,1)}
.mlempty .mlempty-app{--ed:color-mix(in srgb,var(--ql-text,#111110) 9%,var(--ql-surface-1,#faf9f6));--in:color-mix(in srgb,var(--ql-text,#111110) 17%,var(--ql-surface-1,#faf9f6));--fa:color-mix(in srgb,var(--ql-text,#111110) 3%,var(--ql-surface-1,#faf9f6));--pa:var(--ql-surface-1,#faf9f6);--ba:color-mix(in srgb,var(--ql-text,#111110) 4%,var(--ql-surface-1,#faf9f6));--ln:color-mix(in srgb,var(--ql-text,#111110) 20%,var(--ql-surface-1,#faf9f6));--fl:var(--ql-surface-1,#faf9f6);--bu:var(--ql-text-2,#4a4944);--bt:var(--ql-on-accent,#faf9f6)}
:where([data-theme="dark"]) .mlempty .mlempty-app{--ed:color-mix(in srgb,var(--ql-text,#111110) 22%,var(--ql-surface-1,#faf9f6));--in:color-mix(in srgb,var(--ql-text,#111110) 6%,var(--ql-surface-1,#faf9f6));--fa:color-mix(in srgb,var(--ql-text,#111110) 14%,var(--ql-surface-1,#faf9f6));--pa:color-mix(in srgb,var(--ql-text,#111110) 88%,var(--ql-surface-1,#faf9f6));--ba:color-mix(in srgb,var(--ql-text,#111110) 78%,var(--ql-surface-1,#faf9f6));--ln:color-mix(in srgb,var(--ql-text,#111110) 60%,var(--ql-surface-1,#faf9f6));--fl:color-mix(in srgb,var(--ql-text,#111110) 17%,var(--ql-surface-1,#faf9f6))}
.mlempty .mlempty-app{position:relative;width:100%;height:100%;background:var(--card);border-radius:var(--ql-r-4,24px);overflow:hidden;display:grid;grid-template-columns:224px 1fr}
.mlempty .mlempty-i{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.500;stroke-linecap:round;stroke-linejoin:round;flex:none}
.mlempty nav{border-right:1px solid var(--line);padding:16px 12px 12px;display:flex;flex-direction:column;min-width:0}
.mlempty .mlempty-new{min-height:44px;border-radius:var(--ql-r-pill,999px);background:var(--soft);display:flex;align-items:center;justify-content:center;gap:8px;transition:background-color calc(var(--ql-m-move,400ms)*0.375),transform calc(var(--ql-m-move,400ms)*0.375);flex:none}
.mlempty .mlempty-new:active{transform:scale(.97)}
.mlempty .mlempty-fs{position:relative;margin-top:14px;display:grid;gap:2px}
.mlempty .mlempty-fs button{position:relative;height:44px;padding:0 11px;display:flex;align-items:center;gap:10px;color:var(--mute);border-radius:var(--ql-r-2,12px);transition:color calc(var(--ql-m-move,400ms)*0.625)}
.mlempty .mlempty-fs button[aria-current]{color:var(--ink)}
.mlempty .mlempty-fs em{margin-left:auto;font-style:normal;font-size:var(--ql-t-12,.75rem);color:var(--mute);font-variant-numeric:tabular-nums}
.mlempty .mlempty-pl{transform:translateY(calc(var(--i)*46px));position:absolute;left:0;top:0;width:100%;height:44px;border-radius:var(--ql-r-2,12px);background:var(--soft);transition:transform calc(var(--ql-m-move,400ms)*1.25) var(--s)}
.mlempty .mlempty-st{margin-top:auto;height:36px;padding:0 11px;display:flex;align-items:center;gap:10px;color:var(--mute);font-variant-numeric:tabular-nums}
.mlempty .mlempty-st svg{width:16px;height:16px;transform:rotate(-90deg);fill:none;stroke-width:2;flex:none}
.mlempty .mlempty-st{transition:color calc(var(--ql-m-move,400ms)*1.25)}
.mlempty .mlempty-st:not(.mlempty-ok){color:var(--red)}
.mlempty .mlempty-st circle{stroke:var(--redt);transition:stroke calc(var(--ql-m-move,400ms)*1.25)}
.mlempty .mlempty-st.mlempty-ok circle{stroke:var(--soft2)}
.mlempty .mlempty-st circle+circle{stroke:var(--red);stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:calc(100 - 100*var(--u));transition:stroke-dashoffset calc(var(--ql-m-move,400ms)*2.75) var(--q),stroke calc(var(--ql-m-move,400ms)*1.25)}
.mlempty .mlempty-st.mlempty-ok circle+circle{stroke:var(--ok)}
.mlempty .mlempty-main{overflow:hidden;position:relative;display:flex;flex-direction:column;min-width:0;min-height:0}
.mlempty .mlempty-hd{position:absolute;inset:0 0 auto;height:56px;padding:0 22px;display:flex;align-items:center;z-index:1;pointer-events:none}
.mlempty .mlempty-hd>*{pointer-events:auto}
.mlempty .mlempty-hd h1{font-size:var(--ql-t-14,.875rem);font-weight:600;opacity:0;transition:opacity calc(var(--ql-m-move,400ms)*0.625)}
.mlempty .mlempty-rows .mlempty-hd h1{opacity:1}
.mlempty .mlempty-dk{margin-left:auto;font-size:var(--ql-t-13,.8125rem);color:var(--mute);min-height:44px;padding:0 8px}
.mlempty .mlempty-bd{flex:1;display:grid;place-items:center;min-height:0;padding:16px 20px 12px}
.mlempty .mlempty-em{text-align:center;width:100%}
.mlempty .mlempty-app.mlempty-rows .mlempty-em,.mlempty .mlempty-app:not(.mlempty-rows) :is(.mlempty-ro,.mlempty-own){display:none}
.mlempty .mlempty-art{width:248px;height:258px;margin:0 auto 22px;transition:transform calc(var(--ql-m-move,400ms)*2) var(--s)}
.mlempty .mlempty-up .mlempty-art{transform:scale(1.06)}
.mlempty .mlempty-shut .mlempty-art{transform:translateY(-16px)}
.mlempty .mlempty-box{translate:calc(var(--mx,0)*3px) calc(var(--my,0)*3px)}
.mlempty .mlempty-ls{translate:calc(var(--mx,0)*3px) calc(var(--my,0)*2px)}
.mlempty .mlempty-bub{translate:calc(var(--mx,0)*9px) calc(var(--my,0)*8px)}
.mlempty .mlempty-art svg{overflow:visible;width:100%;height:100%;display:block}
.mlempty .mlempty-box{animation:mlempty-br calc(var(--ql-m-move,400ms)*11.25) ease-in-out infinite;transform-origin:120px 235px}
@keyframes mlempty-br{50%{transform:scale(1.012,.99)}}
.mlempty .mlempty-let{transition:transform calc(var(--ql-m-move,400ms)*1.75) var(--s) calc(var(--n)*var(--ql-m-fast,160ms)*.34),opacity calc(var(--ql-m-move,400ms)*0.625) calc(var(--n)*var(--ql-m-fast,160ms)*.34);transform:translateY(var(--y,0px));transform-origin:120px 116px}
.mlempty .mlempty-let.mlempty-gone{transform:translate(calc(var(--x)*5),-190px) rotate(calc(var(--r)*3)) scale(.72);opacity:0;transition:transform calc(var(--ql-m-move,400ms)*2) cubic-bezier(.4,0,.2,1),opacity calc(var(--ql-m-move,400ms)*0.75) calc(var(--ql-m-move,400ms)*1.05)}
.mlempty .mlempty-let.mlempty-low{transform:translateY(52px);opacity:0;transition:transform calc(var(--ql-m-move,400ms)*1.05) cubic-bezier(.5,0,.2,1),opacity calc(var(--ql-m-move,400ms)*0.5) calc(var(--ql-m-move,400ms)*0.4)}
.mlempty .mlempty-fo{transform-origin:120px 96px;transition:transform calc(var(--ql-m-move,400ms)*0.5) ease-out calc(var(--ql-m-move,400ms)*0.4)}
.mlempty .mlempty-fc{transform-origin:120px 82px;transform:scaleY(0);transition:transform calc(var(--ql-m-move,400ms)*0.4) ease-in}
.mlempty .mlempty-shut .mlempty-fo{transform:scaleY(0);transition:transform calc(var(--ql-m-move,400ms)*0.4) ease-in}
.mlempty .mlempty-shut .mlempty-fc{transform:none;transition:transform calc(var(--ql-m-move,400ms)*0.85) var(--s) calc(var(--ql-m-move,400ms)*0.4)}
.mlempty .mlempty-in{fill:var(--in);transition:fill calc(var(--ql-m-move,400ms)*0.375)}
.mlempty .mlempty-shut .mlempty-in{fill:var(--ed)}
.mlempty .mlempty-ol{stroke:var(--ln);stroke-width:0}
.mlempty .mlempty-gone .mlempty-ol{stroke-width:1.500}
.mlempty .mlempty-bub{fill:var(--bu);transform-origin:228px 38px;transition:fill calc(var(--ql-m-move,400ms)*0.75),transform calc(var(--ql-m-move,400ms)*1.5) var(--s)}
.mlempty .mlempty-ex{fill:var(--bt);transition:opacity calc(var(--ql-m-move,400ms)*0.5)}
.mlempty .mlempty-gl path{fill:none;stroke:var(--bt);stroke-width:4.500;stroke-linecap:round;stroke-linejoin:round;opacity:0;transform:scale(.5);transform-origin:228px 38px;transition:transform calc(var(--ql-m-move,400ms)*1.125) var(--s),opacity calc(var(--ql-m-move,400ms)*0.375)}
.mlempty .mlempty-app:not([data-g=alert]) .mlempty-ex{opacity:0}
.mlempty [data-g=tick] .mlempty-bub{fill:var(--ok)}
.mlempty [data-g=tick] .mlempty-gl path{stroke:var(--bluet)}
.mlempty .mlempty-shut .mlempty-bub{transform:translate(-4px,44px)}
.mlempty [data-g=tick] .mlempty-g-tick,.mlempty [data-g=star] .mlempty-g-star,.mlempty [data-g=up] .mlempty-g-up,.mlempty [data-g=box] .mlempty-g-box,.mlempty [data-g=bin] .mlempty-g-bin{opacity:1!important;transform:none!important}
.mlempty .mlempty-gl .mlempty-g-star{fill:var(--bt);stroke-width:2}
.mlempty .mlempty-gl .mlempty-g-box,.mlempty .mlempty-gl .mlempty-g-bin{stroke-width:3.500}
.mlempty .mlempty-full .mlempty-bub{animation:mlempty-nd calc(var(--ql-m-move,400ms)*8.5) calc(var(--ql-m-move,400ms)*2.5) infinite}
@keyframes mlempty-nd{0%,86%,100%{rotate:0deg}89%{rotate:-7deg}92%{rotate:6deg}95%{rotate:-3deg}}
.mlempty h2{font-family:var(--ql-font-display,Inter,-apple-system,"Segoe UI",sans-serif);font-weight:600;font-size:calc(var(--ql-t-28,1.75rem)*1.15);line-height:1.1;letter-spacing:-.035em}
.mlempty .mlempty-em p{color:var(--mute);font-size:var(--ql-t-16,1rem);letter-spacing:-.014em;margin:11px auto 0;max-width:330px;text-wrap:balance}
.mlempty .mlempty-em{min-height:437px}
.mlempty .mlempty-tx>*,.mlempty .mlempty-bt{transition:opacity calc(var(--ql-m-move,400ms)*1.125),transform calc(var(--ql-m-move,400ms)*1.5) var(--q),filter calc(var(--ql-m-move,400ms)*1.125)}
.mlempty .mlempty-tx p{transition-delay:calc(var(--ql-m-move,400ms)*0.125)}
.mlempty .mlempty-bt{display:flex;justify-content:center;gap:8px;margin-top:20px;height:44px;font-size:var(--ql-t-14,.875rem);transition-delay:calc(var(--ql-m-move,400ms)*0.25)}
.mlempty .mlempty-sw .mlempty-tx>*,.mlempty .mlempty-sw .mlempty-bt{opacity:0;transform:translateY(8px);filter:blur(6px);transition:opacity calc(var(--ql-m-move,400ms)*0.35),filter calc(var(--ql-m-move,400ms)*0.35),transform 0s calc(var(--ql-m-move,400ms)*0.35)}
.mlempty .mlempty-bt button{height:44px;padding:0 19px;border-radius:var(--ql-r-pill,999px);background:var(--soft);transition:background-color calc(var(--ql-m-move,400ms)*0.375),transform calc(var(--ql-m-move,400ms)*0.375)}
.mlempty .mlempty-bt button:active{transform:scale(.97)}
.mlempty .mlempty-bt .mlempty-p{background:var(--blue);color:var(--bluet)}
.mlempty .mlempty-lb{display:grid;place-items:center}
.mlempty .mlempty-lb>*{grid-area:1/1;transition:opacity calc(var(--ql-m-move,400ms)*0.5),transform calc(var(--ql-m-move,400ms)*0.875) var(--q)}
.mlempty .mlempty-lb svg{width:18px;opacity:0;transform:scale(.7);stroke:currentColor;stroke-width:1.7;stroke-linecap:round;fill:none}
.mlempty .mlempty-busy .mlempty-lb span{opacity:0;transform:scale(.8)}
.mlempty .mlempty-busy .mlempty-lb svg{opacity:1;transform:none}
.mlempty .mlempty-busy .mlempty-lb g{animation:mlempty-sp calc(var(--ql-m-move,400ms)*2) steps(8) infinite;transform-origin:8px 8px}
@keyframes mlempty-sp{to{transform:rotate(360deg)}}
.mlempty .mlempty-sd{position:relative;display:inline-grid;place-items:center;min-height:44px;padding:0 20px;border-radius:var(--ql-r-pill,999px);background:var(--blue);color:var(--bluet);transition:opacity calc(var(--ql-m-move,400ms)*0.5),transform calc(var(--ql-m-move,400ms)*0.375)}
.mlempty .mlempty-sd:disabled{opacity:.35;cursor:default}
.mlempty .mlempty-sd:active:not(:disabled){transform:scale(.97)}
.mlempty .mlempty-done .mlempty-lb span{opacity:0}
.mlempty .mlempty-lb .mlempty-tk{opacity:0;transform:scale(.6);stroke-width:2}
.mlempty .mlempty-done .mlempty-lb .mlempty-tk{opacity:1;transform:none}
.mlempty .mlempty-done .mlempty-lb svg:not(.mlempty-tk){opacity:0}
.mlempty .mlempty-busy .mlempty-lb .mlempty-tk{opacity:0;transform:scale(.6)}
.mlempty .mlempty-co{position:absolute;right:16px;bottom:16px;width:min(360px,calc(100% - 32px));background:var(--card);border:1px solid var(--soft2);box-shadow:var(--ql-lift,0 24px 50px -16px rgba(17,17,16,.28));border-radius:var(--ql-r-3,16px);padding:14px 16px;transition:transform calc(var(--ql-m-move,400ms)*1.125) var(--q),opacity calc(var(--ql-m-move,400ms)*0.5),visibility 0s}
.mlempty .mlempty-co:not(.mlempty-on){transition:transform calc(var(--ql-m-move,400ms)*1.125) var(--q),opacity calc(var(--ql-m-move,400ms)*0.5),visibility calc(var(--ql-m-move,400ms)*0.75);transform:translateY(24px) scale(.98);opacity:0;visibility:hidden}
.mlempty .mlempty-co header{display:flex;align-items:center;font-weight:600;height:36px}
.mlempty .mlempty-co header button{margin-left:auto;width:44px;height:44px;margin-right:-10px;display:grid;place-items:center;border-radius:50%;color:var(--mute)}
.mlempty .mlempty-co label{display:flex;gap:10px;align-items:baseline;border-bottom:1px solid var(--line);padding:9px 0;color:var(--mute)}
.mlempty .mlempty-co input,.mlempty .mlempty-co textarea{flex:1;min-width:0;width:100%;outline:none;color:var(--ink);font-size:var(--ql-t-16,1rem);resize:none;padding:0}
.mlempty .mlempty-co textarea{display:block;height:96px;margin:12px 0 10px;scrollbar-width:none}
.mlempty .mlempty-co ::placeholder{color:var(--mute);opacity:1}
.mlempty .mlempty-co footer{display:flex;justify-content:flex-end}
.mlempty .mlempty-ro{align-self:start;width:100%;display:block;list-style:none;padding:0}
.mlempty .mlempty-rows .mlempty-bd{padding:56px 0 0;place-items:start stretch}
.mlempty .mlempty-ro li{display:grid;grid-template-columns:minmax(80px,160px) 1fr auto 44px;gap:14px;align-items:center;padding:9px 8px 9px 12px;margin:0 10px;border-radius:var(--ql-r-2,12px);animation:mlempty-ri calc(var(--ql-m-move,400ms)*1.25) var(--q)}
@keyframes mlempty-ri{from{opacity:0;transform:translateY(-8px)}}
.mlempty .mlempty-ro li>*{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.mlempty .mlempty-ro span,.mlempty .mlempty-ro time{color:var(--mute)}
.mlempty .mlempty-ro button{width:44px;height:44px;display:grid;place-items:center;border-radius:50%;color:var(--mute)}
.mlempty :focus-visible{outline:2px solid var(--ql-focus,#2a4bd7);outline-offset:2px}
@media(hover:hover){.mlempty .mlempty-new:hover{background:var(--soft2)}
.mlempty .mlempty-fs button:hover{color:var(--ink)}
.mlempty .mlempty-dk:hover{color:var(--ink)}
.mlempty .mlempty-ro button:hover,.mlempty .mlempty-co header button:hover{background:var(--soft);color:var(--ink)}
.mlempty .mlempty-bt button:hover{background:var(--soft2)}
.mlempty .mlempty-bt .mlempty-p:hover{opacity:.88}
.mlempty .mlempty-full .mlempty-art:hover .mlempty-let:not(.mlempty-gone,.mlempty-low){transform:translateY(-8px)}
}
@container mlempty (max-width:760px){.mlempty .mlempty-app{display:block;border-radius:var(--ql-r-4,24px)}
.mlempty nav{display:contents}
.mlempty .mlempty-main{position:absolute;inset:0}
.mlempty .mlempty-hd{height:64px;padding:0 20px}
.mlempty .mlempty-hd h1,.mlempty .mlempty-rows .mlempty-hd h1{opacity:1;font-size:var(--ql-t-20,1.25rem);font-weight:600;letter-spacing:-.03em}
.mlempty .mlempty-dk{height:44px}
.mlempty .mlempty-st{position:absolute;top:0;right:66px;height:64px;padding:0;gap:7px;font-size:var(--ql-t-13,.8125rem);z-index:2;margin:0}
.mlempty .mlempty-bd{padding:64px 20px 92px}
.mlempty .mlempty-rows .mlempty-bd{padding:64px 0 92px}
.mlempty .mlempty-art{width:236px;height:246px}
.mlempty .mlempty-em{min-height:0}
.mlempty .mlempty-fs{position:absolute;left:12px;right:76px;bottom:12px;height:56px;padding:5px;margin:0;display:flex;gap:0;border-radius:var(--ql-r-pill,999px);background:var(--soft);z-index:2}
.mlempty .mlempty-fs button{flex:1;height:46px;justify-content:center;padding:0;border-radius:var(--ql-r-pill,999px)}
.mlempty .mlempty-fs button svg{width:20px;height:20px;stroke-width:1.350}
.mlempty .mlempty-fs button span,.mlempty .mlempty-fs em{display:none}
.mlempty .mlempty-pl{left:5px;top:5px;height:46px;transform:translateX(calc(var(--i)*100%));width:calc((100% - 10px)/var(--c));border-radius:var(--ql-r-pill,999px);background:var(--card)}
.mlempty .mlempty-new{position:absolute;right:12px;bottom:12px;width:56px;height:56px;border-radius:var(--ql-r-pill,999px);padding:0;background:var(--ink);color:var(--card);z-index:2}
.mlempty .mlempty-new span{display:none}
.mlempty .mlempty-new svg{width:20px;height:20px;stroke-width:1.350}
.mlempty .mlempty-co{left:8px;right:8px;bottom:8px;width:auto;border-radius:var(--ql-r-3,16px);z-index:5}
.mlempty .mlempty-co textarea{height:132px}
.mlempty .mlempty-ro li{grid-template-columns:1fr auto 44px;row-gap:1px}
.mlempty .mlempty-ro span{grid-column:1;grid-row:2}
.mlempty .mlempty-ro time{grid-column:2;grid-row:1}
.mlempty .mlempty-ro button{grid-column:3;grid-row:1/3;width:44px;height:44px}
}
@media(hover:hover){@container mlempty (max-width:760px){.mlempty .mlempty-new:hover{background:var(--ink);opacity:.88}
}}
@container mlempty (max-height:640px){.mlempty .mlempty-em{min-height:365px}
.mlempty .mlempty-art{width:190px;height:198px;margin-bottom:14px}
.mlempty h2{font-size:var(--ql-t-28,1.75rem)}
}
@media(prefers-reduced-motion:reduce){.mlempty *{animation:none!important;transition-duration:calc(var(--ql-m-move,400ms)*0.025)!important;transition-delay:0s!important}}
.mlempty .mlempty-up .mlempty-let{--y:20px}.mlempty .mlempty-ro b{font-weight:500}.mlempty button{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.mlempty .mlempty-own{width:100%;height:100%;overflow:auto;scrollbar-width:none}.mlempty .mlempty-own::-webkit-scrollbar{display:none}
.mlempty .mlempty-co footer{align-items:center;gap:12px}.mlempty .mlempty-co footer>span{margin-right:auto;font-size:var(--ql-t-13,.8125rem);color:var(--red)}.mlempty :is(.mlempty-busy,.mlempty-done){cursor:progress}
/* the frame, and the demo page around it */
.mlempty{position:relative;width:100%;color:var(--ink);font:400 var(--ql-t-14,.875rem)/1.45 var(--ql-font,Inter,-apple-system,"Segoe UI",sans-serif);letter-spacing:-.01em;text-align:left;-webkit-font-smoothing:antialiased;}
.mlempty .mlempty-frame{container:mlempty/size;width:100%;height:var(--h,700px)}.mlempty :focus:not(:focus-visible){outline:0}
@container mlempty (max-width:760px){.mlempty .mlempty-nosw .mlempty-st{right:20px}}`

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const isCalm = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion:reduce)").matches

function useLatest<T>(value: T) {
  const r = useRef(value)
  useIso(() => { r.current = value })
  return r
}
/** A value the parent may control. */
function useValue<T>(given: T | undefined, first: T): [T, (v: T) => void] {
  const [own, set] = useState(first)
  return [given === undefined ? own : given, set]
}

const Icon = ({ d }: { d: string }) => <svg className="mlempty-i" viewBox="0 0 16 16" aria-hidden="true"><path d={d} /></svg>

/** Words that give way to a spinner, and to a tick when it is done. The button keeps its width. */
function Label({ children, tick }: { children: React.ReactNode; tick?: boolean }) {
  return (
    <span className="mlempty-lb"><span>{children}</span>
      <svg viewBox="0 0 16 16" aria-hidden="true"><g>{[0, 1, 2, 3, 4, 5, 6, 7].map(k => <path key={k} d="M8 1.5v3" transform={`rotate(${k * 45} 8 8)`} opacity={0.25 + (0.75 * k) / 7} />)}</g></svg>
      {tick && <svg className="mlempty-tk" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.500 8.500l3 3 6-7" /></svg>}
    </span>
  )
}

/** The number counts to its new value. */
function Count({ used, format }: { used: number; format: (used: string) => string }) {
  const el = useRef<HTMLSpanElement>(null), now = useRef(used), f = useLatest(format)
  const [first] = useState(used)
  useEffect(() => {
    let raf = 0
    const from = now.current, t0 = performance.now(), ms = isCalm() || from === used ? 0 : 1000
    const step = (t: number) => {
      const k = ms ? Math.min(1, Math.max(0, (t - t0) / ms)) : 1
      now.current = from + (used - from) * (1 - (1 - k) ** 3)
      if (el.current) el.current.textContent = f.current(k < 1 ? now.current.toFixed(1) : num(used))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    step(t0)
    return () => cancelAnimationFrame(raf)
  })
  return <span ref={el} suppressHydrationWarning>{format(num(first))}</span>
}

function Envelope({ gone, lift, scene }: { gone: number; lift: number; scene: Scene }) {
  const [pose, glyph] = POSE[scene], bubble = useRef<SVGGElement>(null), last = useRef(glyph)
  useEffect(() => {
    if (last.current === glyph) return
    last.current = glyph
    if (!isCalm()) bubble.current?.animate?.([{ scale: 0.6 }, { scale: 1.08, offset: 0.55 }, { scale: 1 }] as any, { duration: 460, easing: "cubic-bezier(.2,.8,.2,1)" })
  }, [glyph])
  return (
    <div className="mlempty-art" aria-hidden="true"><svg viewBox="0 0 240 250">
      <g className="mlempty-box">
        <rect x="11" y="78" width="218.5" height="159.5" rx="28" fill="var(--ed)" /><path d="M22 106 Q22 88 40 88 H200.5 Q218.5 88 218.5 106 V160 H22Z" className="mlempty-in" />
        <g className="mlempty-fo"><path d="M11 112 V100 Q11 81 27 71 L104 18 Q120 7 136 18 L213.5 71 Q229.5 81 229.5 100 V112Z" fill="var(--ed)" /><path d="M22 150 V104 Q22 89 32 82 L107 28.5 Q120 19 133 28.5 L208.5 82 Q218.5 89 218.5 104 V150Z" fill="var(--in)" /></g>
        <g className="mlempty-ls">{LETTERS.map(([x, r], i) => (
          <g key={i} className={`mlempty-let${i >= 5 - gone || (lift === 2 && i === 4) ? " mlempty-gone" : pose !== "in" && !(lift === 1 && i === 4) ? " mlempty-low" : ""}`} style={{ "--x": `${x}px`, "--r": `${r}deg`, "--n": 4 - i } as React.CSSProperties}>
            <rect className="mlempty-ol" x="27.5" y="52" width="186" height="128" rx="20" fill="var(--pa)" />
            <path d="M88 106 L34 147.5 M152.5 106 L206.5 147.5" stroke="var(--ln)" strokeWidth="4" />
            <path d="M29 67 L36 60 L112 121 Q120.200 127.500 128.500 121 L204.500 60 L211.500 67 L129.500 135 Q120.200 143 111 135Z" fill="var(--ba)" />
            <path d="M34 59 Q40 52 48 52 H193 Q201 52 207 59 L129 121 Q120.200 128 111.500 121Z" fill="var(--pa)" />
            <path d="M35 60 L111.500 121 Q120.200 128 129 121 L205.500 60" fill="none" stroke="var(--ln)" strokeWidth="4" />
          </g>))}</g>
        <path d="M11 106 L13.5 96.5 L108 149.5 Q120 156.5 132 149.5 L227 96.5 L229.5 106 V209.5 a28 28 0 0 1-28 28 H39 a28 28 0 0 1-28-28Z" fill="var(--ed)" />
        <path d="M17.5 125 Q17.5 114 27.5 119 L120.2 169 L213 119 Q223 114 223 125 V204 a26 26 0 0 1-26 26 H43.5 a26 26 0 0 1-26-26Z" fill="var(--fa)" />
        <path className="mlempty-fc" d="M42 81 H198.5 Q222 82 211 99 L134 158 Q120.2 168 106.5 158 L29.5 99 Q18.5 82 42 81Z" fill="var(--fl)" stroke="var(--ed)" strokeWidth="6.5" strokeLinejoin="round" />
      </g>
      <g className="mlempty-bub" ref={bubble}><circle cx="228" cy="38" r="31.8" /><circle cx="207.5" cy="61" r="11" />
        <g className="mlempty-ex">{[216.3, 228, 239.7].map(x => <React.Fragment key={x}><path d={`M${(x - 3.3).toFixed(1)} 25h6.600l-1 18.300h-4.600z`} /><circle cx={x} cy="48.5" r="3.3" /></React.Fragment>)}</g>
        <g className="mlempty-gl">
          <path className="mlempty-g-tick" d="M215.5 39l8.500 8.500 16-18" /><path className="mlempty-g-star" d="M228 22.5l4.900 10 11 1.600-8 7.700 1.900 11-9.800-5.200-9.800 5.200 1.900-11-8-7.700 11-1.600z" />
          <path className="mlempty-g-up" d="M228 53V24M216.5 35.5L228 24l11.500 11.500" /><path className="mlempty-g-box" d="M213.5 26h29v8h-29zM216 34v17.500h24V34M224 41h8" />
          <path className="mlempty-g-bin" d="M214 28.5h28M222.5 28v-4.500h11V28M217.5 28.5l1.800 24h17.400l1.800-24" />
        </g>
      </g>
    </svg></div>
  )
}

export default function MailEmptyScreen({
  storage = FULL, clearedStorage = CLEARED, upgradedStorage = UPGRADED, warnAt = 0.9, unit = "GB", folders = ALL, folder: folderProp, defaultFolder = "inbox", inbox: inboxProp, defaultInbox = "full",
  content, defaultSent, screens, text, onClearSpace, onUpgrade, onUndo, onSend, onDeleteSent, onFolderChange, onCompose, loadTime = 700, followPointer = true, height,
  autoplay = false, autoplayDelay = 1600, autoplayIdle = 6000, className = "", style,
}: MailEmptyScreenProps) {
  const T = { ...TEXT, ...text }, tour = autoplay
  const [folder, setFolder] = useValue(folderProp, defaultFolder), [inbox, setInbox] = useValue(inboxProp, defaultInbox)
  const [sent, setSent] = useState<SentMessage[]>(defaultSent ?? [])
  const target: Scene = folder === "inbox" ? inbox : folder
  // scene = what the envelope shows, shown = what the words say; they follow `target` one after the other
  const [scene, setScene] = useState<Scene>(target), [shown, setShown] = useState<Scene>(target), [swap, setSwap] = useState(false)
  const [gone, setGone] = useState(0), [lift, setLift] = useState(0), [busy, setBusy] = useState<"clear" | "upgrade" | null>(null), [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false), [to, setTo] = useState(""), [body, setBody] = useState(""), [send, setSend] = useState<"idle" | "busy" | "done" | "failed">("idle")
  const root = useRef<HTMLDivElement>(null), app = useRef<HTMLElement>(null), toInput = useRef<HTMLInputElement>(null), newButton = useRef<HTMLButtonElement>(null)
  const fly = useRef(false), first = useRef(true), alive = useRef(true), locked = useRef(false), sending = useRef(false), ids = useRef(0), touched = useRef(0), byTour = useRef(false)
  const now = useLatest({ folder, inbox, sent, open, to, body, onClearSpace, onUpgrade, onUndo, onSend, onDeleteSent, onFolderChange, onCompose, loadTime })

  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    if (first.current) { first.current = false; return }
    let dead = false
    ;(async () => {
      if (target === "clear" && fly.current && !isCalm()) {
        for (let i = 1; i <= 5; i++) { setGone(i); await wait(190); if (dead) return }
        await wait(420); if (dead) return
      } else setGone(0)
      fly.current = false
      setScene(target); setSwap(true)
      await wait(150); if (dead) return
      setShown(target); setSwap(false); setBusy(null); setFailed(false)
    })()
    return () => { dead = true }
  }, [target])

  const go = useCallback((f: Folder, quiet?: boolean) => {
    if (now.current.folder === f) return
    setFolder(f)
    if (!quiet) now.current.onFolderChange?.(f)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const act = useCallback(async (what: "clear" | "upgrade", quiet?: boolean) => {
    if (locked.current) return
    locked.current = true; setBusy(what); setFailed(false)
    try {
      const n = now.current, call = quiet ? undefined : what === "clear" ? n.onClearSpace : n.onUpgrade
      await Promise.all([call?.(), wait(quiet ? 700 : n.loadTime)])
      if (!alive.current) return
      const here = now.current.folder === "inbox"
      fly.current = here && what === "clear"
      if (!here) setBusy(null)
      setInbox(what === "clear" ? "clear" : "upgraded")
    } catch { if (alive.current) { setBusy(null); setFailed(true) } } finally { locked.current = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const undo = useCallback((quiet?: boolean) => {
    const was = now.current.inbox
    if (was === "full") return
    setInbox("full")
    if (!quiet) now.current.onUndo?.(was)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const compose = useCallback((on: boolean, quiet?: boolean) => {
    byTour.current = !!quiet && on
    setOpen(on)
    if (!quiet) now.current.onCompose?.(on)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open && !byTour.current) toInput.current?.focus({ preventScroll: true }) }, [open])

  const submit = useCallback(async (quiet?: boolean) => {
    const n = now.current, message = { to: n.to.trim(), text: n.body.trim() }
    if (sending.current || !message.to || !message.text) return
    sending.current = true; setSend("busy")
    try {
      await Promise.all([quiet ? undefined : n.onSend?.(message), wait(quiet ? 700 : n.loadTime)])
      if (!alive.current) return
      setSend("done"); await wait(650); if (!alive.current) return
      const leaves = now.current.folder === "sent" && !now.current.sent.length && !isCalm()
      if (leaves) setLift(1)
      setSent(s => [{ id: "new-" + ++ids.current, ...message, time: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) }, ...s])
      setSend("idle"); setTo(""); setBody(""); setOpen(false)
      if (leaves) { await wait(420); setLift(2); await wait(620); setLift(0) }
      go("sent", quiet)
    } catch { if (alive.current) setSend("failed") } finally { sending.current = false }
  }, [go]) // eslint-disable-line react-hooks/exhaustive-deps

  const remove = useCallback((m: SentMessage, quiet?: boolean) => {
    setSent(s => s.filter(x => x.id !== m.id))
    if (!quiet) now.current.onDeleteSent?.(m)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // the envelope leans towards the mouse
  useEffect(() => {
    const el = app.current
    if (!el || !followPointer || isCalm()) return
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0
    const step = () => {
      x += (tx - x) * 0.09; y += (ty - y) * 0.09
      el.style.setProperty("--mx", x.toFixed(3)); el.style.setProperty("--my", y.toFixed(3))
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.004 ? requestAnimationFrame(step) : 0
    }
    const aim = (a: number, b: number) => { tx = a; ty = b; if (!raf) raf = requestAnimationFrame(step) }
    const move = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; const b = el.getBoundingClientRect(); aim(((e.clientX - b.x) / b.width) * 2 - 1, ((e.clientY - b.y) / b.height) * 2 - 1) }
    const leave = () => aim(0, 0)
    el.addEventListener("pointermove", move); el.addEventListener("pointerleave", leave)
    return () => { cancelAnimationFrame(raf); el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave) }
  }, [followPointer])

  // demo tour: every folder, clear, upgrade, write and send
  useEffect(() => {
    if (!tour || isCalm()) return
    let dead = false
    const idle = () => { const b = root.current?.getBoundingClientRect(); return !dead && !document.hidden && !!b && b.bottom > 0 && b.top < innerHeight && Date.now() - touched.current > autoplayIdle && (!now.current.open || byTour.current) }
    const hold = async (ms: number) => { for (let t = 0; t < ms; t += 80) { await wait(80); if (!idle()) throw 0 } }
    const write = async (s: string, set: (v: string) => void) => { for (let i = 1; i <= s.length; i++) { set(s.slice(0, i)); await hold(80) } }
    ;(async () => {
      await wait(autoplayDelay)
      while (!dead) {
        try {
          if (!idle()) throw 0
          go("inbox", true); undo(true); await hold(1800)
          await act("clear", true); await hold(3600)
          go("starred", true); await hold(2000)
          go("sent", true); await hold(1700)
          if (!now.current.sent.length) {
            compose(true, true); await hold(600); await write(DEMO_MESSAGE.to, setTo); await write(DEMO_MESSAGE.text, setBody); await hold(400)
            await submit(true); await hold(2000)
            const mine = now.current.sent[0]; if (mine) remove(mine, true); await hold(1300)
          }
          go("archive", true); await hold(2000)
          go("trash", true); await hold(2000)
          go("inbox", true); await hold(1200); undo(true); await hold(1700)
          await act("upgrade", true); await hold(2600); undo(true); await hold(900)
        } catch { await wait(300) }
      }
    })()
    return () => { dead = true }
  }, [tour, autoplayIdle, autoplayDelay]) // eslint-disable-line react-hooks/exhaustive-deps
  const touch = () => { touched.current = Date.now(); byTour.current = false }

  const used = inbox === "full" ? storage : inbox === "clear" ? clearedStorage : upgradedStorage, share = Math.min(1, used.total ? used.used / used.total : 0)
  const words: Record<Scene, Words> = {
    full: { title: "Your inbox is full", text: "New mail will bounce until you make some room." },
    clear: { title: "Room for new mail", text: `${num(storage.used - clearedStorage.used)} ${unit} is free again, and your starred mail was kept.` },
    upgraded: { title: `You have ${upgradedStorage.total} ${unit} now`, text: `Your mail stays as it is, and ${num(upgradedStorage.total - upgradedStorage.used)} ${unit} is free.` },
    starred: { title: "Nothing starred yet", text: "Star a message and it stays, even when you clear space." },
    sent: { title: "Nothing sent yet", text: "Every message you send is kept here." },
    archive: { title: "Nothing archived", text: "Archive a message to move it out of the inbox without deleting it." },
    trash: { title: "Trash is empty", text: "Deleted mail waits here for 30 days, then it is gone." },
  }
  const say = { ...words[shown], ...screens?.[shown] }
  const own = content?.[folder], list = folder === "sent" && sent.length > 0 && !lift, filled = (own !== undefined && own !== null) || list
  const ready = !!to.trim() && !!body.trim()
  const vars: Record<string, string> = {}
  if (height !== undefined) vars["--h"] = typeof height === "number" ? height + "px" : height
  const button = (label: string, run: () => void, primary?: boolean, loading?: boolean) => <button key={label} type="button" className={`${primary ? "mlempty-p" : ""}${loading ? " mlempty-busy" : ""}`} aria-busy={loading || undefined} onClick={run}><Label>{label}</Label></button>

  return (
    <div ref={root} className={`mlempty ${className}`} style={{ ...vars, ...style } as React.CSSProperties} onPointerDownCapture={touch} onKeyDownCapture={touch}
      onKeyDown={e => { if (e.key === "Escape" && open) { compose(false); newButton.current?.focus() } }}>
      <style>{CSS}</style>
      <div className="mlempty-frame">
        <section ref={app} className={`mlempty-app${filled ? " mlempty-rows" : ""}${scene === "full" ? " mlempty-full" : ""}${scene === "upgraded" ? " mlempty-up" : ""}${POSE[scene][0] === "shut" ? " mlempty-shut" : ""} mlempty-nosw`} data-g={POSE[scene][1]}>
          <nav aria-label={T.folders}>
            <button ref={newButton} type="button" className="mlempty-new" aria-label={T.newMessage} aria-expanded={open} onClick={() => compose(!open)}><Icon d={ICON.new} /><span>{T.newMessage}</span></button>
            <div className="mlempty-fs" style={{ "--i": Math.max(0, folders.indexOf(folder)), "--c": folders.length } as React.CSSProperties}><div className="mlempty-pl" />
              {folders.map(f => <button key={f} type="button" aria-label={T[f]} aria-current={f === folder ? "page" : undefined} onClick={() => go(f)}><Icon d={ICON[f]} /><span>{T[f]}</span>{f === "sent" && sent.length > 0 && <em>{sent.length}</em>}</button>)}
            </div>
            <div className={`mlempty-st${share < warnAt ? " mlempty-ok" : ""}`} style={{ "--u": share } as React.CSSProperties}><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="6" pathLength="100" /></svg><Count used={used.used} format={u => T.storage(u, used.total, unit)} /></div>
          </nav>
          <div className="mlempty-main">
            <header className="mlempty-hd"><h1>{T[folder]}</h1></header>
            <div className="mlempty-bd">
              <div className={`mlempty-em${swap ? " mlempty-sw" : ""}`}>
                <Envelope gone={gone} lift={folder === "sent" ? lift : 0} scene={scene} />
                <div className="mlempty-tx" aria-live="polite"><h2>{say.title}</h2><p>{failed && shown === "full" ? T.failed : say.text}</p></div>
                <div className="mlempty-bt">
                  {shown === "full" ? [button(T.upgrade, () => act("upgrade"), true, busy === "upgrade"), button(T.clear, () => act("clear"), false, busy === "clear")]
                    : shown === "clear" || shown === "upgraded" ? button(T.undo, () => undo())
                      : shown === "sent" ? button(T.write, () => compose(true), true) : button(T.goToInbox, () => go("inbox"))}
                </div>
              </div>
              {own !== undefined && own !== null ? <div className="mlempty-own">{own}</div> : list && (
                <ul className="mlempty-ro">{sent.map(m => <li key={m.id}><b>{m.to}</b><span>{m.text}</span><time>{m.time}</time><button type="button" aria-label={T.remove(m.to)} onClick={() => remove(m)}><Icon d={ICON.trash} /></button></li>)}</ul>)}
            </div>
            <form className={`mlempty-co${open ? " mlempty-on" : ""}`} aria-label={T.newMessage} onSubmit={e => { e.preventDefault(); submit() }}>
              <header>{T.newMessage}<button type="button" aria-label={T.close} onClick={() => { compose(false); newButton.current?.focus() }}><Icon d={ICON.x} /></button></header>
              <label>{T.to}<input ref={toInput} type="text" inputMode="email" autoComplete="off" value={to} onChange={e => setTo(e.target.value)} /></label>
              <textarea placeholder={T.placeholder} aria-label={T.message} value={body} onChange={e => setBody(e.target.value)} />
              <footer><span role="status">{send === "failed" ? T.notSent : ""}</span><button className={`mlempty-sd${send === "busy" ? " mlempty-busy" : send === "done" ? " mlempty-done" : ""}`} disabled={!ready} aria-busy={send === "busy" || undefined}><Label tick>{T.send}</Label></button></footer>
            </form>
          </div>
        </section>
      </div>
    </div>
  )
}

export function Demo() {
  return (
    <div style={{ boxSizing: "border-box", width: "100%", maxWidth: 1160, margin: "0 auto", padding: "40px 40px" }}>
      <MailEmptyScreen height={720} autoplay autoplayDelay={6000} />
    </div>
  )
}
