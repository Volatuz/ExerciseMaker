// Print the current fingerprint of every exercise as JSON: the values test/fingerprints.json holds once it is up
// to date (pack.test.ts). Used by scripts/changed-generators.mjs, which must not trust a stale committed file.
//   pnpm exec tsx packs/math-basics/test/print-fingerprints.ts
import { Catalog } from "@exammaker/i18n";
import { packFingerprints } from "@exammaker/verify";
import { pack } from "../src/index.js";

const catalog = new Catalog("en");
for (const [loc, msgs] of Object.entries(pack.locales)) catalog.register(loc, msgs);
process.stdout.write(`${JSON.stringify(packFingerprints(pack, catalog, Object.keys(pack.locales)), null, 2)}\n`);
