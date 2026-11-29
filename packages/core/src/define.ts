import { Rng } from "./rng.js";
import type { ExerciseInstance, InstanceBody, Level } from "./types.js";

export interface GeneratorContext {
  rng: Rng;
  level: Level;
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
  /** Return null to reject the draw; the framework redraws from the same stream (still deterministic). */
  generate(ctx: GeneratorContext): InstanceBody | null;
}

const ID_RE = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*)+$/;
const MAX_ATTEMPTS = 500;

export function defineExercise(def: ExerciseDefinition): Readonly<ExerciseDefinition> {
  if (!ID_RE.test(def.id)) throw new Error(`Invalid exercise id "${def.id}" (expected dotted lowercase, e.g. algebra.linear-equations)`);
  return Object.freeze({ ...def });
}

export interface GenerateOptions {
  seed: string | number;
  level: Level;
  /** Position in a batch; combined with the seed so a batch is varied but reproducible. */
  index?: number;
}

export function generate(def: ExerciseDefinition, opts: GenerateOptions): ExerciseInstance {
  const index = opts.index ?? 0;
  const seed = String(opts.seed);
  const id = `${def.id}/L${opts.level}/${seed}/${index}`;
  const rng = new Rng(id);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const body = def.generate({ rng, level: opts.level });
    if (!body) continue;
    return {
      schemaVersion: 1,
      id,
      generator: def.id,
      seed,
      index,
      level: opts.level,
      difficulty: opts.level,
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
