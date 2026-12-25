// Writes registry.json and the picture grid in README.md (between the grid markers). Run: npm run index
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, pieceDirs, readJson, componentFile, CATEGORIES } from "./lib.mjs";

const pieces = pieceDirs().filter((p) => existsSync(join(p.dir, "meta.json"))).map((p) => {
  const meta = readJson(join(p.dir, "meta.json"));
  return { ...meta, group: p.group, path: `${p.group}/${p.slug}`, file: `${p.group}/${p.slug}/${componentFile(p.dir) ?? ""}`, hasPreview: existsSync(join(p.dir, "preview-light.png")) };
});
writeFileSync(join(ROOT, "registry.json"), JSON.stringify({ count: pieces.length, categories: CATEGORIES, pieces }, null, 2) + "\n");

const esc = (s) => s.replace(/\|/g, "\\|");
let grid = "";
for (const cat of CATEGORIES) {
  const inCat = pieces.filter((p) => p.category === cat);
  if (!inCat.length) continue;
  grid += `\n### ${cat}\n\n<table>\n`;
  for (let i = 0; i < inCat.length; i += 3) {
    grid += "<tr>\n";
    for (const p of inCat.slice(i, i + 3)) {
      const img = p.hasPreview ? `<img src="${p.path}/preview-light.png" width="300" alt="${esc(p.name)}" />` : "";
      grid += `<td valign="top" width="33%">${img}<br /><b><a href="${p.path}">${esc(p.name)}</a></b>${p.origin === "cue" ? " (Cue)" : ""}<br /><sub>${esc(p.summary)}</sub></td>\n`;
    }
    grid += "</tr>\n";
  }
  grid += "</table>\n";
}
const readme = join(ROOT, "README.md");
const text = readFileSync(readme, "utf8");
const A = "<!-- grid:start -->", B = "<!-- grid:end -->";
if (!text.includes(A) || !text.includes(B)) { console.error("README.md has no grid markers"); process.exit(1); }
const next = text.slice(0, text.indexOf(A) + A.length) + "\n" + (grid || "\nNo pieces yet.\n") + text.slice(text.indexOf(B));
if (next !== text) writeFileSync(readme, next);
console.log(`registry.json: ${pieces.length} pieces`);
