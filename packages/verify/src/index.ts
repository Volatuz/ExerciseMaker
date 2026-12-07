import { answerItems, checkAnswer, checkOrder, FORMAT_ANSWER_KINDS, generate, levelsOf, MAX_LEVELS, messageRefs, schemaVersionOf, v3Features } from "@exammaker/core";

export { messageRefs };
import type { Answer, Distractor, ExerciseDefinition, ExerciseInstance, Item, Level, ResponseFormat, ValueAnswer } from "@exammaker/core";
import type { Catalog } from "@exammaker/i18n";

/**
 * Verification harness for exercise generators.
 *
 * An Oracle recomputes the correct answer from `instance.params` using code that is independent of the
 * generator. A generator never certifies its own output.
 */
export type Oracle = (instance: ExerciseInstance) => string | null;

/** True if any nested value is NaN, Infinity or undefined (JSON would silently drop or null it). */
function hasBadValue(v: unknown): boolean {
  if (v === undefined) return true;
  if (typeof v === "number") return !Number.isFinite(v);
  if (Array.isArray(v)) return v.some(hasBadValue);
  if (v && typeof v === "object") return Object.values(v).some(hasBadValue);
  return false;
}

const stripVar = (s: string) => s.replace(/^\s*[A-Za-z]\s*=\s*/, "");
const textKey = (s: string) => s.replace(/\s+/g, "").toLowerCase();

/**
 * A display string that contains a word (3+ letters in a row) is prose, so it must come with a `displayMessage`.
 * Single-letter variables ("x = 3") and numbers are language-neutral.
 */
export function untranslatedDisplays(inst: ExerciseInstance): string[] {
  const isWordy = (s: string) => /\p{L}{3,}/u.test(s);
  const items: Item[] = [...answerItems(inst.answer), ...inst.distractors];
  return items.filter((x) => !x.displayMessage && isWordy(x.display)).map((x) => x.display);
}

function answerDisplays(a: Answer): string[] {
  return answerItems(a).map((x) => x.display);
}

const isPermutation = (xs: readonly number[], n: number) => xs.length === n && new Set(xs).size === n && xs.every((x) => Number.isInteger(x) && x >= 0 && x < n);

/** Distractors of a value answer: unique, never equal to the answer (by text and by its matcher), each with a hint. */
function checkDistractors(inst: ExerciseInstance, answer: ValueAnswer, distractors: readonly Distractor[], bad: (m: string) => void) {
  const seen = new Set<string>();
  for (const d of distractors) {
    const key = textKey(d.display);
    if (seen.has(key)) bad(`duplicate distractor "${d.display}"`);
    seen.add(key);
    if (d.display === answer.display || stripVar(d.display) === stripVar(answer.display)) bad(`distractor "${d.display}" equals the answer`);
    if (checkAnswer(answer, stripVar(d.display)).correct) bad(`distractor "${d.display}" is accepted as correct by the answer matcher`);
    if (!inst.hints[d.errorType]) bad(`no hint for error type "${d.errorType}"`);
  }
}

function checkUnique(items: readonly Item[], what: string, bad: (m: string) => void) {
  const seen = new Set<string>();
  for (const x of items) {
    const key = x.displayMessage ? JSON.stringify(x.displayMessage) : textKey(x.display);
    if (seen.has(key)) bad(`duplicate ${what} "${x.display}"`);
    seen.add(key);
  }
}

