import { MAX_ITEM_COUNT } from "@exammaker/core";
import type { ExamItem, Level, ResponseFormat } from "@exammaker/core";
import { fitToGenerator, normalizeSeed, type GeneratorInfo } from "./practice.js";

/**
 * Exam-builder state and its URL form. Pure: no DOM, no randomness.
 *
 * Hash: `#view=exam&lang=<l>&seed=<s>&key=<0|1>&title=<t>&q=<generator>_<level>_<count>_<format>&q=...`.
 * Generator ids and format names never contain "_" (see defineExercise), so it is a safe separator. A `q` without
 * a format (links made before formats existed) uses the generator's default format. The names differ from the
 * practice hash (g, l, s) so neither parser picks up the other's values.
 */

export interface ExamPlan {
  /** Exercises in exam order. A generator, level and format appear together at most once; adding them again raises the count. */
  rows: ExamItem[];
  seed: string;
  /** Empty means "use the localised default title". */
  title: string;
  /** Print the answer key and worked solutions after the questions. */
  key: boolean;
}

export const MAX_ROWS = 40;
export const MAX_QUESTIONS = 200;
export const MAX_TITLE_LENGTH = 120;
export { MAX_ITEM_COUNT };

export const emptyPlan = (): ExamPlan => ({ rows: [], seed: "1", title: "", key: true });

export const totalQuestions = (rows: readonly ExamItem[]) => rows.reduce((n, r) => n + r.count, 0);

/** Largest count row `index` may have without the exam passing MAX_QUESTIONS (or MAX_ITEM_COUNT). */
export function maxCountFor(rows: readonly ExamItem[], index: number): number {
  const others = totalQuestions(rows) - (rows[index]?.count ?? 0);
  return Math.max(0, Math.min(MAX_ITEM_COUNT, MAX_QUESTIONS - others));
}

export type AddResult = { rows: ExamItem[]; added: number; index: number };

const sameRow = (a: ExamItem, b: Pick<ExamItem, "generator" | "level" | "format">) => a.generator === b.generator && a.level === b.level && a.format === b.format;

/**
 * Add `count` exercises of a generator, level and format. An existing row with the same three grows instead
 * of a duplicate row appearing. The count is reduced to what the limits allow; `added` is what was actually added
 * (0 when the exam is full, in which case `rows` is unchanged and `index` is -1 unless the row exists).
 */
export function addRow(rows: readonly ExamItem[], item: ExamItem): AddResult {
  const at = rows.findIndex((r) => sameRow(r, item));
  if (at >= 0) {
    const room = maxCountFor(rows, at) - rows[at]!.count;
    const added = Math.max(0, Math.min(item.count, room));
    return { rows: rows.map((r, i) => (i === at ? { ...r, count: r.count + added } : r)), added, index: at };
  }
  const room = rows.length >= MAX_ROWS ? 0 : Math.min(MAX_ITEM_COUNT, MAX_QUESTIONS - totalQuestions(rows));
  const added = Math.max(0, Math.min(item.count, room));
  if (added === 0) return { rows: [...rows], added: 0, index: -1 };
  return { rows: [...rows, { ...item, count: added }], added, index: rows.length };
}

/** Set a row's count, clamped to 1..maxCountFor. */
export function setCount(rows: readonly ExamItem[], index: number, count: number): ExamItem[] {
  const c = Math.max(1, Math.min(Math.trunc(Number.isFinite(count) ? count : 1), maxCountFor(rows, index)));
  return rows.map((r, i) => (i === index ? { ...r, count: c } : r));
}

/**
 * Change a row's level and/or format. If another row already has that generator, level and format, the two merge
 * (counts add up to the limits) at the position of the earlier one. Returns the new rows and the index of the
 * changed row.
 */
