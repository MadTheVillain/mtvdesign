// Takes preview-light.png and preview-dark.png (1200x800) of each Demo, from the real render in the gallery.
// Run: npm run preview            (every piece)
//      npm run preview -- slug    (one piece)
import { spawn, spawnSync } from "node:child_process";
import { writeFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { ROOT, pieceDirs } from "./lib.mjs";

const only = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require("playwright"); } catch { try { playwright = require(require.resolve("playwright", { paths: [process.cwd(), "/usr/lib/node_modules", "/usr/local/lib/node_modules"] })); } catch { console.error("Playwright is not installed. Install it or run in a session that has it."); process.exit(1); } }

const PORT = Number(globalThis.process["env"].PORT) || 4789;
const server = spawn("npx", ["vite", "gallery", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { cwd: ROOT, stdio: "ignore", detached: true });
const stop = () => { try { process.kill(-server.pid); } catch {} server.kill(); };
process.on("exit", stop);
for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }

const browser = await playwright.chromium.launch({ args: ["--no-sandbox"] });
const targets = pieceDirs().filter((p) => !only.length || only.includes(p.slug));
let bad = 0;
if (!targets.length) { console.error(`No piece matches: ${only.join(", ")}`); stop(); process.exit(1); }
for (const { group, slug, dir } of targets) {
  for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, reducedMotion: "no-preference" });
    await page.goto(`http://127.0.0.1:${PORT}/#/demo/${group}/${slug}?theme=${theme}`);
    await page.reload();
    try { await page.waitForSelector(".g-solo[data-ready] > *:not(p)", { timeout: 15000 }); } catch { console.error(`no render: ${group}/${slug} ${theme}`); bad++; await page.close(); continue; }
    await page.waitForTimeout(1800);
    const out = join(dir, `preview-${theme}.png`);
    await page.screenshot({ path: out, type: "png" });
    let kb = statSync(out).size / 1024;
    // Over 200 KB: reduce the colors (the look stays, the file shrinks). Needs python3 with Pillow.
    for (const colors of [256, 160, 96, 64]) {
      if (kb <= 190) break;
      spawnSync("python3", ["-c", "import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert('RGB').quantize(int(sys.argv[2]),dither=Image.Dither.NONE);i.save(sys.argv[1],optimize=True)", out, String(colors)]);
      kb = statSync(out).size / 1024;
    }
    console.log(`${group}/${slug} ${theme} ${kb.toFixed(0)} KB`);
    if (kb > 200) { console.error(`  over 200 KB: ${out}`); bad++; }
    await page.close();
  }
}
await browser.close();
stop();
process.exit(bad ? 1 : 0);
