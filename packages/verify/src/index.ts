import { checkAnswer, generate, LEVELS } from "@exammaker/core";
import type { Answer, ExerciseDefinition, ExerciseInstance, Level, MessageRef } from "@exammaker/core";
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

export function messageRefs(inst: ExerciseInstance): MessageRef[] {
  const shown = [...(inst.answer.kind === "keyword" ? [inst.answer] : []), ...inst.distractors];
  return [
    inst.prompt,
    ...Object.values(inst.hints),
    ...inst.solution.map((s) => s.message),
    ...(inst.figure ? [inst.figure.alt] : []),
    ...shown.flatMap((x) => (x.displayMessage ? [x.displayMessage] : [])),
  ];
}

/**
 * A display string that contains a word (3+ letters in a row) is prose, so it must come with a `displayMessage`.
 * Single-letter variables ("x = 3") and numbers are language-neutral.
 */
export function untranslatedDisplays(inst: ExerciseInstance): string[] {
  const isWordy = (s: string) => /\p{L}{3,}/u.test(s);
  const items: { display: string; displayMessage?: MessageRef }[] = [
    ...(inst.answer.kind === "multi" ? [] : [inst.answer]),
    ...inst.distractors,
  ];
  return items.filter((x) => !("displayMessage" in x && x.displayMessage) && isWordy(x.display)).map((x) => x.display);
}

function answerDisplays(a: Answer): string[] {
  return a.kind === "multi" ? a.parts.flatMap((p) => answerDisplays(p.answer)) : [a.display];
}

/** Structural invariants every instance must satisfy, whatever the generator. Returns a list of problems. */
export function checkInvariants(inst: ExerciseInstance, catalog?: Catalog): string[] {
  const problems: string[] = [];
  const bad = (m: string) => problems.push(m);

  if (inst.schemaVersion !== 1) bad("schemaVersion must be 1");
  if (inst.difficulty !== inst.level) bad("difficulty must equal level");
  if (!LEVELS.includes(inst.level)) bad("level out of range");
  if (JSON.stringify(JSON.parse(JSON.stringify(inst))) !== JSON.stringify(inst)) bad("instance is not plain JSON (undefined/NaN/Infinity?)");
  if (hasBadValue(inst)) bad("degenerate value (NaN/Infinity/undefined) in instance");

  const answerText = answerDisplays(inst.answer).join(" | ");
  if (!answerText.trim()) bad("empty answer display");

  // distractors: exactly 3, unique, never equal to the answer (by text AND by the answer's own matcher)
  if (inst.distractors.length !== 3) bad(`expected 3 distractors, got ${inst.distractors.length}`);
  const seen = new Set<string>();
  for (const d of inst.distractors) {
    const key = d.display.replace(/\s+/g, "").toLowerCase();
    if (seen.has(key)) bad(`duplicate distractor "${d.display}"`);
    seen.add(key);
    if (inst.answer.kind !== "multi") {
      if (d.display === inst.answer.display || stripVar(d.display) === stripVar(inst.answer.display)) bad(`distractor "${d.display}" equals the answer`);
      if (checkAnswer(inst.answer, stripVar(d.display)).correct) bad(`distractor "${d.display}" is accepted as correct by the answer matcher`);
    }
    if (!inst.hints[d.errorType]) bad(`no hint for error type "${d.errorType}"`);
  }
  if (inst.answer.kind !== "multi" && !checkAnswer(inst.answer, stripVar(inst.answer.display)).correct) bad("answer matcher rejects its own displayed answer");

  if (inst.solution.length === 0) bad("no worked solution");
  for (const d of untranslatedDisplays(inst)) bad(`display text "${d}" is a word but has no displayMessage, so it cannot be translated`);
  if (catalog) {
    for (const ref of messageRefs(inst)) if (!catalog.has(ref.key)) bad(`message key "${ref.key}" missing from catalog`);
  }
  return problems;
}

export interface FuzzOptions {
  seeds: number;
  levels?: readonly Level[];
  oracle: Oracle;
  catalog?: Catalog;
}

export interface FuzzReport {
  generator: string;
  total: number;
  failures: { id: string; problems: string[] }[];
  byLevel: Record<number, ExerciseInstance[]>;
}

/** Generate `seeds` instances per level and check invariants plus the independent oracle. */
export function fuzz(def: ExerciseDefinition, opts: FuzzOptions): FuzzReport {
  const failures: FuzzReport["failures"] = [];
  const byLevel: Record<number, ExerciseInstance[]> = {};
  let total = 0;
  for (const level of opts.levels ?? LEVELS) {
    byLevel[level] = [];
    for (let i = 0; i < opts.seeds; i++) {
      total++;
      let inst: ExerciseInstance;
      try {
        inst = generate(def, { seed: `fuzz-${i}`, level });
      } catch (e) {
        failures.push({ id: `${def.id}/L${level}/fuzz-${i}`, problems: [`generator threw: ${(e as Error).message}`] });
        continue;
      }
      byLevel[level]!.push(inst);
      const problems = checkInvariants(inst, opts.catalog);
      const oracleProblem = opts.oracle(inst);
      if (oracleProblem) problems.push(`oracle: ${oracleProblem}`);
      if (problems.length) failures.push({ id: inst.id, problems });
    }
  }
  return { generator: def.id, total, failures, byLevel };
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

/** Same seed + level must give a byte-identical instance, with Math.random disabled. */
export function checkDeterminism(def: ExerciseDefinition, level: Level, seeds: string[]): string[] {
  const problems: string[] = [];
  const realRandom = Math.random;
  Math.random = () => {
    throw new Error("Math.random used by generator; use ctx.rng");
  };
  try {
    for (const seed of seeds) {
      const a = JSON.stringify(generate(def, { seed, level }));
      const b = JSON.stringify(generate(def, { seed, level }));
      if (a !== b) problems.push(`seed ${seed}: two runs differ`);
    }
  } catch (e) {
    problems.push((e as Error).message);
  } finally {
    Math.random = realRandom;
  }
  return problems;
}
export * from "./fingerprint.js";