/** Format-specific rules: what the answer must look like for the student to be able to answer it. */
function checkFormat(inst: ExerciseInstance, bad: (m: string) => void) {
  const a = inst.answer;
  if (!FORMAT_ANSWER_KINDS[inst.format]?.includes(a.kind)) {
    bad(`a "${a.kind}" answer cannot be used in the "${inst.format}" format`);
    return;
  }
  const noDistractors = () => inst.distractors.length && bad(`the "${inst.format}" format uses no distractors, got ${inst.distractors.length}`);
  switch (a.kind) {
    case "rational":
    case "keyword":
    case "expression":
      // choice and true-false show the distractors; open uses them to recognise typical mistakes.
      if (inst.format !== "open" && inst.distractors.length !== 3) bad(`expected 3 distractors, got ${inst.distractors.length}`);
      if (a.kind === "rational" && !(Number.isSafeInteger(a.value.num) && Number.isSafeInteger(a.value.den))) bad(`answer ${a.value.num}/${a.value.den} is outside the exact integer range, so it may have lost precision`);
      checkDistractors(inst, a, inst.distractors, bad);
      if (!checkAnswer(a, stripVar(a.display)).correct) bad("answer matcher rejects its own displayed answer");
      break;
    case "multi":
      noDistractors();
      if (a.parts.length < 2) bad("a multi-part answer needs at least two parts");
      if (new Set(a.parts.map((p) => JSON.stringify(p.label))).size !== a.parts.length) bad("two parts have the same label");
      for (const p of a.parts) if (!checkAnswer(p.answer, stripVar(p.answer.display)).correct) bad(`part "${p.label.key}" rejects its own displayed answer`);
      break;
    case "select": {
      noDistractors();
      const right = a.options.filter((o) => o.correct).length;
      if (a.options.length < 3 || a.options.length > 8) bad(`multi-select needs 3 to 8 options, got ${a.options.length}`);
      if (right < 1 || right === a.options.length) bad(`multi-select needs at least one correct and one wrong option (${right} of ${a.options.length} correct)`);
      checkUnique(a.options, "option", bad);
      for (const o of a.options) {
        if (o.correct && o.errorType !== undefined) bad(`correct option "${o.display}" has an error type`);
        if (!o.correct && o.errorType !== undefined && !inst.hints[o.errorType]) bad(`no hint for error type "${o.errorType}"`);
      }
      break;
    }
    case "order":
      noDistractors();
      if (a.items.length < 3 || a.items.length > 8) bad(`order needs 3 to 8 items, got ${a.items.length}`);
      if (!isPermutation(a.order, a.items.length)) bad("order is not a permutation of the items");
      else if (checkOrder(a, a.items.map((_, i) => i)).correct) bad("the items are already shown in the correct order");
      checkUnique(a.items, "item", bad);
      break;
    case "match": {
      noDistractors();
      if (a.left.length < 2 || a.left.length > 8) bad(`match needs 2 to 8 pairs, got ${a.left.length}`);
      if (a.right.length < a.left.length || a.right.length > 8) bad(`match needs ${a.left.length} to 8 items on the right, got ${a.right.length}`);
      if (a.pairs.length !== a.left.length || new Set(a.pairs).size !== a.pairs.length || a.pairs.some((p) => !Number.isInteger(p) || p < 0 || p >= a.right.length)) bad("pairs must map each left item to a different right item");
      else if (a.pairs.every((p, i) => p === i)) bad("the right column is shown in the same order as the left one");
      checkUnique(a.left, "left item", bad);
      checkUnique(a.right, "right item", bad);
      break;
    }
  }
}

/** Structural invariants every instance must satisfy, whatever the generator. Returns a list of problems. */
export function checkInvariants(inst: ExerciseInstance, catalog?: Catalog): string[] {
  const problems: string[] = [];
  const bad = (m: string) => problems.push(m);

  // v3 only for instances that use a v3 feature; every other instance stays v2.
  const version = schemaVersionOf(inst);
  if (inst.schemaVersion !== version) bad(`schemaVersion must be ${version}${version === 3 ? ` (it uses ${v3Features(inst).join(", ")})` : " (it uses no v3 feature)"}`);
  if (!Number.isInteger(inst.levels) || inst.levels < 1 || inst.levels > MAX_LEVELS) bad(`levels must be 1 to ${MAX_LEVELS}`);
  if (!Number.isInteger(inst.level) || inst.level < 0 || inst.level >= inst.levels) bad("level out of range");
  if (JSON.stringify(JSON.parse(JSON.stringify(inst))) !== JSON.stringify(inst)) bad("instance is not plain JSON (undefined/NaN/Infinity?)");
  if (hasBadValue(inst)) bad("degenerate value (NaN/Infinity/undefined) in instance");

  const shown = answerDisplays(inst.answer);
  if (!shown.length || shown.some((d) => !d.trim())) bad("empty answer display");
  checkFormat(inst, bad);

  if (inst.solution.length === 0) bad("no worked solution");
  for (const d of untranslatedDisplays(inst)) bad(`display text "${d}" is a word but has no displayMessage, so it cannot be translated`);
  if (catalog) {
    for (const ref of messageRefs(inst)) {
      if (!catalog.has(ref.key)) {
        bad(`message key "${ref.key}" missing from catalog`);
        continue;
      }
      // A decimal param reaches the message as localized text, so "{x, number}" would print NaN: use "{x}".
      for (const loc of catalog.localesAvailable()) if (catalog.t(ref, loc).includes("NaN")) bad(`message "${ref.key}" renders NaN in ${loc}`);
    }
  }
  return problems;
}

export interface FuzzOptions {
  seeds: number;
  /** Default: every level of the generator. */
  levels?: readonly Level[];
  /** Default: every format the generator declares. */
  formats?: readonly ResponseFormat[];
  oracle: Oracle;
  catalog?: Catalog;
}

export interface FuzzReport {
  generator: string;
  total: number;
  failures: { id: string; problems: string[] }[];
  /** Instances of the default (first) format, by level. */
  byLevel: Record<number, ExerciseInstance[]>;
  /** Instances by format, then by level. */
  byFormat: Partial<Record<ResponseFormat, Record<number, ExerciseInstance[]>>>;
}

