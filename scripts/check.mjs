// The release check for quantlab-ui. Run: npm run check   (add --no-previews while a piece is still being drawn)
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, extname, relative } from "node:path";
import { ROOT, pieceDirs, readJson, componentFile, CATEGORIES, META_FIELDS, CUE_HEADER } from "./lib.mjs";

const noPreviews = process.argv.includes("--no-previews");
const errors = [];
const fail = (where, msg) => errors.push(`${relative(ROOT, where) || "."}: ${msg}`);

// ---- the private word list. Built from parts so this file does not trip itself. ----
const PRIVATE = [
  ["supa", "base"], ["qlb", "-prod"], ["wran", "gler"], ["@/", "lib"], ["process", ".env"], ["qlj", "-prod"],
].map((p) => p.join(""));
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/;
const KEYS = [/\bsk-[A-Za-z0-9_-]{16,}/, /\bAKIA[0-9A-Z]{12,}/, /\bghp_[A-Za-z0-9]{20,}/, /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/, /\b(api[_-]?key|secret|token)\s*[:=]\s*["'][A-Za-z0-9_\-]{12,}["']/i];
const FONT_EXT = new Set([".woff", ".woff2", ".ttf", ".otf", ".eot"]);
const TEXT_EXT = new Set([".ts", ".tsx", ".js", ".mjs", ".css", ".md", ".json", ".html", ".svg", ".txt", ""]);
const SKIP_DIRS = new Set(["node_modules", "dist", ".tmp", ".git"]);
const URL_OK = /^https?:\/\/(www\.w3\.org\/(2000\/svg|1999\/xlink)|cuedesign\.space|opensource\.org)/;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p); else yield p;
  }
}

