import { Rng } from "./rng.js";
import { isStage, stageRank, type LevelInfo } from "./stages.js";
import { schemaVersionOf } from "./schema.js";
import { FORMAT_ANSWER_KINDS, levelRange, MAX_LEVELS, RESPONSE_FORMATS } from "./types.js";
import type { ExerciseInstance, InstanceBody, Level, LevelCount, ResponseFormat } from "./types.js";

export interface GeneratorContext {
  rng: Rng;
  level: Level;
  /**
   * The requested response format, one of the definition's `formats`. Generators that only use the standard
   * formats (choice, open, true-false) can ignore it: those formats share one body, so the same seed asks the same
   * question in each of them.
   */
  format: ResponseFormat;
}

export interface ExerciseDefinition {
  /** Stable dotted id, e.g. "combinatorics.combinations". Never rename once published. */
  id: string;
  /** Topic path, e.g. "statistics.combinatorics". */
  topic: string;
  tags: string[];
  /** Free-form curriculum codes, e.g. "US.CCSS.HSS-CP.B.9". */
  curriculum: string[];
  /** English summary, for `exammaker list` and docs. */
  description: string;
  /** How many difficulty levels the generator has, 1 to 5. Levels are numbered from 0 (easiest). */
  levels: LevelCount;
  /**
   * Response formats the generator supports, the default first. Use STANDARD_FORMATS (choice, open, true-false)
   * for an answer with three distractors; multi-select, order and match need the generator to build that answer
   * when `ctx.format` asks for it.
   */
  formats: readonly ResponseFormat[];
  /**
   * What the exercise practises: ids in the skill graph (`@exammaker/curriculum`), the main skill first, e.g.
   * "math.number.fractions.operations". Optional for third-party definitions; every pack in this repository
   * declares it (a test checks that each id exists).
   */
  skills?: readonly string[];
  /**
   * One entry per level, easiest first: the stage where that level's content is typically taught (see
   * `stages.ts`). Optional for third-party definitions; every pack in this repository declares it.
   */
  levelInfo?: readonly LevelInfo[];
  /** Return null to reject the draw; the framework redraws from the same stream (still deterministic). */
  generate(ctx: GeneratorContext): InstanceBody | null;
}

const ID_RE = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*)+$/;
/** A skill id: one or more dotted lowercase segments, the subject first ("math", "math.algebra.linear-equations"). */
export const SKILL_ID_RE = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)*$/;
const MAX_ATTEMPTS = 500;

export function defineExercise(def: ExerciseDefinition): Readonly<ExerciseDefinition> {
  if (!ID_RE.test(def.id)) throw new Error(`Invalid exercise id "${def.id}" (expected dotted lowercase, e.g. algebra.linear-equations)`);
  if (!Number.isInteger(def.levels) || def.levels < 1 || def.levels > MAX_LEVELS) throw new Error(`${def.id}: levels must be 1 to ${MAX_LEVELS} (got ${def.levels})`);
  if (def.formats.length === 0) throw new Error(`${def.id}: declare at least one response format`);
  for (const f of def.formats) if (!RESPONSE_FORMATS.includes(f)) throw new Error(`${def.id}: unknown response format "${f}"`);
  if (new Set(def.formats).size !== def.formats.length) throw new Error(`${def.id}: a response format is listed twice`);
  const extra: Pick<ExerciseDefinition, "skills" | "levelInfo"> = {};
  if (def.skills !== undefined) {
    if (def.skills.length === 0) throw new Error(`${def.id}: skills, when given, must list at least one skill`);
    for (const s of def.skills) if (!SKILL_ID_RE.test(s)) throw new Error(`${def.id}: invalid skill id "${s}"`);
    if (new Set(def.skills).size !== def.skills.length) throw new Error(`${def.id}: a skill is listed twice`);
    extra.skills = Object.freeze([...def.skills]);
  }
  if (def.levelInfo !== undefined) {
    if (def.levelInfo.length !== def.levels) throw new Error(`${def.id}: levelInfo has ${def.levelInfo.length} entries for ${def.levels} level(s)`);
    for (const [i, info] of def.levelInfo.entries()) {
      if (!isStage(info?.stage)) throw new Error(`${def.id}: level ${i} has an unknown stage "${String(info?.stage)}"`);
      // Levels only get harder, so a later level never sits at an earlier stage.
      if (i > 0 && stageRank(info.stage) < stageRank(def.levelInfo[i - 1]!.stage)) throw new Error(`${def.id}: level ${i} (${info.stage}) is at an earlier stage than level ${i - 1}`);
    }
    extra.levelInfo = Object.freeze(def.levelInfo.map((info) => Object.freeze({ stage: info.stage })));
  }
  return Object.freeze({ ...def, formats: Object.freeze([...def.formats]), ...extra });
}

/** The levels of a generator, easiest first. */
export const levelsOf = (def: Pick<ExerciseDefinition, "levels">): Level[] => levelRange(def.levels);

/** The format a generator uses when none is asked for. */
export const defaultFormat = (def: Pick<ExerciseDefinition, "formats">): ResponseFormat => def.formats[0] ?? "choice";

export interface GenerateOptions {
  seed: string | number;
  level: Level;
  /** Position in a batch; combined with the seed so a batch is varied but reproducible. */
  index?: number;
  /** Default: the generator's first format. */
  format?: ResponseFormat;
}

export function generate(def: ExerciseDefinition, opts: GenerateOptions): ExerciseInstance {
  const index = opts.index ?? 0;
  const seed = String(opts.seed);
  const format = opts.format ?? defaultFormat(def);
  if (!Number.isInteger(opts.level) || opts.level < 0 || opts.level >= def.levels) throw new Error(`${def.id} has ${def.levels} level(s); level ${opts.level} does not exist`);
  if (!def.formats.includes(format)) throw new Error(`${def.id} does not support the "${format}" format (it supports ${def.formats.join(", ")})`);
  // The random stream depends on generator, level, seed and index only, so choice, open and true-false versions
  // of a seed ask the same question. The id also names any other format, so it stays unique.
  const base = `${def.id}/L${opts.level}/${seed}/${index}`;
  const id = format === "choice" ? base : `${base}/${format}`;
  const rng = new Rng(base);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const body = def.generate({ rng, level: opts.level, format });
    if (!body) continue;
    if (!FORMAT_ANSWER_KINDS[format].includes(body.answer.kind)) {
      throw new Error(`${def.id} returned a "${body.answer.kind}" answer for the "${format}" format (expected ${FORMAT_ANSWER_KINDS[format].join(" or ")})`);
    }
    return {
      // 2 unless the body uses something only v3 has (schema.ts), so existing exercises never change version.
      schemaVersion: schemaVersionOf(body),
      id,
      generator: def.id,
      seed,
      index,
      level: opts.level,
      levels: def.levels,
      format,
      topic: def.topic,
      tags: [...def.tags],
      curriculum: [...def.curriculum],
      ...Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined)),
    } as ExerciseInstance;
  }
  throw new Error(`Generator ${def.id} rejected ${MAX_ATTEMPTS} consecutive draws at level ${opts.level} (seed ${seed})`);
}

export function generateMany(def: ExerciseDefinition, opts: GenerateOptions & { count: number }): ExerciseInstance[] {
  return Array.from({ length: opts.count }, (_, i) => generate(def, { ...opts, index: (opts.index ?? 0) + i }));
}
