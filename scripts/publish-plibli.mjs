// Usage: node scripts/publish-plibli.mjs <outDir>
// Builds the plibli.com site (root-based copy of games/) into <outDir>. Does not run the generator;
// run "npm run build:games" first if the data changed.
import { rm, mkdir } from "node:fs/promises";
import path from "node:path";
import { publishRoot, readConfig } from "./plibli-site.mjs";

const root = process.cwd();
const out = path.resolve(process.argv[2] || "dist-plibli");
const { domain } = await readConfig(root);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const n = await publishRoot(root, out, domain);
console.log("Wrote " + n + " files for https://" + domain + "/ into " + out);
