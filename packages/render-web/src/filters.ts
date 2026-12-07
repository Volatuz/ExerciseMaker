import { STAGES, stagesOf, type ExerciseDefinition, type Level, type Stage } from "@exammaker/core";
import { frameworks, generatorsForGrade } from "@exammaker/curriculum";

/**
 * Filters over the exercise pickers: the stage of a level (curriculum-neutral), and a grade of a curriculum
 * framework (Colombia grade 6, US grade 5...). Both empty shows every exercise.
 */
export interface ExerciseFilter {
  stage: Stage | null;
  grade: { framework: string; grade: string } | null;
}

export const NO_FILTER: ExerciseFilter = Object.freeze({ stage: null, grade: null });

export const isFiltering = (f: ExerciseFilter): boolean => f.stage !== null || f.grade !== null;

/** The ids of the generators a filter keeps, in the order given. */
export function filterIds(generators: readonly ExerciseDefinition[], f: ExerciseFilter): string[] {
  const inGrade = f.grade ? new Set(generatorsForGrade(f.grade.framework, f.grade.grade)) : null;
  return generators.filter((g) => (!f.stage || (stagesOf(g) ?? []).includes(f.stage)) && (!inGrade || inGrade.has(g.id))).map((g) => g.id);
}

/** The stages at least one level of these generators has, earliest first. */
export function stageOptions(generators: readonly ExerciseDefinition[]): Stage[] {
  const present = new Set(generators.flatMap((g) => stagesOf(g) ?? []));
  return STAGES.filter((s) => present.has(s));
}

/** Each framework with its grades that list at least one of these generators; frameworks with none are left out. */
export function gradeOptions(generators: readonly ExerciseDefinition[]): { framework: string; grades: string[] }[] {
  const ids = new Set(generators.map((g) => g.id));
  return frameworks
    .map((f) => ({ framework: f.id, grades: f.grades.filter((g) => generatorsForGrade(f.id, g.id).some((id) => ids.has(id))).map((g) => g.id) }))
    .filter((f) => f.grades.length > 0);
}

/** The easiest level of a generator at a stage, or null when none is. */
export function firstLevelAt(def: ExerciseDefinition, stage: Stage): Level | null {
  const i = (stagesOf(def) ?? []).indexOf(stage);
  return i < 0 ? null : (i as Level);
}

/** A grade as one select value, "CO.MEN:6", and back. */
export const gradeValue = (g: { framework: string; grade: string }): string => `${g.framework}:${g.grade}`;
export function parseGradeValue(value: string): { framework: string; grade: string } | null {
  const i = value.lastIndexOf(":");
  return i > 0 && i < value.length - 1 ? { framework: value.slice(0, i), grade: value.slice(i + 1) } : null;
}

/**
 * The filter after one of its two parts changed. When the combination keeps no exercise (say, a primary-school
 * grade and the upper-secondary stage), the other part is cleared, so the pickers are never empty.
 */
export function changeFilter(generators: readonly ExerciseDefinition[], current: ExerciseFilter, change: Partial<ExerciseFilter>): ExerciseFilter {
  const next: ExerciseFilter = { ...current, ...change };
  if (filterIds(generators, next).length > 0) return next;
  return "stage" in change ? { stage: next.stage, grade: null } : { stage: null, grade: next.grade };
}
