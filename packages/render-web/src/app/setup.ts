import type { ExerciseDefinition } from "@exammaker/core";
import { Catalog } from "@exammaker/i18n";
import { pack } from "@exammaker/pack-math-basics";
import uiEn from "../../locales/en.json";
import uiEs from "../../locales/es.json";
import type { PracticeState } from "../practice.js";

export const uiLocales: Record<string, Record<string, string>> = { en: uiEn, es: uiEs };

export const generators: readonly ExerciseDefinition[] = pack.generators;

/** Locales offered in the language picker: those that both the pack and the UI translate. */
export const locales: readonly string[] = Object.keys(uiLocales).filter((l) => l in pack.locales);

export function buildCatalog(): Catalog {
  const catalog = new Catalog("en");
  for (const [l, m] of Object.entries(pack.locales)) catalog.register(l, m);
  for (const [l, m] of Object.entries(uiLocales)) catalog.register(l, m);
  return catalog;
}

/** Prefer the browser language when we have it, else English. */
export function defaultState(browserLanguages: readonly string[] = []): PracticeState {
  const lang = browserLanguages.map((l) => l.toLowerCase().split("-")[0]!).find((l) => locales.includes(l)) ?? "en";
  return { generator: generators[0]!.id, level: 0, seed: "1", locale: lang };
}