/** Generate `seeds` instances per level and format, and check invariants plus the independent oracle. */
export function fuzz(def: ExerciseDefinition, opts: FuzzOptions): FuzzReport {
  const failures: FuzzReport["failures"] = [];
  const byFormat: FuzzReport["byFormat"] = {};
  let total = 0;
  for (const format of opts.formats ?? def.formats) {
    const byLevel: Record<number, ExerciseInstance[]> = {};
    byFormat[format] = byLevel;
    for (const level of opts.levels ?? levelsOf(def)) {
      byLevel[level] = [];
      for (let i = 0; i < opts.seeds; i++) {
        total++;
        let inst: ExerciseInstance;
        try {
          inst = generate(def, { seed: `fuzz-${i}`, level, format });
        } catch (e) {
          failures.push({ id: `${def.id}/L${level}/fuzz-${i}/${format}`, problems: [`generator threw: ${(e as Error).message}`] });
          continue;
        }
        byLevel[level]!.push(inst);
        const problems = checkInvariants(inst, opts.catalog);
        const oracleProblem = opts.oracle(inst);
        if (oracleProblem) problems.push(`oracle: ${oracleProblem}`);
        if (problems.length) failures.push({ id: inst.id, problems });
      }
    }
  }
  return { generator: def.id, total, failures, byLevel: byFormat[def.formats[0]!] ?? {}, byFormat };
}

export interface Variety {
  count: number;
  distinctInstances: number;
  distinctPromptKeys: number;
  distinctAnswers: number;
  /** distinctInstances / count, in [0, 1]. */
  score: number;
}

/** How varied a batch is: distinct (prompt, math, params) signatures, prompt templates and answers. */
export function variety(instances: ExerciseInstance[]): Variety {
  const sig = new Set<string>(), keys = new Set<string>(), answers = new Set<string>();
  for (const i of instances) {
    sig.add(JSON.stringify([i.prompt, i.math, i.params]));
    keys.add(i.prompt.key);
    answers.add(answerDisplays(i.answer).join("|"));
  }
  return { count: instances.length, distinctInstances: sig.size, distinctPromptKeys: keys.size, distinctAnswers: answers.size, score: instances.length ? sig.size / instances.length : 0 };
}

/** Same seed + level (+ format) must give a byte-identical instance, with Math.random disabled. */
export function checkDeterminism(def: ExerciseDefinition, level: Level, seeds: string[], format?: ResponseFormat): string[] {
  const problems: string[] = [];
  const realRandom = Math.random;
  Math.random = () => {
    throw new Error("Math.random used by generator; use ctx.rng");
  };
  try {
    for (const seed of seeds) {
      const a = JSON.stringify(generate(def, { seed, level, format }));
      const b = JSON.stringify(generate(def, { seed, level, format }));
      if (a !== b) problems.push(`seed ${seed}: two runs differ`);
    }
  } catch (e) {
    problems.push((e as Error).message);
  } finally {
    Math.random = realRandom;
  }
  return problems;
}
/** Numbers written in an instance's question (params and math) and in its answer, as decimal strings without sign. */
function numbersIn(text: string): string[] {
  return [...text.matchAll(/\d+(?:\.\d+)?/g)].map((m) => m[0]);
}
const placesIn = (n: string) => (n.includes(".") ? n.split(".")[1]!.replace(/0+$/, "").length : 0);

/** What one instance asks of the student, in numbers: how many decimal places it handles and how large it gets. */
export interface Rigor {
  /** Most decimal places of any number in the question or the answer (0.000125 has 6). */
  places: number;
  /** Largest absolute value of any number in the question or the answer. */
  max: number;
  /**
   * True when the answer is trivial: a single value answer that is 0 or 1, or that already appears, written the
   * same way, in the question.
   */
  trivial: boolean;
}

export function rigorOf(inst: ExerciseInstance): Rigor {
  const question = numbersIn(`${JSON.stringify(inst.params)} ${inst.math ?? ""}`);
  const answer = answerDisplays(inst.answer).flatMap((d) => numbersIn(d.replace(/,(?=\d)/g, ".")));
  const all = [...question, ...answer];
  const a = inst.answer;
  let trivial = false;
  if (a.kind === "rational") {
    const v = a.value;
    const shown = numbersIn(a.display);
    trivial = v.num === 0 || (v.num === v.den) || (shown.length === 1 && question.includes(shown[0]!) && !/[/]/.test(a.display));
  }
  return { places: Math.max(0, ...all.map(placesIn)), max: Math.max(0, ...all.map(Number)), trivial };
}

/** The rigor of a batch of instances: the share reaching each number of decimal places, the largest number, the share of trivial answers. */
export interface RigorReport {
  count: number;
  /** reach[k] = share of instances that handle at least k decimal places. */
  reach: number[];
  maxPlaces: number;
  max: number;
  trivialShare: number;
}

export function rigor(instances: ExerciseInstance[]): RigorReport {
  const rs = instances.map(rigorOf);
  const maxPlaces = Math.max(0, ...rs.map((r) => r.places));
  const n = rs.length || 1;
  const reach = Array.from({ length: maxPlaces + 1 }, (_, k) => rs.filter((r) => r.places >= k).length / n);
  return { count: rs.length, reach, maxPlaces, max: Math.max(0, ...rs.map((r) => r.max)), trivialShare: rs.filter((r) => r.trivial).length / n };
}

export * from "./fingerprint.js";
