// Print the current fingerprints of a pack as JSON: the values <pack>/test/fingerprints.json holds once it is up to
// date (that pack's pack.test.ts). Used by scripts/changed-generators.mjs, which must not trust a stale committed file.
//   pnpm exec tsx scripts/print-fingerprints.ts packs/math-basics
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { packLocales, type Pack } from "../packages/core/src/index.js";
import { Catalog } from "../packages/i18n/src/index.js";
import { packFingerprints } from "../packages/verify/src/index.js";

const dir = process.argv[2];
if (!dir) throw new Error("usage: tsx scripts/print-fingerprints.ts packs/<pack>");
const { pack } = (await import(pathToFileURL(resolve(dir, "src/index.ts")).href)) as { pack: Pack };
const locales = packLocales(pack);
const catalog = new Catalog("en");
for (const [loc, msgs] of Object.entries(locales)) catalog.register(loc, msgs);
process.stdout.write(`${JSON.stringify(packFingerprints(pack, catalog, Object.keys(locales)), null, 2)}\n`);
