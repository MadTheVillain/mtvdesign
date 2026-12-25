export type LeaderboardEntry = {
  id: string;
  name: string;
  initials: string;
  /** Result in R, for example 12.4 */
  r: number;
  /** Streak in days */
  streak: number;
};

export type LeaderboardStageProps = {
  entries: LeaderboardEntry[];
  currentId?: string;
  title?: string;
};

const css = `
.leaderboard-stage-root { width: 100%; max-width: 640px; box-sizing: border-box; padding: 20px; border-radius: var(--ql-r-4, 24px); background: var(--ql-sheen, none), var(--ql-surface-1, #faf9f6); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); }
.leaderboard-stage-title { margin: 0 0 16px; font: 600 var(--ql-t-16, 1rem) var(--ql-font-display, sans-serif); letter-spacing: -0.015em; }
.leaderboard-stage-podium { display: grid; grid-template-columns: 1fr 1.15fr 1fr; align-items: end; gap: 8px; margin-bottom: 16px; }
.leaderboard-stage-spot { position: relative; display: grid; justify-items: center; align-content: end; gap: 4px; padding: 14px 6px 12px; border-radius: var(--ql-r-3, 16px) var(--ql-r-3, 16px) var(--ql-r-2, 12px) var(--ql-r-2, 12px); background: var(--ql-surface-2, #eeede8); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); min-width: 0; }
.leaderboard-stage-spot[data-rank="1"] { padding-top: 26px; padding-bottom: 18px; background: var(--ql-surface-3, #e5e3dc); box-shadow: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28)); }
.leaderboard-stage-spot[data-rank="3"] { padding-bottom: 8px; }
.leaderboard-stage-spot[data-me="true"] { box-shadow: 0 0 0 2px var(--ql-text, #111110); }
.leaderboard-stage-big { font: 700 var(--ql-t-56, 3.5rem) / 0.9 var(--ql-font-display, sans-serif); letter-spacing: -0.058em; color: var(--ql-text-2, #4a4944); opacity: 0.55; font-variant-numeric: tabular-nums; }
.leaderboard-stage-spot[data-rank="1"] .leaderboard-stage-big { font-size: 4.5rem; color: var(--ql-text, #111110); opacity: 1; }
.leaderboard-stage-mark { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font: 650 var(--ql-t-14, .875rem) var(--ql-font, sans-serif); letter-spacing: 0.02em; }
.leaderboard-stage-spot[data-rank="1"] .leaderboard-stage-mark { width: 56px; height: 56px; font-size: var(--ql-t-16, 1rem); }
.leaderboard-stage-name { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 550 var(--ql-t-13, .8125rem) var(--ql-font, sans-serif); }
.leaderboard-stage-score { font: 600 var(--ql-t-20, 1.25rem) var(--ql-font-display, sans-serif); letter-spacing: -0.03em; font-variant-numeric: tabular-nums; white-space: nowrap; }
.leaderboard-stage-streak { font: 500 var(--ql-t-12, .75rem) var(--ql-font, sans-serif); color: var(--ql-text-2, #4a4944); font-variant-numeric: tabular-nums; white-space: nowrap; }
.leaderboard-stage-list { margin: 0; padding: 0; list-style: none; }
.leaderboard-stage-row { display: grid; grid-template-columns: 32px 36px minmax(0, 1fr) auto; align-items: center; gap: 12px; min-height: 56px; padding: 0 12px; border-top: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); }
.leaderboard-stage-row:first-child { border-top: 0; }
.leaderboard-stage-row[data-me="true"] { border-radius: var(--ql-r-2, 12px); background: var(--ql-surface-3, #e5e3dc); box-shadow: 0 0 0 1px var(--ql-hairline-strong, rgba(17,17,16,.22)); border-top-color: transparent; }
.leaderboard-stage-rank { font: 600 var(--ql-t-14, .875rem) var(--ql-font, sans-serif); color: var(--ql-text-2, #4a4944); font-variant-numeric: tabular-nums; }
.leaderboard-stage-row .leaderboard-stage-mark { width: 36px; height: 36px; font-size: var(--ql-t-12, .75rem); background: var(--ql-surface-3, #e5e3dc); color: var(--ql-text, #111110); }
.leaderboard-stage-row[data-me="true"] .leaderboard-stage-mark { background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); }
.leaderboard-stage-who { display: grid; min-width: 0; }
.leaderboard-stage-who .leaderboard-stage-name { font-size: var(--ql-t-14, .875rem); }
.leaderboard-stage-row .leaderboard-stage-score { font-size: var(--ql-t-16, 1rem); text-align: right; }
.leaderboard-stage-empty { margin: 0; padding: 24px 0; text-align: center; font: 400 var(--ql-t-14, .875rem) var(--ql-font, sans-serif); color: var(--ql-text-3, #6d6b64); }
.leaderboard-stage-stage { display: flex; justify-content: center; padding: 24px 12px; box-sizing: border-box; }
@media (max-width: 480px) {
  .leaderboard-stage-root { padding: 14px; }
  .leaderboard-stage-big { font-size: 2.5rem; }
  .leaderboard-stage-spot[data-rank="1"] .leaderboard-stage-big { font-size: 3.25rem; }
  .leaderboard-stage-score { font-size: var(--ql-t-16, 1rem); }
  .leaderboard-stage-row { gap: 8px; padding: 0 8px; }
}
@media (prefers-reduced-motion: reduce) { .leaderboard-stage-root * { transition: none; animation: none; } }
`;

