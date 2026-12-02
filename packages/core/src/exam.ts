import { generate, type ExerciseDefinition } from "./define.js";
import type { ExerciseInstance, Level, ResponseFormat } from "./types.js";

/** One line of an exam plan: `count` exercises from one generator at one level, answered in one format. */
export interface ExamItem {
  generator: string;
  level: Level;
  format: ResponseFormat;
  count: number;
}

/** Upper bound on `count` for a single item. */
export const MAX_ITEM_COUNT = 50;

/**
 * Extra indices tried per requested exercise before a repeat is accepted. Small generators (few distinct draws at
 * a level) can run out of new exercises; the exam then repeats rather than failing.
 */
const LOOKAHEAD_PER_EXERCISE = 20;

/** Two instances with the same fingerprint ask the same question, even if the wording differs. */
function fingerprint(inst: ExerciseInstance): string {
  return JSON.stringify([inst.params, inst.prompt.params ?? null, inst.math ?? null, inst.answer]);
}

/**
 * Generate every exercise of an exam plan, in plan order. Deterministic: the same definitions, items and seed
 * always give the same instances.
 *
 * Instances of one generator, level and format take indices 0, 1, 2, ... from a counter shared by every item with that
 * generator, level and format, so repeating an item adds new exercises instead of copies. Within that sequence an index
 * whose exercise repeats an earlier one (same parameters, possibly different wording) is skipped, as long as new
 * exercises can still be found.
 */
export function assembleExam(defs: readonly ExerciseDefinition[], items: readonly ExamItem[], seed: string | number): ExerciseInstance[] {
  const byId = new Map(defs.map((d) => [d.id, d]));
  const next = new Map<string, number>();
  const seen = new Map<string, Set<string>>();
  const out: ExerciseInstance[] = [];
  for (const item of items) {
    const def = byId.get(item.generator);
    if (!def) throw new Error(`Unknown generator "${item.generator}"`);
    if (!Number.isInteger(item.level) || item.level < 0 || item.level >= def.levels) throw new Error(`Invalid level ${item.level} for ${item.generator} (it has ${def.levels})`);
    if (!def.formats.includes(item.format)) throw new Error(`${item.generator} does not support the "${item.format}" format`);
    if (!Number.isInteger(item.count) || item.count < 1 || item.count > MAX_ITEM_COUNT) {
      throw new Error(`Invalid count ${item.count} for ${item.generator} (expected 1 to ${MAX_ITEM_COUNT})`);
    }
    const key = `${item.generator}/L${item.level}/${item.format}`;
    const used = seen.get(key) ?? new Set<string>();
    seen.set(key, used);
    let index = next.get(key) ?? 0;
    let budget = item.count * LOOKAHEAD_PER_EXERCISE;
    for (let made = 0; made < item.count; ) {
      const inst = generate(def, { seed, level: item.level, format: item.format, index: index++ });
      const fp = fingerprint(inst);
      if (used.has(fp) && budget-- > 0) continue;
      used.add(fp);
      out.push(inst);
      made++;
    }
    next.set(key, index);
  }
  return out;
}
