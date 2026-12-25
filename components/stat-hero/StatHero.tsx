import { useEffect, useRef, useState } from "react";

export type StatKpi = { label: string; value: string; note?: string };
export type StatFormat = { prefix?: string; suffix?: string; decimals?: number };
export type StatHeroProps = {
  value: number;
  format?: StatFormat;
  label: string;
  sentence?: string;
  kpis?: StatKpi[];
  tone?: "up" | "down" | "neutral";
  /** Count-up length in ms. */
  duration?: number;
  /** Shows "Could not load" in place of the number. A failed read is not a zero. */
  error?: boolean;
};

const css = `
.stat-hero-root { container-type: inline-size; font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); background-image: var(--ql-sheen, none); padding: 24px 24px 8px; max-width: 880px; width: 100%; box-sizing: border-box; min-width: 0; }
.stat-hero-label { margin: 0; font-size: var(--ql-t-13, .8125rem); font-weight: 500; color: var(--ql-text-2, #4a4944); }
.stat-hero-fig { --fs: clamp(3.75rem, 1.6rem + 10.4cqw, 8rem); display: block; margin: 6px 0 0 -0.04em; padding-bottom: 0.1em; font: 600 min(var(--fs), calc(150cqw / var(--chars, 6))) / 1 var(--ql-font-display, "Inter Tight", ui-sans-serif, system-ui, sans-serif); letter-spacing: -0.058em; font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--ql-text, #111110); }
.stat-hero-fig[data-tone="up"] { color: var(--ql-up, #0b6e4d); }
.stat-hero-fig[data-tone="down"] { color: var(--ql-down, #b3261e); }
.stat-hero-unit { font: 500 0.34em / 1 var(--ql-font-display, sans-serif); letter-spacing: -0.03em; margin-left: 0.12em; color: var(--ql-text-2, #4a4944); }
.stat-hero-pre { font: 500 0.5em / 1 var(--ql-font-display, sans-serif); letter-spacing: -0.03em; margin-right: 0.06em; vertical-align: 0.38em; }
.stat-hero-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.stat-hero-say { margin: 4px 0 0; font-size: clamp(1rem, .86rem + 2cqw, 1.3125rem); line-height: 1.4; color: var(--ql-text-2, #4a4944); max-width: 54ch; letter-spacing: -0.006em; }
.stat-hero-kpis { list-style: none; padding: 0; margin: 24px 0 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0 24px; border-top: 1px solid var(--ql-hairline, rgba(17,17,16,.1)); }
.stat-hero-kpi { display: grid; gap: 2px; padding: 18px 0 16px; min-width: 0; }
.stat-hero-kpi span { font-size: var(--ql-t-13, .8125rem); color: var(--ql-text-2, #4a4944); }
.stat-hero-kpi strong { font: 600 var(--ql-t-28, 1.75rem) / 1.2 var(--ql-font-display, sans-serif); letter-spacing: -0.025em; white-space: nowrap; font-variant-numeric: tabular-nums; }
.stat-hero-kpi small { font-size: var(--ql-t-12, .75rem); color: var(--ql-text-3, #6d6b64); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@container (max-width: 560px) {
  .stat-hero-fig { --fs: clamp(3.25rem, 21cqw, 5.25rem); }
  .stat-hero-say { font-size: .9375rem; }
  .stat-hero-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 20px; }
  .stat-hero-kpi strong { font-size: var(--ql-t-20, 1.25rem); }
}
@media (prefers-reduced-motion: reduce) { .stat-hero-root * { transition: none; animation: none; } }
`;

const reduced = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Format a number. Never returns "-0". */
export function formatStat(n: number, f: StatFormat = {}, signed = false): { text: string; sign: string; pre: string; unit: string } {
  const d = Math.max(0, Math.min(6, f.decimals ?? 0));
  const safe = Number.isFinite(n) ? n : 0;
  const body = Math.abs(safe).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const isZero = Number(body.replace(/,/g, "")) === 0;
  const sign = isZero ? "" : safe < 0 ? "-" : signed ? "+" : "";
  return { text: body, sign, pre: f.prefix ?? "", unit: f.suffix ?? "" };
}

export default function StatHero({ value, format, label, sentence, kpis, tone = "neutral", duration = 900, error = false }: StatHeroProps) {
  const invalid = !Number.isFinite(value);
  const target = Number.isFinite(value) ? value : 0;
  const [shown, setShown] = useState<number>(() => (reduced() ? target : 0));
  const current = useRef(shown);
  current.current = shown;

  useEffect(() => {
    if (reduced() || duration <= 0) { setShown(target); return; }
    const from = current.current;
    if (from === target) return;
    let raf = 0;
    let t0 = 0;
    let live = true;
    const tick = (now: number) => {
      if (!live) return;
      if (!t0) t0 = now;
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 4);
      setShown(p >= 1 ? target : from + (target - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { live = false; cancelAnimationFrame(raf); };
  }, [target, duration]);

  const signed = tone !== "neutral";
  const end = formatStat(target, format, signed);
  const now = formatStat(shown, format, signed);
  const chars = (end.sign + end.pre + end.text + end.unit).length + (end.unit ? 1 : 0);
  const style = { "--chars": Math.max(3, chars) } as React.CSSProperties;

  if (error) {
    return (
      <section className="stat-hero-root" aria-label={label}>
        <style>{css}</style>
        <p className="stat-hero-label">{label}</p>
        <p className="stat-hero-say" role="alert" style={{ margin: "12px 0 24px" }}>Could not load</p>
      </section>
    );
  }

  return (
    <section className="stat-hero-root" aria-label={label}>
      <style>{css}</style>
      <p className="stat-hero-label">{label}</p>
      <h2 className="stat-hero-fig" data-tone={invalid ? "neutral" : tone} style={{ ...style, margin: "6px 0 0 -0.04em" }}>
        {invalid ? "n/a" : (
          <>
            <span className="stat-hero-sr">{end.sign}{end.pre}{end.text}{end.unit}</span>
            <span aria-hidden="true">
              {now.sign}{now.pre && <span className="stat-hero-pre">{now.pre}</span>}
              {now.text}
              {now.unit && <span className="stat-hero-unit">{now.unit}</span>}
            </span>
          </>
        )}
      </h2>
      {sentence && <p className="stat-hero-say">{sentence}</p>}
      {kpis && kpis.length > 0 && (
        <ul className="stat-hero-kpis">
          {kpis.map((k) => (
            <li className="stat-hero-kpi" key={k.label}>
              <span>{k.label}</span>
              <strong>{k.value}</strong>
              {k.note && <small>{k.note}</small>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Demo() {
  return (
    <StatHero
      value={12.4}
      format={{ suffix: "R", decimals: 1 }}
      tone="up"
      label="Net result, last 30 days"
      sentence="You kept to your plan on 19 of 24 trading days and finished the month ahead."
      kpis={[
        { label: "Win rate", value: "58%", note: "14 of 24 days" },
        { label: "Average day", value: "+0.5R", note: "median +0.4R" },
        { label: "Best day", value: "+3.1R", note: "Tue 9 Dec" },
        { label: "Worst day", value: "-1.8R", note: "Mon 1 Dec" },
      ]}
    />
  );
}
