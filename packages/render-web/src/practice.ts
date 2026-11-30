import { LEVELS } from "@exammaker/core";
import type { ExerciseInstance, Level, MessageRef } from "@exammaker/core";
import type { Choice } from "./choices.js";

/**
 * Practice-mode logic shared by the web app and its tests. Pure: no DOM, no randomness.
 */

export interface Feedback {
  correct: boolean;
  /**
   * Hint for the mistake the chosen option models: `hints[errorType]`, else `hints.general`, else null.
   * Always null for a correct answer.
   */
  hint: MessageRef | null;
}

export function feedbackFor(inst: ExerciseInstance, choice: Choice): Feedback {
  if (choice.correct) return { correct: true, hint: null };
  const specific = choice.errorType !== undefined ? inst.hints[choice.errorType] : undefined;
  return { correct: false, hint: specific ?? inst.hints.general ?? null };
}

/** Everything needed to reproduce the exercise on screen. Serialised into the URL hash so a link reproduces it. */
export interface PracticeState {
  generator: string;
  level: Level;
  seed: string;
  locale: string;
}

export interface StateConstraints {
  generators: readonly string[];
  locales: readonly string[];
}

export const MAX_SEED_LENGTH = 64;

/** A seed is any non-empty string up to MAX_SEED_LENGTH characters after trimming. Returns null if invalid. */
export function normalizeSeed(raw: string): string | null {
  const s = raw.trim();
  return s.length > 0 && s.length <= MAX_SEED_LENGTH ? s : null;
}

/** Parse `#g=<id>&l=<level>&s=<seed>&lang=<locale>`. Unknown or invalid values fall back to `defaults`. */
export function parseState(hash: string, defaults: PracticeState, c: StateConstraints): PracticeState {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const g = q.get("g");
  const l = Number(q.get("l"));
  const s = normalizeSeed(q.get("s") ?? "");
  const lang = q.get("lang");
  return {
    generator: g !== null && c.generators.includes(g) ? g : defaults.generator,
    level: q.get("l") !== null && LEVELS.includes(l as Level) ? (l as Level) : defaults.level,
    seed: s ?? defaults.seed,
    locale: lang !== null && c.locales.includes(lang) ? lang : defaults.locale,
  };
}

export function serializeState(s: PracticeState): string {
  return `#${new URLSearchParams({ g: s.generator, l: String(s.level), s: s.seed, lang: s.locale }).toString()}`;
}

/** Pick a short seed for "next exercise". `random` is injectable so tests stay deterministic. */
export function nextSeed(random: () => number = Math.random): string {
  return Math.floor(random() * 1_000_000).toString(36);
}
