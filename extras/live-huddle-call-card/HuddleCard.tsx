"use client";
// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * HuddleCard - a live group-call ("huddle") card: see who is in the call and who is talking, join with one click,
 *  then mute, turn the camera on, share your screen or leave, all inside the card (React 18/19, no packages).
 *  Each avatar has a progressive blur around its edge (sharp middle, soft rim). Avatars are drawn in code by <Face/>
 *  (a seeded head-and-shoulders in ink tones); pass `renderAvatar` to show your own.
 *  - Invite: channel name, a live timer, the people in the call (the one talking grows bigger),
 *    "Noor is talking", how many are in, and two buttons: Not now / Join.
 *  - Join: the Join button splits into four (mic, camera, share, Leave), your avatar hops into the row.
 *  - Mic: mute / unmute.  Camera: on / off (a ring on your avatar).  Share: a "You're sharing your screen" strip with Stop.
 *    Leave: the four buttons fold back into one "Rejoin".
 *  - Not now: the card folds into one line with a small Join.
 * Demo (simulate): joins, mutes, shares, leaves and starts over; any click, tap or key inside the card stops it.
 * Colors, radii, type and timing come from the --ql-* tokens, so it follows the page theme.
 *
 *   <HuddleCard channel="design-crit" people={people} me={me} onJoin={() => call.join()} />
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

// ---------------------------------------------------------------- content (demo data: swap for your own)
export type Member = { id: string; name: string; /** Picks the drawing in <Face/>. Default: from the id. */ seed?: number };

const PEOPLE: Member[] = [
  { id: "noor", name: "Noor", seed: 3 },
  { id: "arjun", name: "Arjun", seed: 8 },
  { id: "kabir", name: "Kabir", seed: 14 },
  { id: "tara", name: "Tara", seed: 21 },
  { id: "zoya", name: "Zoya", seed: 5 },
  { id: "dev", name: "Dev", seed: 11 },
  { id: "isha", name: "Isha", seed: 17 },
];
const ME: Member = { id: "me", name: "You", seed: 30 };
const LABELS = {
  kind: "huddle", talking: "is talking", inCall: "{n} people are in the huddle", join: "Join", notNow: "Not now",
  joining: "Joining…", sharing: "You're sharing your screen", stop: "Stop", leave: "Leave", left: "You left the huddle",
  rejoin: "Rejoin", quiet: "No one is talking", compact: "{n} people", mute: "Mute", unmute: "Unmute",
  cameraOn: "Turn camera on", cameraOff: "Turn camera off", shareOn: "Share screen", shareOff: "Stop sharing",
};

export type HuddleCardProps = {
  channel?: string;
  people?: Member[];                     // everyone already in the call
  me?: Member;                           // you
  elapsed?: number;                      // seconds the call has been going (724 = 12:04)
  maxShown?: number;                     // avatars shown before "+N" (4)
  speakingLoop?: boolean;                // people take turns talking (true); false = nobody is shown talking
  width?: number;                        // card width (380); it shrinks to fit narrow screens
  labels?: Partial<typeof LABELS>;       // {n} = number of people
  renderAvatar?: (m: Member) => ReactNode;  // your own avatar; it fills a round box
  simulate?: boolean;                    // demo: join, mute, share, leave, again; any touch inside stops it (false)
  backdrop?: boolean;                    // paint the page color around the card (false)
  className?: string;
  style?: CSSProperties;
  onJoin?: () => void;
  onDecline?: () => void;
  onMuteChange?: (muted: boolean) => void;
  onCameraChange?: (on: boolean) => void;
  onShareChange?: (sharing: boolean) => void;
  onLeave?: () => void;
  onRejoin?: () => void;
};

type Phase = "invite" | "split" | "call" | "fold" | "left" | "compact";
const fill = (s: string, n: number) => s.split("{n}").join(String(n));
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const r01 = (n: number) => { const x = Math.sin(n * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); };

