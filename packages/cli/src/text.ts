import { localizeLatexDecimals } from "@exammaker/core";
import type { ExerciseInstance } from "@exammaker/core";
import { Catalog } from "@exammaker/i18n";
import { pack } from "@exammaker/pack-math-basics";
import { answerText, webLocales } from "@exammaker/render-web";
import cliEn from "../locales/en.json";
import cliEs from "../locales/es.json";

export const cliLocales: Record<string, Record<string, string>> = { en: cliEn, es: cliEs };

/** Every catalog the CLI renders from: pack content, web/exam labels and CLI labels. */
export function buildCatalog(): Catalog {
  const catalog = new Catalog("en");
  for (const source of [pack.locales, webLocales, cliLocales]) for (const [l, m] of Object.entries(source)) catalog.register(l, m);
  return catalog;
}

/** Human-readable lines for `exammaker generate --text`. */
export function formatText(items: ExerciseInstance[], catalog: Catalog, locale: string): string[] {
  return items.flatMap((it, i) => {
    // Distractors in generator order, matching the JSON output.
    const ordered = it.distractors.map((d) => catalog.display(d, locale));
    return [
      `${i + 1}. ${catalog.t(it.prompt, locale)}${it.math ? `   [${localizeLatexDecimals(it.math, locale)}]` : ""}`,
      `   ${catalog.t({ key: "cli.text.answer", params: { answer: answerText(it.answer, catalog, locale) } }, locale)}   ${catalog.t({ key: "cli.text.distractors", params: { list: ordered.join(" | ") } }, locale)}`,
    ];
  });
}
