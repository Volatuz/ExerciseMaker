// Print a few rendered instances of the given generators, for eyeballing wording and distractors.
//   pnpm exec tsx packs/math-basics/test/peek.ts <id-prefix> [count] [lang] [format]
import { answerItems, generate, levelsOf, packLocales } from "@exammaker/core";
import type { ResponseFormat } from "@exammaker/core";
import { Catalog } from "@exammaker/i18n";
import { pack } from "../src/index.js";

const [prefix = "", count = "2", lang = "en", format] = process.argv.slice(2);
const cat = new Catalog("en");
for (const [l, m] of Object.entries(packLocales(pack))) cat.register(l, m);
for (const def of pack.generators.filter((g) => g.id.startsWith(prefix) && (!format || g.formats.includes(format as ResponseFormat)))) {
  for (const level of levelsOf(def))
    for (let i = 0; i < Number(count); i++) {
      const inst = generate(def, { seed: `peek${i}`, level, format: format as ResponseFormat | undefined });
      const a = inst.answer;
      const shown = answerItems(a).map((x, k) => `${a.kind === "select" && a.options[k]!.correct ? "*" : ""}${cat.display(x, lang)}`);
      const key = a.kind === "order" ? ` order=${a.order.join(",")}` : a.kind === "match" ? ` pairs=${a.pairs.join(",")}` : "";
      const opts = [`${a.kind}: ${shown.join(" ; ")}${key}`, ...inst.distractors.map((d) => `${cat.display(d, lang)} [${d.errorType}]`)];
      console.log(`${def.id} L${level} ${inst.format}: ${cat.t(inst.prompt, lang)}  ${inst.math ?? ""}\n   ${opts.join(" | ")}\n   ${inst.solution.map((s) => `${cat.t(s.message, lang)} ${s.math ?? ""}`).join("\n   ")}`);
    }
}
