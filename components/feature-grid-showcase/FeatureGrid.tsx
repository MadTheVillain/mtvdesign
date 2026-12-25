// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
import { useEffect, useState, type CSSProperties } from "react";

export type FeatureGridCard = {
  label: string; // small uppercase label
  title: string; // card headline
  bullets: string[]; // check-marked lines at the bottom
};

export type FeatureGridMock = {
  checklistTitle: string;
  checklistTarget: number; // percent the progress bar fills to (0 to 100)
  tags: string[];
  setupName: string;
  setupSub: string;
  statValue: string;
  statLabel: string;
  bars: number[]; // heights in percent, the tallest is highlighted
  streak: string;
  streakLabel: string;
  events: { title: string; sub: string; time: string }[];
};

export type FeatureGridProps = {
  titleLines?: string[];
  description?: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
  cards?: FeatureGridCard[];
  mock?: Partial<FeatureGridMock>;
  className?: string;
  style?: CSSProperties;
};

const CARDS: FeatureGridCard[] = [
  { label: "Day plan", title: "Start every session with a plan", bullets: ["Write the setups you will take before the open.", "Tick the checklist as the plan plays out."] },
  { label: "Setups", title: "Know which setups pay you", bullets: ["See average R for every setup at a glance.", "Tag trades once and filter them later."] },
  { label: "Review", title: "Close the loop every week", bullets: ["Rule checks turn into a clear streak.", "Keep one lesson per week and read it back."] },
];

const MOCK: FeatureGridMock = {
  checklistTitle: "Day plan checklist",
  checklistTarget: 60,
  tags: ["ES", "NQ", "CL"],
  setupName: "Opening range break",
  setupSub: "Demo data, 24 trades",
  statValue: "+0.8R",
  statLabel: "average R",
  bars: [40, 100, 60, 45],
  streak: "12 days",
  streakLabel: "inside the rules",
  events: [
    { title: "Rule check passed", sub: "Max 3 trades", time: "2m ago" },
    { title: "Weekly review done", sub: "One lesson saved", time: "1d ago" },
  ],
};

