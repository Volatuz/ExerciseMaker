// Translation coverage per language, against English (the source text and the fallback).
//
//   pnpm i18n:coverage              Markdown table: one row per catalog, one column per language
//   pnpm i18n:coverage --missing es  also list the keys es does not translate yet
//
// Catalogs are found automatically: every packs/*/locales and packages/*/locales folder with an en.json.
// Only English must be complete; other languages may be partial (missing text shows in English).
// This report never fails: validity of what is translated is checked by `pnpm test`.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { translationCoverage } from "../packages/i18n/src/index.js";

type Messages = Record<string, string>;
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const missingFor = process.argv.includes("--missing") ? process.argv[process.argv.indexOf("--missing") + 1] : undefined;

const catalogs: { name: string; locales: Record<string, Messages> }[] = [];
for (const group of ["packs", "packages"]) {
  for (const dir of readdirSync(join(root, group)).sort()) {
    const folder = join(root, group, dir, "locales");
    if (!existsSync(join(folder, "en.json"))) continue;
    const locales: Record<string, Messages> = {};
    for (const f of readdirSync(folder).filter((f) => f.endsWith(".json")).sort()) locales[basename(f, ".json")] = JSON.parse(readFileSync(join(folder, f), "utf8"));
    catalogs.push({ name: `${group}/${dir}`, locales });
  }
}

const languages = [...new Set(catalogs.flatMap((c) => Object.keys(c.locales)))].filter((l) => l !== "en").sort();
const pct = (n: number, d: number) => (d === 0 ? "100%" : `${Math.floor((100 * n) / d)}%`);
const totals = Object.fromEntries(languages.map((l) => [l, { translated: 0, total: 0 }]));

const rows: string[] = [];
for (const c of catalogs) {
  const en = c.locales.en!;
  const cells = languages.map((l) => {
    const cov = translationCoverage(en, c.locales[l] ?? {});
    totals[l]!.translated += cov.translated;
    totals[l]!.total += cov.total;
    return `${pct(cov.translated, cov.total)} (${cov.translated}/${cov.total})`;
  });
  rows.push(`| ${c.name} | ${cells.join(" | ")} |`);
}

console.log("### Translation coverage\n");
console.log("English is the source and is always complete. Text a language lacks is shown in English.\n");
console.log(`| Catalog | ${languages.join(" | ")} |`);
console.log(`| --- | ${languages.map(() => "---").join(" | ")} |`);
for (const r of rows) console.log(r);
console.log(`| **All** | ${languages.map((l) => `**${pct(totals[l]!.translated, totals[l]!.total)}**`).join(" | ")} |`);

if (missingFor) {
  console.log(`\n#### Not yet translated into ${missingFor}\n`);
  let any = false;
  for (const c of catalogs) {
    const { missing } = translationCoverage(c.locales.en!, c.locales[missingFor] ?? {});
    for (const k of missing) {
      console.log(`- ${c.name}: \`${k}\``);
      any = true;
    }
  }
  if (!any) console.log("Nothing: every key is translated.");
}
