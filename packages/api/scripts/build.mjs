// Builds the published files of the `exammaker` package into dist/:
//   exammaker.js      one ES module with every dependency inlined (generators, catalogs, ICU formatter), minified;
//                     the same file is served on GitHub Pages under /api/v1/
//   exammaker.js.map  its source map
//   exammaker.d.ts    the types, with the workspace packages' types inlined
// and copies the licence files next to package.json so npm includes them.
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { generateDtsBundle } from "dts-bundle-generator";

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(pkgDir, "..", "..");
const dist = join(pkgDir, "dist");
const pkg = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8"));

// The version in the code must match package.json: it is what VERSION reports.
const src = readFileSync(join(pkgDir, "src", "index.ts"), "utf8");
const declared = /export const VERSION = "([^"]+)"/.exec(src)?.[1];
if (declared !== pkg.version) throw new Error(`src/index.ts says VERSION = "${declared}" but package.json says "${pkg.version}"`);

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const banner = `/*! exammaker ${pkg.version} | code: MIT, exercise content: CC BY-SA 4.0 | https://github.com/Volatuz/ExerciseMaker */`;

await build({
  entryPoints: [join(pkgDir, "src", "index.ts")],
  outfile: join(dist, "exammaker.js"),
  bundle: true,
  format: "esm",
  platform: "neutral",
  mainFields: ["module", "main"],
  target: "es2020",
  minify: true,
  sourcemap: true,
  legalComments: "none",
  banner: { js: banner },
  logLevel: "warning",
});

const [types] = generateDtsBundle(
  [
    {
      filePath: join(pkgDir, "src", "index.ts"),
      libraries: { inlinedLibraries: ["@exammaker/core", "@exammaker/curriculum", "@exammaker/figures", "@exammaker/i18n", "@exammaker/kit-math", "@exammaker/pack-math-basics", "@exammaker/registry", "@exammaker/render-web"] },
      output: { noBanner: true, exportReferencedTypes: false },
      noCheck: true,
    },
  ],
  { preferredConfigPath: join(pkgDir, "tsconfig.json") },
);
writeFileSync(join(dist, "exammaker.d.ts"), `${banner}\n${types}`);

for (const f of ["LICENSE", "LICENSE-CONTENT.md"]) copyFileSync(join(root, f), join(pkgDir, f));

const kb = (f) => `${(statSync(join(dist, f)).size / 1024).toFixed(0)} KB`;
console.log(`exammaker ${pkg.version}: dist/exammaker.js ${kb("exammaker.js")}, dist/exammaker.d.ts ${kb("exammaker.d.ts")}`);
