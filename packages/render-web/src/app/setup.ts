import type { ExerciseDefinition } from "@exammaker/core";
import { locales as curriculumLocales } from "@exammaker/curriculum";
import { Catalog } from "@exammaker/i18n";
import { registry } from "@exammaker/registry";
import { webLocales } from "../locales.js";
import type { PracticeState } from "../practice.js";

export const uiLocales = webLocales;

/** Every generator of the packs the app ships (@exammaker/registry). */
export const generators: readonly ExerciseDefinition[] = registry.generators;

export const taxonomy = registry.taxonomy;

/**
 * Locales offered in the language picker: every locale with a UI catalog, English first. Exercise text a locale
 * does not translate yet shows in English, with a note.
 */
export const locales: readonly string[] = ["en", ...Object.keys(uiLocales).filter((l) => l !== "en")];

export function buildCatalog(): Catalog {
  const catalog = new Catalog("en");
  // Exercise texts of every pack and of the libraries they use.
  for (const [l, m] of Object.entries(registry.locales)) catalog.register(l, m);
  for (const [l, m] of Object.entries(uiLocales)) catalog.register(l, m);
  // Names of stages, skills, curriculum frameworks and grades (the filters).
  for (const [l, m] of Object.entries(curriculumLocales)) catalog.register(l, m);
  return catalog;
}

/** Prefer the browser language when we have it, else English. */
export function defaultState(browserLanguages: readonly string[] = []): PracticeState {
  const lang = browserLanguages.map((l) => l.toLowerCase().split("-")[0]!).find((l) => locales.includes(l)) ?? "en";
  const first = generators[0]!;
  return { generator: first.id, level: 0, format: first.formats[0]!, seed: "1", locale: lang };
}