export function updateRow(rows: readonly ExamItem[], index: number, change: { level?: Level; format?: ResponseFormat }): { rows: ExamItem[]; index: number } {
  const row = rows[index];
  if (!row) return { rows: [...rows], index };
  const next: ExamItem = { ...row, ...change };
  if (sameRow(row, next)) return { rows: [...rows], index };
  const twin = rows.findIndex((r, i) => i !== index && sameRow(r, next));
  if (twin < 0) return { rows: rows.map((r, i) => (i === index ? next : r)), index };
  const keep = Math.min(twin, index);
  const merged: ExamItem = { ...next, count: Math.min(MAX_ITEM_COUNT, rows[twin]!.count + row.count) };
  const out = rows.flatMap((r, i) => (i === keep ? [merged] : i === twin || i === index ? [] : [r]));
  return { rows: out, index: keep };
}

export const setLevel = (rows: readonly ExamItem[], index: number, level: Level) => updateRow(rows, index, { level });
export const setFormat = (rows: readonly ExamItem[], index: number, format: ResponseFormat) => updateRow(rows, index, { format });

export function removeRow(rows: readonly ExamItem[], index: number): ExamItem[] {
  return rows.filter((_, i) => i !== index);
}

/** Swap row `index` with its neighbour `index + by` (by = -1 or 1). Out-of-range moves return the rows unchanged. */
export function moveRow(rows: readonly ExamItem[], index: number, by: -1 | 1): ExamItem[] {
  const j = index + by;
  if (index < 0 || index >= rows.length || j < 0 || j >= rows.length) return [...rows];
  const out = [...rows];
  [out[index], out[j]] = [out[j]!, out[index]!];
  return out;
}

export function isExamHash(hash: string): boolean {
  return new URLSearchParams(hash.replace(/^#/, "")).get("view") === "exam";
}

export interface PlanConstraints {
  generators: readonly GeneratorInfo[];
}

/**
 * Parse the exam part of a hash. Invalid rows (unknown generator, a level or format it lacks) are dropped;
 * repeated generator/level/format rows merge; counts are
 * clamped so the plan always respects MAX_ROWS, MAX_ITEM_COUNT and MAX_QUESTIONS. Missing or invalid seed and
 * title fall back to `defaults`.
 */
export function parsePlan(hash: string, defaults: ExamPlan, c: PlanConstraints): ExamPlan {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  let rows: ExamItem[] = [];
  for (const raw of q.getAll("q")) {
    const m = /^([^_]+)_(\d)_(\d{1,4})(?:_([a-z-]+))?$/.exec(raw);
    if (!m) continue;
    const [, generator, l, n, f] = m;
    const info = c.generators.find((g) => g.id === generator);
    const level = Number(l);
    const count = Number(n);
    if (!info || level >= info.levels || count < 1 || (f !== undefined && !(info.formats as readonly string[]).includes(f))) continue;
    rows = addRow(rows, { generator: info.id, ...fitToGenerator(info, level, f ?? null), count }).rows;
  }
  const seed = normalizeSeed(q.get("seed") ?? "");
  const title = q.get("title");
  const key = q.get("key");
  return {
    rows: q.has("q") ? rows : defaults.rows.map((r) => ({ ...r })),
    seed: seed ?? defaults.seed,
    title: title !== null ? normalizeTitle(title) : defaults.title,
    key: key === "0" ? false : key === "1" ? true : defaults.key,
  };
}

export function serializePlan(p: ExamPlan, locale: string): string {
  const q = new URLSearchParams({ view: "exam", lang: locale, seed: p.seed, key: p.key ? "1" : "0" });
  if (p.title) q.set("title", p.title);
  for (const r of p.rows) q.append("q", `${r.generator}_${r.level}_${r.count}_${r.format}`);
  return `#${q.toString()}`;
}

/** Collapse whitespace and cut to MAX_TITLE_LENGTH characters. */
export function normalizeTitle(raw: string): string {
  return [...raw.replace(/\s+/g, " ").trim()].slice(0, MAX_TITLE_LENGTH).join("");
}

