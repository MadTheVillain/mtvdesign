import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

export const ROOT = new URL("../", import.meta.url).pathname;
export const GROUPS = ["components", "extras"];
export const CATEGORIES = ["Backgrounds", "Cards", "Charts", "Navigation", "Forms", "Lists", "Feedback", "AI", "Landing", "Motion"];
export const META_FIELDS = ["name", "slug", "summary", "category", "tags", "origin", "from", "deps", "added"];
export const CUE_HEADER = "Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue";

/** Every piece folder: [{ group, slug, dir }] */
export function pieceDirs() {
  const out = [];
  for (const group of GROUPS) {
    const base = join(ROOT, group);
    if (!existsSync(base)) continue;
    for (const slug of readdirSync(base).sort()) {
      const dir = join(base, slug);
      if (statSync(dir).isDirectory()) out.push({ group, slug, dir });
    }
  }
  return out;
}
export const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
/** The main component file of a piece folder: the one file starting with a capital letter. */
export function componentFile(dir) {
  return readdirSync(dir).find((f) => /^[A-Z][A-Za-z0-9]*\.tsx$/.test(f));
}