const fmtR = (r: number) => {
  if (!Number.isFinite(r)) return "n/a";
  const t = Math.abs(r).toFixed(1);
  // Round first, then sign: a value that rounds to 0.0 has no sign.
  if (Number(t) === 0) return "0.0R";
  return `${r < 0 ? "-" : "+"}${t}R`;
};
const fmtStreak = (d: number) => (Number.isFinite(d) ? `${d}-day streak` : "streak n/a");

function Spot({ entry, rank, me }: { entry: LeaderboardEntry; rank: number; me: boolean }) {
  return (
    <li className="leaderboard-stage-spot" data-rank={rank} data-me={me ? "true" : "false"} style={{ listStyle: "none" }}>
      <span className="leaderboard-stage-big" aria-hidden="true">{rank}</span>
      <span className="leaderboard-stage-mark" aria-hidden="true">{entry.initials}</span>
      <span className="leaderboard-stage-name">{entry.name}{me ? " (you)" : ""}</span>
      <span className="leaderboard-stage-score"><span className="leaderboard-stage-visually-hidden" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}>Rank {rank}. </span>{fmtR(entry.r)}</span>
      <span className="leaderboard-stage-streak">{fmtStreak(entry.streak)}</span>
    </li>
  );
}

export default function LeaderboardStage({ entries, currentId, title = "Leaderboard" }: LeaderboardStageProps) {
  const top = entries.slice(0, 3);
  const rest = entries.slice(3);
  // Visual order is 2, 1, 3 so first place stands in the middle and raised.
  const order = [top[1], top[0], top[2]].map((e, i) => (e ? { e, rank: [2, 1, 3][i] } : null));
  return (
    <section className="leaderboard-stage-root" aria-label={title}>
      <style>{css}</style>
      <h3 className="leaderboard-stage-title">{title}</h3>
      {entries.length === 0 ? (
        <p className="leaderboard-stage-empty">Nothing here yet</p>
      ) : (
        <>
          <ol className="leaderboard-stage-podium" style={{ margin: 0, padding: 0 }}>
            {order.map((o, i) =>
              o ? <Spot key={o.e.id} entry={o.e} rank={o.rank} me={o.e.id === currentId} /> : <li key={i} aria-hidden="true" />,
            )}
          </ol>
          {rest.length > 0 ? (
            <ol className="leaderboard-stage-list" start={4}>
              {rest.map((e, i) => (
                <li key={e.id} className="leaderboard-stage-row" data-me={e.id === currentId ? "true" : "false"}>
                  <span className="leaderboard-stage-rank">{i + 4}</span>
                  <span className="leaderboard-stage-mark" aria-hidden="true">{e.initials}</span>
                  <span className="leaderboard-stage-who">
                    <span className="leaderboard-stage-name">{e.name}{e.id === currentId ? " (you)" : ""}</span>
                    <span className="leaderboard-stage-streak">{fmtStreak(e.streak)}</span>
                  </span>
                  <span className="leaderboard-stage-score">{fmtR(e.r)}</span>
                </li>
              ))}
            </ol>
          ) : null}
        </>
      )}
    </section>
  );
}

const demo: LeaderboardEntry[] = [
  { id: "a", name: "Trader 07", initials: "T7", r: 24.6, streak: 41 },
  { id: "b", name: "Quiet Fox", initials: "QF", r: 21.3, streak: 28 },
  { id: "c", name: "Slow Hand", initials: "SH", r: 18.9, streak: 19 },
  { id: "d", name: "Trader 22", initials: "T2", r: 15.2, streak: 12 },
  { id: "e", name: "North Pine", initials: "NP", r: 11.8, streak: 9 },
  { id: "f", name: "Grey Owl", initials: "GO", r: 7.4, streak: 6 },
  { id: "g", name: "Trader 31", initials: "T3", r: -1.6, streak: 2 },
];

export function Demo() {
  return (
    <div className="leaderboard-stage-stage">
      <style>{css}</style>
      <div style={{ width: "min(560px, 100%)" }}><LeaderboardStage entries={demo} currentId="e" /></div>
    </div>
  );
}
