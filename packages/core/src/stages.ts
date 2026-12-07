/**
 * Stages: one curriculum-neutral scale of how advanced a level of an exercise is, from kindergarten to university.
 *
 * Based on UNESCO's International Standard Classification of Education (ISCED 2011): early childhood (ISCED 0),
 * primary (1), lower secondary (2), upper secondary (3), and two university stages (first years of a bachelor's
 * degree, and later courses). In Colombia these are transición, básica primaria (grades 1 to 5), básica secundaria
 * (6 to 9) and media (10 and 11). Grades are not stages: each country puts a skill in its own grade, so grades live
 * in curriculum files (`@exammaker/curriculum`), and a stage says where the content typically sits.
 *
 * A level is labelled with the stage where its content is typically taught: "primary" when a student usually
 * meets it by the end of primary school, "lower-secondary" for the first years of secondary school, and so on.
 */
import type { Level } from "./types.js";

export type Stage = "early-childhood" | "primary" | "lower-secondary" | "upper-secondary" | "university-intro" | "university-advanced";

/** Every stage, from the earliest. */
export const STAGES: readonly Stage[] = ["early-childhood", "primary", "lower-secondary", "upper-secondary", "university-intro", "university-advanced"];

export const isStage = (value: unknown): value is Stage => typeof value === "string" && (STAGES as readonly string[]).includes(value);

/** Position of a stage on the scale (0 = early childhood), for sorting and ranges. */
export const stageRank = (stage: Stage): number => STAGES.indexOf(stage);

/** What a generator says about one of its levels. */
export interface LevelInfo {
  /** Where the content of this level is typically taught. */
  stage: Stage;
}

/**
 * The stage of each level of a generator, easiest first, or null when the generator does not declare them.
 * (`levelInfo` is optional so that third-party definitions written before it keep working.)
 */
export function stagesOf(def: { levels: number; levelInfo?: readonly LevelInfo[] }): Stage[] | null {
  return def.levelInfo ? def.levelInfo.map((l) => l.stage) : null;
}

/** The stage of one level, or null when the generator does not declare stages. */
export function stageOf(def: { levels: number; levelInfo?: readonly LevelInfo[] }, level: Level): Stage | null {
  return def.levelInfo?.[level]?.stage ?? null;
}
