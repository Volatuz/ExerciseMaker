// Print a few rendered instances of the given generators, for eyeballing wording and distractors.
//   pnpm exec tsx packs/math-basics/test/peek.ts <id-prefix> [count] [lang]
import { generate, LEVELS } from "@exammaker/core";
import { Catalog } from "@exammaker/i18n";
import { pack } from "../src/index.js";

const [prefix = "", count = "2", lang = "en"] = process.argv.slice(2);
const cat = new Catalog("en");
for (const [l, m] of Object.entries(pack.locales)) cat.register(l, m);
for (const def of pack.generators.filter((g) => g.id.startsWith(prefix))) {
  for (const level of LEVELS)
    for (let i = 0; i < Number(count); i++) {
      const inst = generate(def, { seed: `peek${i}`, level });
      const opts = [inst.answer.kind === "rational" || inst.answer.kind === "keyword" ? `*${cat.display(inst.answer as never, lang)}` : "?", ...inst.distractors.map((d) => `${cat.display(d, lang)} [${d.errorType}]`)];
      console.log(`${def.id} L${level}: ${cat.t(inst.prompt, lang)}  ${inst.math ?? ""}\n   ${opts.join(" | ")}\n   ${inst.solution.map((s) => `${cat.t(s.message, lang)} ${s.math ?? ""}`).join("\n   ")}`);
    }
}
