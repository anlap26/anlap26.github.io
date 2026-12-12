// Usage: node scripts/check-plibli.mjs <outDir>  - every root-relative link/src in the output must exist, no /games/ or github.io leftovers.
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
const out = path.resolve(process.argv[2] || "dist-plibli");
async function* walk(d) { for (const e of await readdir(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) yield* walk(f); else yield f; } }
const exists = async (p) => { try { return (await stat(p)).isFile(); } catch { return false; } };
let bad = 0, links = 0, pages = 0;
for await (const file of walk(out)) {
  if (!/\.(html|xml|js|css|webmanifest)$/.test(file)) continue;
  const text = await readFile(file, "utf8");
  if (file.endsWith(".html")) pages++;
  const leftovers = text.match(/anlap26\.github\.io(?!\/scores\/)/g);
  if (leftovers) { bad++; console.log("LEFTOVER", path.relative(out, file), leftovers.slice(0, 3).join(" ")); }
  if (!file.endsWith(".html") && !file.endsWith(".webmanifest")) continue;
  for (const m of text.matchAll(/(?:href|src|action|start_url)=?["':]*\s*"?(\/[^"'\s#?<>)]*)/g)) {
    let p = m[1]; if (p.startsWith("//")) continue; links++;
    const target = p.endsWith("/") ? p + "index.html" : p;
    if (!(await exists(path.join(out, target))) && !(await exists(path.join(out, p, "index.html")))) { bad++; console.log("MISSING", path.relative(out, file), p); }
  }
}
console.log("pages " + pages + ", links " + links + ", problems " + bad);
process.exit(bad ? 1 : 0);
