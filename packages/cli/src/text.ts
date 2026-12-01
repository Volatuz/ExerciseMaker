import { localizeLatexDecimals } from "@exammaker/core";
import { LEVELS, MAX_ITEM_COUNT } from "@exammaker/core";
import type { ExamItem, ExerciseInstance, Level } from "@exammaker/core";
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

/** Parse `--items`: comma-separated `generator:level:count`. Throws with a readable message on any bad entry. */
export function parseItems(list: string, known: readonly string[]): ExamItem[] {
  const entries = list.split(",").map((e) => e.trim()).filter((e) => e.length > 0);
  if (!entries.length) throw new Error("--items is empty");
  return entries.map((entry) => {
    const [generator = "", l = "", n = "", ...extra] = entry.split(":");
    const level = Number(l);
    const count = Number(n);
    if (extra.length || !generator || l === "" || n === "") throw new Error(`--items entry "${entry}" must be generator:level:count`);
    if (!known.includes(generator)) throw new Error(`--items: unknown generator "${generator}". Run "exammaker list".`);
    if (!LEVELS.includes(level as Level)) throw new Error(`--items: level must be 0, 1 or 2 in "${entry}"`);
    if (!Number.isInteger(count) || count < 1 || count > MAX_ITEM_COUNT) throw new Error(`--items: count must be an integer from 1 to ${MAX_ITEM_COUNT} in "${entry}"`);
    return { generator, level: level as Level, count };
  });
}