/** A seeded head-and-shoulders drawn with shapes, in ink tones on the surface colors. */
export function Face({ seed, me }: { seed: number; me?: boolean }) {
  const a = r01(seed), b = r01(seed + 1), c = r01(seed + 2), d = r01(seed + 3);
  const hx = 20 + (a - .5) * 3, hy = 16 + b * 2, hr = 7.5 + c * 2.5, sw = 14 + d * 5;
  const hair = Math.floor(a * 4);
  return (
    <svg className={"hdc-face" + (me ? " is-me" : "")} viewBox="0 0 40 40" aria-hidden="true" style={{ ["--hdc-tone" as string]: `${14 + Math.floor(b * 4) * 7}%`, ["--hdc-skin" as string]: `${38 + Math.floor(c * 4) * 9}%` }}>
      <rect width="40" height="40" className="hdc-fbg" />
      <circle cx={8 + a * 24} cy={6 + d * 10} r={14 + b * 8} className="hdc-fblob" />
      <path d={`M${hx - sw} 40q0 -12 ${sw} -12t${sw} 12z`} className="hdc-fbody" />
      <circle cx={hx} cy={hy} r={hr} className="hdc-fhead" />
      {hair === 0 && <path d={`M${hx - hr} ${hy}a${hr} ${hr} 0 0 1 ${hr * 2} 0q-${hr} -3 -${hr * 2} 0z`} className="hdc-fhair" />}
      {hair === 1 && <path d={`M${hx - hr - .5} ${hy + 2}v-3a${hr + .5} ${hr + .5} 0 0 1 ${hr * 2 + 1} 0v3q-${hr / 2} -4 -${hr * 2 + 1} 0z`} className="hdc-fhair" />}
      {hair === 2 && <circle cx={hx} cy={hy - hr + 1} r={hr * .55} className="hdc-fhair" />}
    </svg>
  );
}

const Icon = {
  mic: (off: boolean) => (
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
      <path className="hdc-slash" d="M4 4l16 16" style={{ opacity: off ? 1 : 0 }} /></svg>),
  cam: (on: boolean) => (
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6.5" width="12.5" height="11" rx="3" /><path d="M15.5 10.5l5-3v9l-5-3" />
      <path className="hdc-slash" d="M4 4l16 16" style={{ opacity: on ? 0 : 1 }} /></svg>),
  share: () => (
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="12.5" rx="2.5" /><path d="M8.5 20.5h7M12 13.5V8M9.5 10.5L12 8l2.5 2.5" /></svg>),
};