export default function FeatureGrid({
  titleLines = ["Trading is hard.", "A plan makes it calmer."],
  description = "One quiet place for your day plan, your setups and your weekly review, so each session starts clear and ends with a lesson.",
  ctaLabel = "Start a plan",
  onCtaClick,
  cards = CARDS,
  mock,
  className,
  style,
}: FeatureGridProps) {
  const m = { ...MOCK, ...mock };
  const card = (i: number) => cards[i] ?? CARDS[i];
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    const target = Math.max(0, Math.min(100, m.checklistTarget));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPercent(target);
      return;
    }
    const start = performance.now() + 900;
    const duration = 1500;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setPercent(Math.round(eased * target));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [m.checklistTarget]);

  const max = Math.max(...m.bars);
  const peak = m.bars.indexOf(max);

  return (
    <section className={`qlfg-root${className ? ` ${className}` : ""}`} style={style}>
      <style>{CSS}</style>
      <div className="qlfg-header">
        <h2 className="qlfg-title">
          {titleLines.map((line, i) => (
            <span key={i} className="qlfg-line">
              <span className="qlfg-line-text" style={{ animationDelay: `${i * 0.12}s` }}>{line}</span>
            </span>
          ))}
        </h2>
        <div className="qlfg-side">
          <p className="qlfg-desc">{description}</p>
          <button type="button" className="qlfg-cta" onClick={onCtaClick}>{ctaLabel}</button>
        </div>
      </div>

      <div className="qlfg-grid">
        <Card data={card(0)}>
          <div className="qlfg-ghost" aria-hidden="true">
            <i className="qlfg-ghost-h" />
            <i className="qlfg-ghost-l" />
            <div className="qlfg-ghost-row"><i /><i /></div>
          </div>
          <div className="qlfg-panel qlfg-progress">
            <div className="qlfg-progress-info">
              <span>{m.checklistTitle}</span>
              <span className="qlfg-num">{percent}%</span>
            </div>
            <div className="qlfg-track" role="progressbar" aria-label={m.checklistTitle} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
              <div className="qlfg-fill" style={{ width: `${percent}%` }}><span className="qlfg-thumb" /></div>
            </div>
          </div>
        </Card>

        <Card data={card(1)}>
          <div className="qlfg-stack">
            <div className="qlfg-tags">
              {m.tags.map((t) => (
                <span key={t} className="qlfg-tag"><i className="qlfg-tag-dot" />{t}</span>
              ))}
            </div>
            <div className="qlfg-panel qlfg-stat">
              <div className="qlfg-stat-head">
                <span className="qlfg-avatar" aria-hidden="true">D</span>
                <div className="qlfg-stat-name">
                  <b>{m.setupName}</b>
                  <small>{m.setupSub}</small>
                </div>
              </div>
              <div className="qlfg-stat-body">
                <div className="qlfg-big">
                  <span className="qlfg-big-v">{m.statValue}</span>
                  <span className="qlfg-big-l">{m.statLabel}</span>
                </div>
                <div className="qlfg-bars" aria-hidden="true">
                  {m.bars.map((h, i) => (
                    <i key={i} className={i === peak ? "qlfg-bar qlfg-bar-on" : "qlfg-bar"} style={{ height: `${h}%` }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Card>

        <Card data={card(2)}>
          <div className="qlfg-stack">
            <Event e={m.events[0]} offset="left" />
            <div className="qlfg-pill-main">
              <span className="qlfg-pill-v">{m.streak}</span>
              <span className="qlfg-pill-l">{m.streakLabel}</span>
            </div>
            <Event e={m.events[1]} offset="right" />
          </div>
        </Card>
      </div>
    </section>
  );
}

function Card({ data, children }: { data: FeatureGridCard; children: React.ReactNode }) {
  return (
    <article className="qlfg-card">
      <div className="qlfg-card-head">
        <div className="qlfg-label">{data.label}</div>
        <h3 className="qlfg-card-title">{data.title}</h3>
      </div>
      <div className="qlfg-visual">{children}</div>
      <ul className="qlfg-foot">
        {data.bullets.map((b, i) => (
          <li key={i} className="qlfg-check">
            <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
            <span>{b}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function Event({ e, offset }: { e?: { title: string; sub: string; time: string }; offset: "left" | "right" }) {
  if (!e) return null;
  return (
    <div className={`qlfg-event qlfg-${offset}`}>
      <span className="qlfg-event-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
      </span>
      <span className="qlfg-event-text"><b>{e.title}</b><small>{e.sub}</small></span>
      <span className="qlfg-event-time">{e.time}</span>
    </div>
  );
}

export function Demo() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px 0", boxSizing: "border-box" }}>
      <FeatureGrid />
    </div>
  );
}

const CSS = `
.qlfg-root{width:100%;max-width:1180px;margin:0 auto;padding:24px;box-sizing:border-box;font-family:var(--ql-font,Inter,system-ui,sans-serif);color:var(--ql-text,#111110)}
.qlfg-root *,.qlfg-root *::before,.qlfg-root *::after{box-sizing:border-box}
.qlfg-root :where(h2,h3,p,ul,small,b){margin:0;padding:0}
@keyframes qlfgMask{from{transform:translateY(115%) rotate(2deg);opacity:0}to{transform:none;opacity:1}}
@keyframes qlfgUp{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}
@keyframes qlfgPulse{from{box-shadow:0 0 0 0 color-mix(in srgb,var(--ql-text,#111110) 28%,transparent)}to{box-shadow:0 0 0 8px transparent}}
.qlfg-header{display:flex;justify-content:space-between;align-items:flex-start;gap:40px;margin-bottom:36px}
.qlfg-title{flex:1.2;font-family:var(--ql-font-display,var(--ql-font,Inter,sans-serif));font-size:clamp(2rem,4.4vw,3.5rem);font-weight:500;line-height:1.08;letter-spacing:-0.03em}
.qlfg-line{display:block;overflow:hidden;padding-bottom:6px;margin-bottom:-6px}
.qlfg-line-text{display:block;opacity:0;animation:qlfgMask 1.2s cubic-bezier(.16,1,.3,1) forwards;transform-origin:left bottom}
.qlfg-side{flex:1;max-width:380px;display:flex;flex-direction:column;align-items:flex-start;gap:16px;margin-top:8px}
.qlfg-desc,.qlfg-cta,.qlfg-card{opacity:0;animation:qlfgUp 1s cubic-bezier(.22,1,.36,1) forwards}
.qlfg-desc{animation-delay:.25s;font-size:var(--ql-t-14,.875rem);line-height:1.55;color:var(--ql-text-2,#4a4944)}
.qlfg-cta{animation-delay:.35s;min-height:44px;padding:0 24px;border:0;border-radius:var(--ql-r-pill,999px);background:var(--ql-accent,#111110);color:var(--ql-on-accent,#faf9f6);font-size:var(--ql-t-14,.875rem);font-weight:500;font-family:inherit;cursor:pointer;box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09));transition:transform var(--ql-m-press,150ms) ease,opacity var(--ql-m-fast,160ms) ease}
.qlfg-cta:hover{transform:translateY(-1px)}
.qlfg-cta:active{transform:scale(.97)}
.qlfg-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
.qlfg-card:nth-child(1){animation-delay:.45s}.qlfg-card:nth-child(2){animation-delay:.55s}.qlfg-card:nth-child(3){animation-delay:.65s}
.qlfg-card{position:relative;display:flex;flex-direction:column;height:460px;padding:24px 24px 28px;overflow:hidden;border-radius:var(--ql-r-4,24px);background:var(--ql-surface-1,#faf9f6);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09)),0 1px 2px color-mix(in srgb,var(--ql-text,#111110) 6%,transparent)}
.qlfg-card-head{position:relative;z-index:2;margin-bottom:16px}
.qlfg-label{margin-bottom:10px;font-size:var(--ql-t-11,.6875rem);font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--ql-text-3,#6d6b64)}
.qlfg-card-title{font-size:var(--ql-t-20,1.25rem);font-weight:600;line-height:1.25;letter-spacing:-0.02em}
.qlfg-visual{position:relative;flex:1;display:flex;justify-content:center;align-items:center;z-index:1;min-height:0}
.qlfg-foot{position:relative;z-index:2;margin-top:auto;display:flex;flex-direction:column;gap:10px;list-style:none}
.qlfg-check{display:flex;align-items:flex-start;gap:10px;font-size:var(--ql-t-13,.8125rem);line-height:1.4;color:var(--ql-text-2,#4a4944)}
.qlfg-check svg{flex:none;width:14px;height:14px;margin-top:2px;stroke:var(--ql-text,#111110);stroke-width:2.5}
.qlfg-panel{background:var(--ql-surface-2,#eeede8);border-radius:var(--ql-r-3,16px);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09)),0 14px 30px -12px color-mix(in srgb,var(--ql-text,#111110) 22%,transparent)}
.qlfg-num{font-variant-numeric:tabular-nums}
.qlfg-ghost{position:absolute;top:6%;width:190px;height:190px;padding:20px;display:flex;flex-direction:column;gap:12px;border-radius:var(--ql-r-3,16px);background:var(--ql-surface-2,#eeede8);opacity:.7;filter:blur(2px);transform:scale(.95)}
.qlfg-ghost i{display:block;border-radius:6px;background:var(--ql-surface-3,#e5e3dc)}
.qlfg-ghost-h{height:12px;width:70%;margin:0 auto}.qlfg-ghost-l{height:8px;width:90%;margin:0 auto}
.qlfg-ghost-row{display:flex;gap:8px;margin-top:8px}.qlfg-ghost-row i{flex:1;height:70px;border-radius:8px}
.qlfg-progress{position:relative;z-index:3;width:108%;padding:20px 22px}
.qlfg-progress-info{display:flex;justify-content:space-between;margin-bottom:14px;font-size:var(--ql-t-13,.8125rem);font-weight:500}
.qlfg-progress-info span:last-child{color:var(--ql-text-3,#6d6b64)}
.qlfg-track{height:14px;border-radius:7px;background:var(--ql-surface-3,#e5e3dc)}
.qlfg-fill{position:relative;height:100%;border-radius:7px;background:linear-gradient(90deg,color-mix(in srgb,var(--ql-text,#111110) 55%,transparent),var(--ql-text,#111110))}
.qlfg-thumb{position:absolute;right:3px;top:50%;width:8px;height:8px;margin-top:-4px;border-radius:50%;background:var(--ql-surface-1,#faf9f6);animation:qlfgPulse 1.6s infinite}
.qlfg-stack{display:flex;flex-direction:column;align-items:center;gap:14px;width:100%}
.qlfg-tags{display:flex;gap:8px}
.qlfg-tag{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:0 12px;border-radius:var(--ql-r-pill,999px);background:var(--ql-surface-2,#eeede8);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09));font-size:var(--ql-t-12,.75rem);font-weight:500}
.qlfg-tag-dot{width:6px;height:6px;border-radius:50%;background:var(--ql-text-3,#6d6b64)}
.qlfg-stat{width:100%;padding:20px}
.qlfg-stat-head{display:flex;align-items:center;gap:10px;margin-bottom:22px}
.qlfg-avatar{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,var(--ql-text-3,#6d6b64),var(--ql-text,#111110));color:var(--ql-on-accent,#faf9f6);font-size:var(--ql-t-12,.75rem);font-weight:600}
.qlfg-stat-name{display:flex;flex-direction:column;min-width:0}
.qlfg-stat-name b{font-size:var(--ql-t-13,.8125rem);font-weight:500}
.qlfg-stat-name small{font-size:var(--ql-t-11,.6875rem);color:var(--ql-text-3,#6d6b64)}
.qlfg-stat-body{display:flex;justify-content:space-between;align-items:flex-end;gap:12px}
.qlfg-big{display:flex;flex-direction:column;gap:4px}
.qlfg-big-v{font-size:var(--ql-t-28,1.75rem);font-weight:600;line-height:1;letter-spacing:-0.03em;color:var(--ql-up,#0b6e4d);font-variant-numeric:tabular-nums}
.qlfg-big-l{font-size:var(--ql-t-11,.6875rem);color:var(--ql-text-3,#6d6b64)}
.qlfg-bars{display:flex;align-items:flex-end;gap:8px;height:48px}
.qlfg-bar{display:block;width:16px;border-radius:8px;background:color-mix(in srgb,var(--ql-text,#111110) 16%,transparent)}
.qlfg-bar-on{background:var(--ql-text,#111110)}
.qlfg-event{display:flex;align-items:center;gap:12px;width:90%;padding:12px 14px;border-radius:var(--ql-r-2,12px);background:var(--ql-surface-2,#eeede8);box-shadow:var(--ql-ring,0 0 0 1px rgba(17,17,16,.09)),0 12px 24px -12px color-mix(in srgb,var(--ql-text,#111110) 24%,transparent)}
.qlfg-left{transform:translateX(-6%)}.qlfg-right{transform:translateX(6%);width:86%}
.qlfg-event-icon{display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:var(--ql-r-1,8px);background:var(--ql-up-wash,rgba(11,110,77,.1));color:var(--ql-up,#0b6e4d)}
.qlfg-event-icon svg{width:16px;height:16px;stroke:currentColor;stroke-width:2.2}
.qlfg-event-text{display:flex;flex-direction:column;gap:2px;min-width:0}
.qlfg-event-text b{font-size:var(--ql-t-12,.75rem);font-weight:500}
.qlfg-event-text small{font-size:var(--ql-t-11,.6875rem);color:var(--ql-text-3,#6d6b64)}
.qlfg-event-time{margin-left:auto;font-size:var(--ql-t-11,.6875rem);color:var(--ql-text-3,#6d6b64);white-space:nowrap}
.qlfg-pill-main{display:flex;align-items:baseline;justify-content:center;gap:8px;width:90%;padding:14px 16px;border-radius:var(--ql-r-2,12px);background:var(--ql-accent,#111110);color:var(--ql-on-accent,#faf9f6);box-shadow:var(--ql-lift,0 0 0 1px rgba(17,17,16,.1),0 24px 50px -16px rgba(17,17,16,.28))}
.qlfg-pill-v{font-size:var(--ql-t-14,.875rem);font-weight:600}
.qlfg-pill-l{font-size:var(--ql-t-13,.8125rem);opacity:.75}
.qlfg-cta:focus-visible{outline:2px solid var(--ql-focus,#111110);outline-offset:2px}
@media (max-width:1023px){
  .qlfg-grid{grid-template-columns:repeat(2,1fr)}
  .qlfg-card:nth-child(3){grid-column:1/-1}
  .qlfg-header{flex-direction:column;gap:20px}
  .qlfg-side{max-width:none}
}
@media (max-width:640px){
  .qlfg-root{padding:16px}
  .qlfg-grid{grid-template-columns:1fr}
  .qlfg-card:nth-child(3){grid-column:auto}
  .qlfg-card{height:auto;min-height:400px}
  .qlfg-visual{padding:16px 0}
  .qlfg-progress{width:100%}
  .qlfg-left,.qlfg-right{transform:none;width:100%}
}
@media (prefers-reduced-motion:reduce){
  .qlfg-line-text,.qlfg-desc,.qlfg-cta,.qlfg-card{animation:none!important;opacity:1!important;transform:none!important}
  .qlfg-thumb{animation:none!important}
  .qlfg-cta{transition:none}
}
`;
