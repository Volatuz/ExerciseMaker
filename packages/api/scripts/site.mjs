// Assembles what GitHub Pages serves under /api/v1/: the built module, its source map and types (from dist/,
// run the build first) plus the example page.
//
//   node packages/api/scripts/site.mjs <out-dir>
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(process.argv[2] ?? "api-site");
const files = ["exammaker.js", "exammaker.js.map", "exammaker.d.ts"];
for (const f of files) if (!existsSync(join(pkgDir, "dist", f))) throw new Error(`Missing dist/${f}: run "pnpm api:build" first`);
mkdirSync(out, { recursive: true });
for (const f of files) copyFileSync(join(pkgDir, "dist", f), join(out, f));
copyFileSync(join(pkgDir, "site", "index.html"), join(out, "index.html"));
console.log(`API site in ${out}: ${[...files, "index.html"].join(", ")}`);
