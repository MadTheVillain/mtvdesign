// Makes a new piece folder from a template. Run: npm run new -- my-piece "My piece" [Category] [components|extras]
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, CATEGORIES } from "./lib.mjs";

const [slug, nameArg, category = "Cards", group = "components"] = process.argv.slice(2);
if (!slug || !/^[a-z][a-z0-9-]*$/.test(slug)) { console.error('Usage: npm run new -- my-piece "My piece" [Category] [components|extras]\nSlug: lowercase letters, digits and dashes.'); process.exit(1); }
if (!CATEGORIES.includes(category)) { console.error(`Category must be one of: ${CATEGORIES.join(", ")}`); process.exit(1); }
if (!["components", "extras"].includes(group)) { console.error("Group must be components or extras"); process.exit(1); }
const dir = join(ROOT, group, slug);
if (existsSync(dir)) { console.error(`${group}/${slug} already exists.`); process.exit(1); }
const name = nameArg || slug.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const Pascal = name.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
mkdirSync(dir, { recursive: true });

writeFileSync(join(dir, "meta.json"), JSON.stringify({ name, slug, summary: "One sentence about what it is.", category, tags: [], origin: group === "extras" ? "cue" : "quantlab", from: group === "extras" ? slug : "where we use it", deps: [], added: new Date().toISOString().slice(0, 10) }, null, 2) + "\n");

writeFileSync(join(dir, `${Pascal}.tsx`), `${group === "extras" ? "// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue\n" : ""}import { useId } from "react";

export type ${Pascal}Props = {
  title?: string;
  onAction?: () => void;
};

const css = \`
.${slug}-root { font-family: var(--ql-font, ui-sans-serif, system-ui, sans-serif); color: var(--ql-text, #111110); background: var(--ql-surface-1, #faf9f6); border-radius: var(--ql-r-4, 24px); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09)); padding: 20px; max-width: 100%; }
.${slug}-btn { min-height: 44px; padding: 0 18px; border: 0; border-radius: var(--ql-r-pill, 999px); background: var(--ql-accent, #111110); color: var(--ql-on-accent, #faf9f6); font: 550 var(--ql-t-14, .875rem) var(--ql-font, sans-serif); cursor: pointer; transition: scale var(--ql-m-press, 150ms) ease-out; }
.${slug}-btn:active { scale: 0.97; }
.${slug}-btn:focus-visible { outline: 2px solid var(--ql-focus, #3b5bdb); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .${slug}-btn { transition: none; } .${slug}-btn:active { scale: 1; } }
\`;

export default function ${Pascal}({ title = "${name}", onAction }: ${Pascal}Props) {
  const id = useId();
  return (
    <section className="${slug}-root" aria-labelledby={id}>
      <style>{css}</style>
      <h3 id={id} style={{ margin: "0 0 12px", font: "600 var(--ql-t-16, 1rem) var(--ql-font-display, sans-serif)" }}>{title}</h3>
      <button type="button" className="${slug}-btn" onClick={onAction}>Go</button>
    </section>
  );
}

export function Demo() {
  return <${Pascal} />;
}
`);

writeFileSync(join(dir, "PROMPT.md"), `# ${name}

## What it is
Describe the piece in two sentences.

## When to use it
- 

## When not to use it
- 

## Where the file is
\`${group}/${slug}/${Pascal}.tsx\`. Copy that one file. Tokens are in \`tokens/tokens.css\`.

## Props
| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| title | string | "${name}" | The heading |
| onAction | () => void | none | Called on press |

## Exact values
- Radius: var(--ql-r-4) 24px. Press scale 0.97 in var(--ql-m-press) 150ms.

## States
Default, hover, focus-visible (2px ring), active, disabled, reduced motion.

## Rules to rebuild it in another stack
- Colors, radii, type sizes and motion come from the --ql- tokens, always with a fallback.
- Touch targets are 44 px. Keyboard works. Reduced motion stands still.
`);
console.log(`Made ${group}/${slug}. Next: edit it, then npm run preview -- ${slug}, npm run index, npm run check.`);
