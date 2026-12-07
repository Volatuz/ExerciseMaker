import { localizeLatexDecimals, MAX_ITEM_COUNT } from "@exammaker/core";
import type { ExamItem, ExerciseDefinition, ExerciseInstance, Level, ResponseFormat } from "@exammaker/core";
import { Catalog } from "@exammaker/i18n";
import { registry } from "@exammaker/registry";
import { answerText, choiceText, keyEntry, trueFalseClaim, webLocales } from "@exammaker/render-web";
import cliEn from "../locales/en.json";
import cliEs from "../locales/es.json";

export const cliLocales: Record<string, Record<string, string>> = { en: cliEn, es: cliEs };

/** Every catalog the CLI renders from: exercise texts of every pack, web/exam labels and CLI labels. */
export function buildCatalog(): Catalog {
  const catalog = new Catalog("en");
  for (const source of [registry.locales, webLocales, cliLocales]) for (const [l, m] of Object.entries(source)) catalog.register(l, m);
  return catalog;
}

/** Human-readable lines for `exammaker generate --text`. */
export function formatText(items: ExerciseInstance[], catalog: Catalog, locale: string): string[] {
  const t = (key: string, params?: Record<string, string | number>) => catalog.t(params ? { key, params } : { key }, locale);
  return items.flatMap((it, i) => {
    const a = it.answer;
    const lines = [`${i + 1}. ${catalog.t(it.prompt, locale)}${it.math ? `   [${localizeLatexDecimals(it.math, locale)}]` : ""}`];
    // What the student sees besides the prompt, for formats that show something.
    const shown =
      it.format === "true-false"
        ? `${t("exam.claim")}: ${choiceText(trueFalseClaim(it), catalog, locale)}`
        : a.kind === "select"
          ? a.options.map((o, k) => `${String.fromCharCode(97 + k)}) ${catalog.display(o, locale)}`).join("   ")
          : a.kind === "order"
            ? a.items.map((x, k) => `${String.fromCharCode(97 + k)}) ${catalog.display(x, locale)}`).join("   ")
            : a.kind === "match"
              ? `${a.left.map((x, k) => `${k + 1}. ${catalog.display(x, locale)}`).join("   ")}  |  ${a.right.map((x, k) => `${String.fromCharCode(97 + k)}) ${catalog.display(x, locale)}`).join("   ")}`
              : null;
    if (shown !== null) lines.push(`   ${shown}`);
    const answer = it.format === "choice" || it.format === "open" ? answerText(a, catalog, locale) : `${keyEntry(it, catalog, locale)} (${answerText(a, catalog, locale)})`;
    // Distractors in generator order, matching the JSON output.
    const ordered = it.distractors.map((d) => catalog.display(d, locale));
    lines.push(`   ${t("cli.text.answer", { answer })}${ordered.length ? `   ${t("cli.text.distractors", { list: ordered.join(" | ") })}` : ""}`);
    return lines;
  });
}

/**
 * Parse `--items`: comma-separated `generator:level:count`, optionally `:format` (default: the generator's first
 * format). Throws with a readable message on any bad entry.
 */
export function parseItems(list: string, known: readonly Pick<ExerciseDefinition, "id" | "levels" | "formats">[]): ExamItem[] {
  const entries = list.split(",").map((e) => e.trim()).filter((e) => e.length > 0);
  if (!entries.length) throw new Error("--items is empty");
  return entries.map((entry) => {
    const [generator = "", l = "", n = "", f, ...extra] = entry.split(":");
    const level = Number(l);
    const count = Number(n);
    if (extra.length || !generator || l === "" || n === "" || f === "") throw new Error(`--items entry "${entry}" must be generator:level:count or generator:level:count:format`);
    const def = known.find((g) => g.id === generator);
    if (!def) throw new Error(`--items: unknown generator "${generator}". Run "exammaker list".`);
    if (!/^\d$/.test(l) || level >= def.levels) throw new Error(`--items: ${generator} has levels 0 to ${def.levels - 1}, not "${l}" in "${entry}"`);
    if (!Number.isInteger(count) || count < 1 || count > MAX_ITEM_COUNT) throw new Error(`--items: count must be an integer from 1 to ${MAX_ITEM_COUNT} in "${entry}"`);
    if (f !== undefined && !(def.formats as readonly string[]).includes(f)) throw new Error(`--items: ${generator} supports the formats ${def.formats.join(", ")}, not "${f}"`);
    return { generator, level: level as Level, format: (f ?? def.formats[0]!) as ResponseFormat, count };
  });
}
