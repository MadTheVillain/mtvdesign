import { Component, Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from "react";
import { CATEGORIES, pieces, type Piece } from "./registry";

type Theme = "light" | "dark";
const initialTheme = (): Theme => {
  const q = new URLSearchParams(location.hash.split("?")[1] || "").get("theme");
  if (q === "dark" || q === "light") return q;
  return localStorage.getItem("ql-theme") === "dark" ? "dark" : "light";
};

class Boundary extends Component<{ children: ReactNode }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(e: Error) { return { err: e.message }; }
  render() { return this.state.err ? <p className="g-err" role="alert">Could not draw this piece: {this.state.err}</p> : this.props.children; }
}

const cache = new Map<string, any>();
function Live({ piece }: { piece: Piece }) {
  const key = piece.dir;
  if (!cache.has(key)) cache.set(key, lazy(async () => {
    const m = await piece.load();
    const Demo = m.Demo ?? m.default;
    return { default: Demo as any };
  }));
  const C = cache.get(key);
  return <Boundary><Suspense fallback={<p className="g-sub">Loading</p>}><C /></Suspense></Boundary>;
}

function CopyBtn({ label, get }: { label: string; get: () => Promise<string> }) {
  const [state, set] = useState<"idle" | "done" | "fail">("idle");
  return (
    <button className="g-btn" onClick={async () => {
      try { await navigator.clipboard.writeText(await get()); set("done"); } catch { set("fail"); }
      setTimeout(() => set("idle"), 1600);
    }}>{state === "done" ? "Copied" : state === "fail" ? "Could not copy" : label}</button>
  );
}

const href = (view: "piece" | "demo", p: Piece, theme: Theme) => `#/${view}/${p.kind}/${p.meta.slug}?theme=${theme}`;
const originOf = (p: Piece) => (p.meta.origin === "cue" ? "from Cue" : "quantlab");

function Card({ piece, theme }: { piece: Piece; theme: Theme }) {
  const m = piece.meta;
  const shot = piece.shots[theme] ?? piece.shots.dark ?? piece.shots.light;
  return (
    <a className="g-card" href={href("piece", piece, theme)}>
      {shot ? <img className="g-shot" src={shot} width={1200} height={800} alt="" loading="lazy" /> : <span className="g-shot" />}
      <span className="g-card-text">
        <span className="g-card-name">{m.name}<span className="g-tag">{originOf(piece)}</span></span>
        <span className="g-sub">{m.summary}</span>
      </span>
    </a>
  );
}

// The live piece runs in its own frame, so one that scrolls or fills the screen behaves as it would on a page.
function Detail({ piece, theme, onTheme }: { piece: Piece; theme: Theme; onTheme: () => void }) {
  const m = piece.meta;
  useEffect(() => { scrollTo(0, 0); }, [piece]);
  return (
    <div className="g-page">
      <header className="g-top">
        <a className="g-btn" href="#/">All pieces</a>
        <button className="g-btn" aria-pressed={theme === "dark"} onClick={onTheme}>{theme === "dark" ? "Dark" : "Light"}</button>
      </header>
      <h1 className="g-title">{m.name}</h1>
      <p className="g-lead">{m.summary}</p>
      <iframe key={`${piece.dir}${theme}`} className="g-frame" title={`${m.name}, live`} src={href("demo", piece, theme)} allow="microphone 'none'; camera 'none'" />
      <div className="g-actions">
        <CopyBtn label="Copy code" get={piece.code} />
        <CopyBtn label="Copy prompt" get={piece.prompt} />
        <a className="g-btn" href={href("demo", piece, theme)} target="_blank" rel="noreferrer">Full screen</a>
      </div>
      <p className="g-sub">{originOf(piece)} · {m.category}{m.deps.length ? ` · needs ${m.deps.join(", ")}` : ""} · {piece.kind}/{m.slug}</p>
    </div>
  );
}

function DemoOnly({ kind, slug, theme }: { kind: string; slug: string; theme: Theme }) {
  const piece = pieces.find((p) => p.kind === kind && p.meta.slug === slug);
  useEffect(() => { document.body.dataset.demo = "1"; return () => { delete document.body.dataset.demo; }; }, []);
  if (!piece) return <p className="g-err">No piece called {slug}.</p>;
  return <div className="g-solo" data-theme={theme} data-ready="1"><Live piece={piece} /></div>;
}

export function App() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [by, setBy] = useState<"all" | "quantlab" | "cue">("all");
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const f = () => { setHash(location.hash); const t = new URLSearchParams(location.hash.split("?")[1] || "").get("theme"); if (t === "dark" || t === "light") setTheme(t); }; addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("ql-theme", theme); }, [theme]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return pieces.filter((p) => (by === "all" || p.meta.origin === by) && (cat === "All" || p.meta.category === cat) &&
      (!s || [p.meta.name, p.meta.summary, p.meta.category, ...p.meta.tags].join(" ").toLowerCase().includes(s)));
  }, [q, cat, by]);

  const solo = hash.match(/^#\/demo\/(components|extras)\/([\w-]+)/);
  if (solo) return <DemoOnly kind={solo[1]} slug={solo[2]} theme={theme} />;

  const one = hash.match(/^#\/piece\/(components|extras)\/([\w-]+)/);
  const open = one && pieces.find((p) => p.kind === one[1] && p.meta.slug === one[2]);
  if (open) return <Detail piece={open} theme={theme} onTheme={() => setTheme(theme === "dark" ? "light" : "dark")} />;

  const counts = (c: string) => pieces.filter((p) => (by === "all" || p.meta.origin === by) && (c === "All" || p.meta.category === c)).length;
  return (
    <div className="g-page">
      <header className="g-top">
        <div className="g-brand"><span className="g-word">quantlab</span><span className="g-sub">ui · {pieces.length} pieces</span></div>
        <div className="g-controls">
          <input className="g-search" type="search" placeholder="Search pieces" aria-label="Search pieces" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="g-btn" aria-pressed={theme === "dark"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? "Dark" : "Light"}</button>
        </div>
      </header>
      <div className="g-cats" role="group" aria-label="Made by">
        {([["all", "Everything"], ["quantlab", "Made by us"], ["cue", "From Cue"]] as const).map(([k, label]) => (
          <button key={k} className="g-chip" aria-pressed={by === k} onClick={() => { setBy(k); setCat("All"); }}>{label}</button>
        ))}
      </div>
      <nav className="g-cats" aria-label="Categories">
        {["All", ...CATEGORIES].filter((c) => c === "All" || counts(c) > 0).map((c) => (
          <button key={c} className="g-chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c} <small>{counts(c)}</small></button>
        ))}
      </nav>
      {pieces.length === 0 ? <p className="g-sub g-empty">No pieces yet. Add one with <code>npm run new -- my-piece</code>.</p>
        : shown.length === 0 ? <p className="g-sub g-empty">Nothing matches "{q}".</p>
        : <main className="g-grid">{shown.map((p) => <Card key={p.dir} piece={p} theme={theme} />)}</main>}
    </div>
  );
}
