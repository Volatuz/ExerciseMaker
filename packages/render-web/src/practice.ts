import { checkAnswer, checkMatch, checkOrder, checkParts, checkSelection, decimalSeparator, parseRational, rational } from "@exammaker/core";
import type { ExerciseDefinition, ExerciseInstance, Level, MatchResult, MessageRef, ResponseFormat, ValueAnswer } from "@exammaker/core";
import { trueFalseClaim, type Choice } from "./choices.js";

/**
 * Practice-mode logic shared by the web app and its tests. Pure: no DOM, no randomness.
 */

export interface Feedback {
  correct: boolean;
  /**
   * Hint for the mistake the response shows: `hints[errorType]` of the matching distractor or wrong option, else
   * `hints.general`, else null. Always null for a correct answer.
   */
  hint: MessageRef | null;
  /** Typed answers: why a value was not accepted (lowest terms, form, not a number), per field. */
  notes?: (MatchResult["note"] | null)[];
  /** Which fields, options, positions or pairs are wrong (open, multi-select, order and match). */
  wrong?: number[];
  /** Multi-select: correct options left unticked. */
  missed?: number[];
}

const hintFor = (inst: ExerciseInstance, errorType: string | undefined): MessageRef | null =>
  (errorType !== undefined ? inst.hints[errorType] : undefined) ?? inst.hints.general ?? null;

export function feedbackFor(inst: ExerciseInstance, choice: Choice): Feedback {
  if (choice.correct) return { correct: true, hint: null };
  return { correct: false, hint: hintFor(inst, choice.errorType) };
}

/** True-false: `said` is the student's verdict on the proposed answer. */
export function trueFalseFeedback(inst: ExerciseInstance, said: boolean): Feedback {
  const claim = trueFalseClaim(inst);
  if (said === claim.correct) return { correct: true, hint: null };
  // Accepting a wrong value: the hint for the mistake behind it. Rejecting the right one: the general hint.
  return { correct: false, hint: hintFor(inst, claim.correct ? undefined : claim.errorType) };
}

/** The distractor a typed value equals, if any, so its specific hint can be shown. */
function distractorTyped(inst: ExerciseInstance, answer: ValueAnswer, typed: string, locale: string): string | undefined {
  const norm = (s: string) => s.toLowerCase().replace(/[−–—]/g, "-").replace(/^\s*[a-z]\s*=\s*/, "").replace(/\s+/g, "");
  const value = answer.kind === "rational" ? parseRational(typed.replace(/^\s*[A-Za-z]\s*=\s*/, ""), decimalSeparator(locale) === "." ? "." : "either") : null;
  return inst.distractors.find((d) => {
    if (value) {
      const v = parseRational(d.display.replace(/^\s*[A-Za-z]\s*=\s*/, ""));
      if (v) return rational.eq(v, value);
    }
    return norm(d.display) === norm(typed);
  })?.errorType;
}

/** Open answer: one value per field (one field unless the answer has several parts). */
export function openFeedback(inst: ExerciseInstance, values: readonly string[], locale: string): Feedback {
  const a = inst.answer;
  if (a.kind === "multi") {
    const results = checkParts(a, values, { locale });
    const wrong = results.flatMap((r, i) => (r.correct ? [] : [i]));
    if (!wrong.length) return { correct: true, hint: null };
    return { correct: false, hint: hintFor(inst, undefined), wrong, notes: results.map((r) => r.note ?? null) };
  }
  if (a.kind !== "rational" && a.kind !== "keyword" && a.kind !== "expression") return { correct: false, hint: null };
  const typed = values[0] ?? "";
  const r = checkAnswer(a, typed, { locale });
  if (r.correct) return { correct: true, hint: null };
  // A typed value equal to a distractor gets the hint for the mistake behind it (also when it only differs from the
  // answer in form, like an unreduced fraction); anything else the general hint.
  const errorType = distractorTyped(inst, a, typed, locale);
  return { correct: false, hint: hintFor(inst, errorType), wrong: [0], notes: [r.note ?? null] };
}

