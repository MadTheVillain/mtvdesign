// Writes tokens/tokens.json from tokens/tokens.css. Run: node scripts/tokens.mjs
import { readFileSync, writeFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const css = readFileSync(new URL("tokens/tokens.css", root), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const out = { light: {}, dark: {}, shared: {} };
for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
  const s = sel.trim();
  const key = s === ":root" ? "shared" : s.includes('"dark"') ? "dark" : "light";
  for (const m of body.matchAll(/(--ql-[\w-]+):\s*([^;]+);/g)) out[key][m[1]] = m[2].trim();
}
writeFileSync(new URL("tokens/tokens.json", root), JSON.stringify(out, null, 2) + "\n");
console.log("tokens.json", Object.keys(out.light).length, Object.keys(out.dark).length, Object.keys(out.shared).length);
