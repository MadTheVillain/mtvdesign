import type { ComponentType } from "react";

export type Meta = {
  name: string; slug: string; summary: string; category: string; tags: string[];
  origin: "quantlab" | "cue"; from: string; deps: string[]; added: string; themes?: ("light" | "dark")[];
};
export type Piece = {
  kind: "components" | "extras"; meta: Meta; dir: string;
  load: () => Promise<{ default: ComponentType<any>; Demo?: ComponentType<any> }>;
  shots: { light?: string; dark?: string };
  code: () => Promise<string>; prompt: () => Promise<string>;
};

// New folders are picked up by these globs. No other change is needed.
const metas = import.meta.glob("../../{components,extras}/*/meta.json", { eager: true, import: "default" }) as Record<string, Meta>;
const mods = import.meta.glob("../../{components,extras}/*/*.tsx") as Record<string, () => Promise<any>>;
const raws = import.meta.glob("../../{components,extras}/*/*.tsx", { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>;
const prompts = import.meta.glob("../../{components,extras}/*/PROMPT.md", { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>;

const shots = import.meta.glob("../../{components,extras}/*/preview-*.png", { query: "?url", import: "default", eager: true }) as Record<string, string>;

export const CATEGORIES = ["Backgrounds", "Cards", "Charts", "Navigation", "Forms", "Lists", "Feedback", "AI", "Landing", "Motion"];

const rank = (p: Piece) => (p.meta.origin === "quantlab" ? 0 : p.kind === "components" ? 1 : 2);

export const pieces: Piece[] = Object.entries(metas)
  .map(([path, meta]) => {
    const dir = path.replace(/meta\.json$/, "");
    const kind = dir.includes("/extras/") ? "extras" : "components";
    const file = Object.keys(mods).find((p) => p.startsWith(dir) && /\/[A-Z][^/]*\.tsx$/.test(p));
    return {
      kind, meta, dir,
      shots: { light: shots[`${dir}preview-light.png`], dark: shots[`${dir}preview-dark.png`] },
      load: file ? mods[file] : () => Promise.reject(new Error("no component file")),
      code: file ? raws[file] : () => Promise.resolve(""),
      prompt: prompts[dir + "PROMPT.md"] ?? (() => Promise.resolve("")),
    } as Piece;
  })
  // Our own pieces first, then the adapted ones, then the extras.
  .sort((a, b) => rank(a) - rank(b) || a.meta.name.localeCompare(b.meta.name));