/** Multi-select: indices of the ticked options. */
export function selectFeedback(inst: ExerciseInstance, ticked: readonly number[]): Feedback {
  const a = inst.answer;
  if (a.kind !== "select") return { correct: false, hint: null };
  const r = checkSelection(a, ticked);
  if (r.correct) return { correct: true, hint: null };
  const firstWrong = r.wrong[0];
  return { correct: false, hint: hintFor(inst, firstWrong !== undefined ? a.options[firstWrong]!.errorType : undefined), wrong: r.wrong, missed: r.missed };
}

/** Order: item indices in the order the student put them. */
export function orderFeedback(inst: ExerciseInstance, sequence: readonly number[]): Feedback {
  const a = inst.answer;
  if (a.kind !== "order") return { correct: false, hint: null };
  const r = checkOrder(a, sequence);
  return r.correct ? { correct: true, hint: null } : { correct: false, hint: hintFor(inst, undefined), wrong: r.wrong };
}

/** Match: for each left item, the index of the right item chosen (null if none). */
export function matchFeedback(inst: ExerciseInstance, chosen: readonly (number | null)[]): Feedback {
  const a = inst.answer;
  if (a.kind !== "match") return { correct: false, hint: null };
  const r = checkMatch(a, chosen);
  return r.correct ? { correct: true, hint: null } : { correct: false, hint: hintFor(inst, undefined), wrong: r.wrong };
}

/** Everything needed to reproduce the exercise on screen. Serialised into the URL hash so a link reproduces it. */
export interface PracticeState {
  generator: string;
  level: Level;
  format: ResponseFormat;
  seed: string;
  locale: string;
}

/** What the app needs to know about a generator to validate a state: its id, levels and formats. */
export type GeneratorInfo = Pick<ExerciseDefinition, "id" | "levels" | "formats">;

export interface StateConstraints {
  generators: readonly GeneratorInfo[];
  locales: readonly string[];
}

export const MAX_SEED_LENGTH = 64;

/** A seed is any non-empty string up to MAX_SEED_LENGTH characters after trimming. Returns null if invalid. */
export function normalizeSeed(raw: string): string | null {
  const s = raw.trim();
  return s.length > 0 && s.length <= MAX_SEED_LENGTH ? s : null;
}

/**
 * Make a level and format valid for a generator: a level it lacks becomes its hardest one (or the easiest, if the
 * value is not a level at all), and a format it lacks becomes its default format.
 */
export function fitToGenerator(info: GeneratorInfo, level: number, format: string | null): { level: Level; format: ResponseFormat } {
  const fitted = Number.isInteger(level) && level >= 0 ? Math.min(level, info.levels - 1) : 0;
  return {
    level: fitted as Level,
    format: format !== null && (info.formats as readonly string[]).includes(format) ? (format as ResponseFormat) : info.formats[0]!,
  };
}

/** Parse `#g=<id>&l=<level>&f=<format>&s=<seed>&lang=<locale>`. Unknown or invalid values fall back to `defaults`. */
export function parseState(hash: string, defaults: PracticeState, c: StateConstraints): PracticeState {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const g = q.get("g");
  const info = c.generators.find((x) => x.id === g) ?? c.generators.find((x) => x.id === defaults.generator);
  const s = normalizeSeed(q.get("s") ?? "");
  const lang = q.get("lang");
  const rawLevel = q.get("l");
  const level = rawLevel !== null && /^\d$/.test(rawLevel) ? Number(rawLevel) : defaults.level;
  const fit = info ? fitToGenerator(info, level, q.get("f") ?? defaults.format) : { level: defaults.level, format: defaults.format };
  return {
    generator: info?.id ?? defaults.generator,
    ...fit,
    seed: s ?? defaults.seed,
    locale: lang !== null && c.locales.includes(lang) ? lang : defaults.locale,
  };
}

export function serializeState(s: PracticeState): string {
  return `#${new URLSearchParams({ g: s.generator, l: String(s.level), f: s.format, s: s.seed, lang: s.locale }).toString()}`;
}

/** Pick a short seed for "next exercise". `random` is injectable so tests stay deterministic. */
export function nextSeed(random: () => number = Math.random): string {
  return Math.floor(random() * 1_000_000).toString(36);
}

/** Catalog key of a level's name: the names depend on how many levels the generator has. */
export const levelLabelKey = (levels: number, level: number) => `ui.levels.${levels}.${level}`;

/** Catalog key of a response format's name. */
export const formatLabelKey = (format: ResponseFormat) => `ui.format.${format}`;