export default function HuddleCard({
  channel = "design-crit", people = PEOPLE, me = ME, elapsed = 724, maxShown = 4, speakingLoop = true,
  width = 380, labels, renderAvatar, simulate = false, backdrop = false,
  className, style, onJoin, onDecline, onMuteChange, onCameraChange, onShareChange, onLeave, onRejoin,
}: HuddleCardProps = {}) {
  const L = { ...LABELS, ...labels };
  const [phase, setPhase] = useState<Phase>("invite");
  const [secs, setSecs] = useState(elapsed);
  const [speaker, setSpeaker] = useState(0);
  const [muted, setMuted] = useState(false);
  const [cam, setCam] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [sim, setSim] = useState(simulate);
  const timers = useRef<number[]>([]);
  const cb = useRef({ onJoin, onDecline, onMuteChange, onCameraChange, onShareChange, onLeave, onRejoin });
  cb.current = { onJoin, onDecline, onMuteChange, onCameraChange, onShareChange, onLeave, onRejoin };
  const later = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)); };

  // live timer + people taking turns
  useEffect(() => {
    const t = window.setInterval(() => setSecs((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (!speakingLoop || people.length < 1) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setSpeaker((s) => (s + 1) % Math.min(people.length, maxShown)), 2600);
    return () => window.clearInterval(t);
  }, [speakingLoop, people.length, maxShown]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const inCall = phase === "split" || phase === "call";
  const join = () => {
    if (phase === "split" || phase === "call") return;
    const wasLeft = phase === "left";
    setPhase("split");
    // one frame at the Join button's place, then the four pieces spring to their slots
    later(30, () => setPhase("call"));
    (wasLeft ? cb.current.onRejoin : cb.current.onJoin)?.();
  };
  const decline = () => { setPhase("compact"); cb.current.onDecline?.(); };
  const leave = () => {
    if (phase !== "call") return;
    setSharing(false); setCam(false); setPhase("fold");
    later(520, () => setPhase("left"));
    cb.current.onLeave?.();
  };
  const toggleMute = () => { const v = !muted; setMuted(v); cb.current.onMuteChange?.(v); };
  const toggleCam = () => { const v = !cam; setCam(v); cb.current.onCameraChange?.(v); };
  const toggleShare = () => { const v = !sharing; setSharing(v); cb.current.onShareChange?.(v); };

  // demo loop
  const live = useRef({ join, toggleMute, toggleShare, leave }); live.current = { join, toggleMute, toggleShare, leave };
  useEffect(() => {
    if (!sim || typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let alive = true; const ts: number[] = [];
    const at = (ms: number, f: () => void) => ts.push(window.setTimeout(() => alive && f(), ms));
    const loop = () => {
      at(2600, () => live.current.join());
      at(4800, () => live.current.toggleMute());
      at(6400, () => live.current.toggleMute());
      at(7800, () => live.current.toggleShare());
      at(10200, () => live.current.toggleShare());
      at(11800, () => live.current.leave());
      at(14600, () => { setPhase("invite"); setMuted(false); loop(); });
    };
    loop();
    return () => { alive = false; ts.forEach((t) => window.clearTimeout(t)); };
  }, [sim]);   // eslint-disable-line react-hooks/exhaustive-deps
  const stopSim = () => { if (sim) setSim(false); };

  const shown = people.slice(0, maxShown);
  const total = people.length + (inCall ? 1 : 0);
  const more = people.length - shown.length;
  const talker = speakingLoop ? shown[speaker] : undefined;
  const meTalking = false;

  const ctlStyle = { ["--hdc-w" as string]: `${width}px`, ...style } as CSSProperties;
  const avatar = (m: Member) => renderAvatar ? renderAvatar(m) : <Face seed={m.seed ?? hash(m.id) % 40} me={m === me} />;
  const face = (m: Member, talk?: boolean, cls = "") => (
    <span key={m.id} className={`hdc-av${talk ? " is-talk" : ""}${cls}`} title={m.name}>
      <span className="hdc-img">{avatar(m)}</span>
      <span className="hdc-pb" aria-hidden="true"><i /><i /><i /></span>
    </span>
  );

  const pieceCls = `hdc-pieces is-${phase === "split" ? "packed" : phase === "fold" ? "fold" : phase === "call" ? "open" : "hidden"}`;

  return (
    <div className={`hdc${backdrop ? " hdc-bd" : ""}${className ? " " + className : ""}`} style={ctlStyle}
      onPointerDownCapture={stopSim} onKeyDownCapture={stopSim}>
      <style>{CSS}</style>
      <section className={`hdc-card${phase === "compact" ? " is-compact" : ""}`} aria-label={`${channel} ${L.kind}`}>
        {phase === "compact" ? (
          <div className="hdc-line">
            <span className="hdc-ch"># {channel} <span>· {L.kind}</span></span>
            <span className="hdc-lmeta">{fill(L.compact, total)}</span>
            <button type="button" className="hdc-mini" onClick={join}>{L.join}</button>
          </div>
        ) : (<>
          <header className="hdc-hd">
            <span className="hdc-ch"># {channel} <span>· {L.kind}</span></span>
            <span className="hdc-live">{clock(secs)}</span>
          </header>
          <div className={`hdc-row${inCall || phase === "fold" ? " is-full" : ""}`}>
            {shown.map((m) => face(m, talker === m))}
            {(inCall || phase === "fold") && face(me, meTalking, ` is-me${cam ? " is-cam" : ""}`)}
            {more > 0 && <span className="hdc-more">+{more}</span>}
          </div>
          <p className="hdc-talk" aria-live="polite">
            {phase === "split" ? <span className="hdc-faint">{L.joining}</span>
              : phase === "left" ? <span>{L.left}</span>
              : talker ? <><b>{talker.name}</b> {L.talking}</> : <span>{L.quiet}</span>}
          </p>
          <div className={`hdc-mid${sharing && phase === "call" ? " is-share" : ""}`}>
            <p className="hdc-title">{fill(L.inCall, total)}</p>
            <div className={`hdc-share${sharing && phase === "call" ? " is-on" : ""}`}>
              <span><i />{L.sharing}</span>
              <button type="button" tabIndex={sharing ? 0 : -1} onClick={toggleShare}>{L.stop}</button>
            </div>
          </div>
          <div className="hdc-foot">
            <div className={`hdc-btns${phase === "invite" || phase === "left" ? "" : " is-gone"}`}>
              {phase === "left"
                ? <button type="button" className="hdc-join is-full" onClick={join}>{L.rejoin}</button>
                : <><button type="button" className="hdc-no" onClick={decline}>{L.notNow}</button>
                  <button type="button" className="hdc-join" onClick={join}>{L.join}</button></>}
            </div>
            <div className={pieceCls} aria-hidden={phase !== "call"}>
              <button type="button" className={`hdc-p hdc-p1${muted ? " is-dark" : ""}`} aria-pressed={muted} aria-label={muted ? L.unmute : L.mute}
                tabIndex={phase === "call" ? 0 : -1} onClick={toggleMute}>{Icon.mic(muted)}</button>
              <button type="button" className={`hdc-p hdc-p2${cam ? " is-dark" : ""}`} aria-pressed={cam} aria-label={cam ? L.cameraOff : L.cameraOn}
                tabIndex={phase === "call" ? 0 : -1} onClick={toggleCam}>{Icon.cam(cam)}</button>
              <button type="button" className={`hdc-p hdc-p3${sharing ? " is-dark" : ""}`} aria-pressed={sharing} aria-label={sharing ? L.shareOff : L.shareOn}
                tabIndex={phase === "call" ? 0 : -1} onClick={toggleShare}>{Icon.share()}</button>
              <button type="button" className="hdc-p hdc-p4" tabIndex={phase === "call" ? 0 : -1} onClick={leave}><span>{L.leave}</span></button>
            </div>
          </div>
        </>)}
      </section>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, boxSizing: "border-box" }}>
      <HuddleCard width={460} simulate />
    </div>
  );
}

const CSS = `
.hdc { --hd-card: var(--ql-surface-1, #faf9f6); --hd-text: var(--ql-text, #111110); --hd-muted: var(--ql-text-3, #6d6b64); --hd-soft: var(--ql-surface-2, #eeede8); --hd-soft2: var(--ql-surface-3, #e5e3dc);
  --hd-dark: var(--ql-accent, #111110); --hd-on: var(--ql-on-accent, #faf9f6); --hd-live: var(--ql-up, #0b6e4d); --hd-leave: var(--ql-down, #b3261e);
  --hd1: var(--ql-m-fast, 160ms); --hd2: var(--ql-m-move, 400ms);
  position: relative; box-sizing: border-box; width: 100%; display: flex; align-items: center; justify-content: center;
  color: var(--hd-text); font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif); -webkit-font-smoothing: antialiased; letter-spacing: -0.01em; }
.hdc.hdc-bd { padding: 64px 16px; min-height: 100vh; background: var(--ql-bg, #f3f2ee); }
.hdc *, .hdc *::before, .hdc *::after { box-sizing: border-box; }
.hdc p, .hdc header, .hdc section { margin: 0; }
.hdc button { font: inherit; border: 0; padding: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.hdc button:focus-visible { outline: 2px solid var(--ql-focus, #2a4bd7); outline-offset: 2px; }
.hdc-card { position: relative; width: min(var(--hdc-w, 380px), 100%); min-height: 430px; background: var(--hd-card); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28));
  padding: 24px; display: flex; flex-direction: column; overflow: hidden; container-type: inline-size; transition: min-height calc(var(--hd2) * 1.1) cubic-bezier(.2,.8,.2,1); }
.hdc-card.is-compact { min-height: 0; padding: 12px 12px 12px 22px; }
.hdc-hd, .hdc-line { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.hdc-ch { font-size: var(--ql-t-14, .875rem); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hdc-ch span { color: var(--hd-muted); font-weight: 400; }
.hdc-live, .hdc-lmeta { display: flex; align-items: center; gap: 7px; font-size: var(--ql-t-13, .8125rem); color: var(--hd-muted); font-variant-numeric: tabular-nums; flex: none; }
.hdc-lmeta { margin-left: auto; }
.hdc-mini { min-height: 44px; padding: 0 20px; border-radius: var(--ql-r-pill, 999px); background: var(--hd-dark); color: var(--hd-on); font-size: var(--ql-t-14, .875rem); font-weight: 500; }
.hdc-line { animation: hdc-in var(--hd2) ease both; }
@keyframes hdc-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
.hdc-row { display: flex; align-items: center; justify-content: center; gap: 8px; height: 120px; margin: 22px 0 8px; }
.hdc-av { position: relative; width: 52px; height: 52px; flex: none; border-radius: 50%;
  transition: width calc(var(--hd2) * 1.1) cubic-bezier(.3,1.4,.5,1), height calc(var(--hd2) * 1.1) cubic-bezier(.3,1.4,.5,1), margin calc(var(--hd2) * 1.1) cubic-bezier(.3,1.4,.5,1); }
.hdc-img { position: relative; z-index: 1; display: block; width: 100%; height: 100%; border-radius: 50%; overflow: hidden; }
.hdc-img > svg, .hdc-img > img { display: block; width: 100%; height: 100%; object-fit: cover; }
.hdc-face .hdc-fbg { fill: var(--hd-soft2); }
.hdc-face .hdc-fblob { fill: color-mix(in srgb, var(--hd-text) var(--hdc-tone), transparent); }
.hdc-face .hdc-fbody { fill: color-mix(in srgb, var(--hd-text) calc(var(--hdc-skin) + 12%), var(--hd-card)); }
.hdc-face .hdc-fhead { fill: color-mix(in srgb, var(--hd-text) var(--hdc-skin), var(--hd-card)); }
.hdc-face .hdc-fhair { fill: color-mix(in srgb, var(--hd-text) 82%, var(--hd-card)); }
.hdc-face.is-me .hdc-fbg { fill: var(--hd-dark); }
.hdc-face.is-me .hdc-fblob { fill: color-mix(in srgb, var(--hd-on) 14%, transparent); }
.hdc-face.is-me .hdc-fbody, .hdc-face.is-me .hdc-fhead { fill: var(--hd-on); }
.hdc-face.is-me .hdc-fhair { fill: color-mix(in srgb, var(--hd-dark) 70%, var(--hd-on)); }
/* progressive blur around each avatar's edge: sharp in the middle, softer towards the rim */
.hdc-pb { position: absolute; inset: 0; z-index: 2; border-radius: 50%; overflow: hidden; pointer-events: none; }
.hdc-pb i { position: absolute; inset: 0; border-radius: 50%; }
.hdc-pb i:nth-child(1) { backdrop-filter: blur(1px); -webkit-backdrop-filter: blur(1px);
  -webkit-mask: radial-gradient(closest-side, transparent 58%, #000 74%); mask: radial-gradient(closest-side, transparent 58%, #000 74%); }
.hdc-pb i:nth-child(2) { backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px);
  -webkit-mask: radial-gradient(closest-side, transparent 72%, #000 87%); mask: radial-gradient(closest-side, transparent 72%, #000 87%); }
.hdc-pb i:nth-child(3) { backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
  -webkit-mask: radial-gradient(closest-side, transparent 84%, #000 97%); mask: radial-gradient(closest-side, transparent 84%, #000 97%);
  background: radial-gradient(closest-side, transparent 82%, color-mix(in srgb, var(--hd-card) 40%, transparent)); }
.hdc-av::before { content: ""; position: absolute; border-radius: 50%; opacity: 0; transition: opacity var(--hd2) ease; inset: -4px; border: 2px solid var(--hd-live); }
.hdc-av.is-talk { width: 66px; height: 66px; margin: 0 6px; }
.hdc-av.is-me { animation: hdc-hop calc(var(--hd2) * 1.5) cubic-bezier(.3,1.5,.5,1) both; }
@keyframes hdc-hop { 0% { transform: translateY(46px) scale(.5); opacity: 0; } 100% { transform: none; opacity: 1; } }
.hdc-av.is-me.is-cam::before { opacity: 1; }
.hdc-row.is-full { gap: 6px; }
.hdc-row.is-full .hdc-av { width: 46px; height: 46px; }
.hdc-row.is-full .hdc-av.is-talk { width: 60px; height: 60px; margin: 0 5px; }
@container (max-width: 330px) {
  .hdc-row .hdc-av { width: 44px; height: 44px; } .hdc-row .hdc-av.is-talk { width: 56px; height: 56px; margin: 0 4px; }
  .hdc-row.is-full .hdc-av { width: 38px; height: 38px; } .hdc-row.is-full .hdc-av.is-talk { width: 50px; height: 50px; }
  .hdc-row.is-full { gap: 5px; } .hdc-share span { font-size: var(--ql-t-13, .8125rem); }
}
.hdc-more { font-size: var(--ql-t-14, .875rem); font-weight: 500; color: var(--hd-muted); margin-left: 4px; }
.hdc-talk { text-align: center; font-size: var(--ql-t-14, .875rem); color: var(--hd-muted); min-height: 20px; }
.hdc-talk b { font-weight: 600; color: var(--hd-text); }
.hdc-faint { opacity: .6; }
.hdc-mid { position: relative; height: 66px; margin-top: 8px; }
.hdc-title { position: absolute; left: 0; right: 0; top: 0; text-align: center; font: 500 var(--ql-t-20, 1.25rem)/1.3 var(--ql-font-display, Inter, sans-serif); letter-spacing: -0.02em;
  transition: opacity var(--hd2) ease, transform var(--hd2) cubic-bezier(.2,.8,.2,1); }
.hdc-mid.is-share .hdc-title { opacity: 0; transform: translateY(-6px); }
.hdc-share { position: absolute; left: 0; right: 0; top: 4px; display: flex; align-items: center; justify-content: space-between;
  height: 54px; padding: 0 5px 0 18px; border-radius: var(--ql-r-pill, 999px); background: var(--hd-soft); font-size: var(--ql-t-14, .875rem); color: var(--ql-text-2, #4a4944);
  opacity: 0; transform: translateY(8px) scale(.98); pointer-events: none; transition: opacity var(--hd2) ease, transform var(--hd2) cubic-bezier(.3,1.4,.5,1); }
.hdc-share.is-on { opacity: 1; transform: none; pointer-events: auto; }
.hdc-share span { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.hdc-share span i { width: 7px; height: 7px; border-radius: 50%; background: var(--hd-text); }
.hdc-share button { min-height: 44px; padding: 0 18px; border-radius: var(--ql-r-pill, 999px); background: var(--hd-card); font-size: var(--ql-t-13, .8125rem); font-weight: 500; color: var(--hd-text); }
.hdc-foot { position: relative; height: 52px; margin-top: auto; }
.hdc-btns { position: absolute; inset: 0; display: flex; gap: 10px; transition: opacity var(--hd1) ease; }
.hdc-btns.is-gone { opacity: 0; pointer-events: none; transition: none; }
.hdc-btns button { flex: 1; height: 52px; border-radius: var(--ql-r-pill, 999px); font-size: var(--ql-t-14, .875rem); font-weight: 500; transition: transform var(--ql-m-press, 150ms) ease; }
.hdc-btns button:active { transform: scale(.97); }
.hdc-no { background: var(--hd-soft); color: var(--ql-text-2, #4a4944); }
.hdc-join { background: var(--hd-dark); color: var(--hd-on); }
.hdc-join.is-full { animation: hdc-in var(--hd2) ease both; }
/* the four pieces: packed = sitting exactly on the Join button; open = mic, camera, share, Leave */
.hdc-pieces { position: absolute; inset: 0; }
.hdc-p { position: absolute; top: 0; height: 52px; border-radius: var(--ql-r-pill, 999px); padding: 0; display: flex; align-items: center; justify-content: center;
  background: var(--hd-soft); color: var(--hd-text);
  transition: left calc(var(--hd2) * 1.55) cubic-bezier(.3,1.35,.45,1), width calc(var(--hd2) * 1.55) cubic-bezier(.3,1.35,.45,1), background var(--hd2) ease, color var(--hd2) ease, opacity var(--hd1) ease; }
.hdc-p svg { width: 21px; height: 21px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round;
  transition: opacity var(--hd1) ease var(--hd1); overflow: visible; }
.hdc-slash { transition: opacity var(--hd1) ease; }
.hdc-p span { font-size: var(--ql-t-14, .875rem); font-weight: 500; white-space: nowrap; transition: opacity var(--hd1) ease var(--hd1); }
.hdc-p.is-dark { background: var(--hd-dark); color: var(--hd-on); }
.hdc-p4 { background: var(--hd-leave); color: var(--hd-on); }
.hdc-p:active { transform: scale(.95); }
.hdc-pieces.is-open .hdc-p1 { left: calc(50% - 144px); width: 52px; }
.hdc-pieces.is-open .hdc-p2 { left: calc(50% - 80px); width: 52px; }
.hdc-pieces.is-open .hdc-p3 { left: calc(50% - 16px); width: 52px; }
.hdc-pieces.is-open .hdc-p4 { left: calc(50% + 48px); width: 96px; }
.hdc-pieces.is-packed .hdc-p, .hdc-pieces.is-hidden .hdc-p { left: calc(50% + 5px); width: calc(50% - 5px); background: var(--hd-dark); color: var(--hd-on); }
.hdc-pieces.is-packed .hdc-p svg, .hdc-pieces.is-packed .hdc-p span, .hdc-pieces.is-hidden .hdc-p svg, .hdc-pieces.is-hidden .hdc-p span { opacity: 0; transition-delay: 0s; }
.hdc-pieces.is-fold .hdc-p { left: 0; width: 100%; background: var(--hd-dark); color: var(--hd-on); }
.hdc-pieces.is-fold .hdc-p svg, .hdc-pieces.is-fold .hdc-p span { opacity: 0; transition-delay: 0s; }
.hdc-pieces.is-hidden { visibility: hidden; }
.hdc-pieces.is-hidden .hdc-p { transition: none; }
@media (prefers-reduced-motion: reduce) { .hdc *, .hdc *::before, .hdc *::after { transition-duration: .01ms !important; animation-duration: .01ms !important; } }
`;