for (const file of walk(ROOT)) {
  const ext = extname(file).toLowerCase();
  if (FONT_EXT.has(ext)) fail(file, "a font file may not be published");
  if (!TEXT_EXT.has(ext) || file.endsWith("package-lock.json")) continue;
  const text = readFileSync(file, "utf8");
  if (text.includes("\u2014")) fail(file, "has an em dash");
  if (/@font-face/.test(text) && !file.endsWith("check.mjs")) fail(file, "@font-face is not allowed, use the token font stack");
  const self = file.endsWith(join("scripts", "check.mjs"));
  if (!self) {
    for (const w of PRIVATE) if (text.includes(w)) fail(file, `has a private word (${w.slice(0, 2)}...)`);
    if (EMAIL.test(text.replace(/[\w.+-]+@(?:[\w-]+\.)*example(?:\.com)?\b/g, ""))) fail(file, "has an email address");
    for (const re of KEYS) if (re.test(text)) fail(file, "looks like it holds a key or token");
  }
  // Hotlinks: in a piece folder any web address is a failure except svg namespaces. In docs only images are checked.
  const inPiece = /\/(components|extras)\//.test(file);
  if (inPiece && !self) {
    for (const m of text.matchAll(/https?:\/\/[^\s"'`)<>]+/g)) if (!URL_OK.test(m[0])) fail(file, `web address ${m[0].slice(0, 60)}: no hotlinks inside a piece`);
  } else if (!self) {
    for (const m of text.matchAll(/(?:!\[[^\]]*\]\(|<img[^>]+src=["'])(https?:\/\/[^\s"')]+)/g)) fail(file, `hotlinked picture ${m[1].slice(0, 60)}`);
  }
}

// ---- the top-level files ----
for (const f of ["README.md", "LICENSE", "CREDITS.md", "BRAND.md", "AGENTS.md", "package.json", "tokens/tokens.css", "tokens/tokens.json"])
  if (!existsSync(join(ROOT, f))) fail(join(ROOT, f), "missing");

// ---- every piece ----
const slugs = new Set();
for (const { group, slug, dir } of pieceDirs()) {
  const metaPath = join(dir, "meta.json");
  const comp = componentFile(dir);
  if (!comp) fail(dir, "no <Name>.tsx component file");
  // A piece with one fixed theme says so in meta.themes and needs only that preview.
  const themes = existsSync(metaPath) ? (JSON.parse(readFileSync(metaPath, "utf8")).themes ?? ["light", "dark"]) : ["light", "dark"];
  for (const f of ["PROMPT.md", "meta.json", ...(noPreviews ? [] : themes.map((t) => `preview-${t}.png`))])
    if (!existsSync(join(dir, f))) fail(dir, `missing ${f}`);
  if (slugs.has(slug)) fail(dir, "slug already used in the other group");
  slugs.add(slug);
  let meta = null;
  if (existsSync(metaPath)) {
    try { meta = readJson(metaPath); } catch { fail(metaPath, "is not valid JSON"); }
  }
  if (meta) {
    for (const k of META_FIELDS) if (!(k in meta)) fail(metaPath, `missing field ${k}`);
    if (meta.slug !== slug) fail(metaPath, `slug "${meta.slug}" must equal the folder name "${slug}"`);
    if (!CATEGORIES.includes(meta.category)) fail(metaPath, `category "${meta.category}" is not one of ${CATEGORIES.join(", ")}`);
    if (!["quantlab", "cue"].includes(meta.origin)) fail(metaPath, "origin must be quantlab or cue");
    if (!Array.isArray(meta.tags) || !Array.isArray(meta.deps)) fail(metaPath, "tags and deps must be arrays");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.added || "") || Number.isNaN(Date.parse(meta.added))) fail(metaPath, "added must be YYYY-MM-DD");
    if (typeof meta.summary !== "string" || !meta.summary.trim() || /[.!?]\s+\S/.test(meta.summary.trim())) fail(metaPath, "summary must be one sentence");
    if (group === "extras" && meta.origin !== "cue") fail(metaPath, "extras hold Cue pieces: origin must be cue");
  }
  if (comp) {
    const code = readFileSync(join(dir, comp), "utf8");
    const head = code.split("\n").slice(0, 6).join("\n");
    if (meta?.origin === "cue" && !head.includes(CUE_HEADER)) fail(join(dir, comp), `Cue file without its header line "${CUE_HEADER}"`);
    if (meta?.origin === "quantlab") {
      if (/from\s+["'](tailwindcss|@\/)/.test(code) || /className=["'`][^"'`]*\b(flex|grid|p-\d|m-\d|text-(xs|sm|lg))\b/.test(code)) fail(join(dir, comp), "looks like Tailwind or an app import");
      if (!/export\s+default\s/.test(code)) fail(join(dir, comp), "no default export");
      if (!/export\s+(function|const)\s+Demo\b/.test(code)) fail(join(dir, comp), "no named export Demo");
      if (!code.includes("var(--ql-")) fail(join(dir, comp), "does not use the --ql- tokens");
      if (!/prefers-reduced-motion/.test(code)) fail(join(dir, comp), "no prefers-reduced-motion rule");
      for (const m of code.matchAll(/className=["']([^"']+)["']/g)) for (const c of m[1].split(/\s+/)) if (c && !c.startsWith(slug + "-") && !c.includes("{")) fail(join(dir, comp), `class "${c}" must start with "${slug}-"`);
      if (!new RegExp(`["'\`.\\s]${slug}-`).test(code)) fail(join(dir, comp), `class names must start with "${slug}-"`);
    }
  }
  const pr = join(dir, "PROMPT.md");
  if (existsSync(pr) && readFileSync(pr, "utf8").split("\n").length > 120) fail(pr, "longer than 120 lines");
  for (const f of ["preview-light.png", "preview-dark.png"]) {
    const p = join(dir, f);
    if (!existsSync(p)) continue;
    const buf = readFileSync(p);
    if (buf.length < 24 || buf.toString("latin1", 1, 4) !== "PNG") { fail(p, "is not a PNG file"); continue; }
    if (buf.length > 200 * 1024) fail(p, `${Math.round(buf.length / 1024)} KB, over 200 KB`);
    if (buf.readUInt32BE(16) !== 1200 || buf.readUInt32BE(20) !== 800) fail(p, `size ${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}, must be 1200x800`);
  }
}

if (errors.length) {
  console.error(errors.map((e) => "FAIL " + e).join("\n"));
  console.error(`\n${errors.length} problem${errors.length === 1 ? "" : "s"}.`);
  process.exit(1);
}
console.log(`ok: ${pieceDirs().length} pieces, all checks passed`);
