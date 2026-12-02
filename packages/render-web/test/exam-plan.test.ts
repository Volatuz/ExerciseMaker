import { describe, expect, it } from "vitest";
import type { ExamItem, ResponseFormat } from "@exammaker/core";
import {
  addRow, emptyPlan, isExamHash, MAX_ITEM_COUNT, MAX_QUESTIONS, MAX_ROWS, MAX_TITLE_LENGTH, maxCountFor, moveRow, normalizeTitle,
  parsePlan, parseState, removeRow, serializePlan, setCount, setFormat, setLevel, totalQuestions, type ExamPlan, type PracticeState,
} from "../src/index.js";
import { locales } from "../src/app/setup.js";
import { generators } from "./fixtures.js";

const ids = generators.map((g) => g.id);
const [A, B, C] = ids as [string, string, string];
/** A row in the exercise's default answer type unless another is given. */
const row = (generator: string, level: 0 | 1 | 2 | 3 | 4, count: number, format?: ResponseFormat): ExamItem => ({ generator, level, format: format ?? generators.find((g) => g.id === generator)?.formats[0] ?? "choice", count });
const five = generators.find((g) => g.levels === 5)!;
const single = generators.find((g) => g.levels === 1)!;

describe("exam plan rows", () => {
  it("adds rows in order and merges a repeated generator and level into the existing row", () => {
    let r = addRow([], row(A, 0, 3));
    expect(r).toEqual({ rows: [row(A, 0, 3)], added: 3, index: 0 });
    r = addRow(r.rows, row(B, 1, 2));
    r = addRow(r.rows, row(A, 1, 1));
    r = addRow(r.rows, row(A, 0, 4));
    expect(r.rows).toEqual([row(A, 0, 7), row(B, 1, 2), row(A, 1, 1)]);
    expect(r).toMatchObject({ added: 4, index: 0 });
    // Another answer type is another row.
    r = addRow(r.rows, row(A, 0, 2, "true-false"));
    expect(r.rows).toEqual([row(A, 0, 7), row(B, 1, 2), row(A, 1, 1), row(A, 0, 2, "true-false")]);
  });

  it("never passes MAX_ITEM_COUNT per row, MAX_QUESTIONS in total or MAX_ROWS rows", () => {
    expect(addRow([row(A, 0, MAX_ITEM_COUNT - 2)], row(A, 0, 10))).toMatchObject({ added: 2, rows: [row(A, 0, MAX_ITEM_COUNT)] });
    const full = Array.from({ length: MAX_QUESTIONS / MAX_ITEM_COUNT }, (_, i) => row(ids[i % ids.length]!, (i % 3) as 0 | 1 | 2, MAX_ITEM_COUNT));
    expect(totalQuestions(full)).toBe(MAX_QUESTIONS);
    expect(addRow(full, row(C, 1, 1))).toEqual({ rows: full, added: 0, index: -1 });
    expect(addRow(full, row(C, 2, 1))).toEqual({ rows: full, added: 0, index: 2 });
    const nearly = [...full.slice(1), row(A, 2, MAX_ITEM_COUNT - 5)];
    expect(addRow(nearly, row(B, 2, 9)).added).toBe(5);
    // addRow does not check ids (the UI and parsePlan only offer known ones), so stand-ins are fine here.
    const many = Array.from({ length: MAX_ROWS }, (_, i) => row(`t.g${i}`, 0, 1));
    expect(addRow(many, row("x.new", 0, 1)).added).toBe(0);
  });

  it("setCount clamps to 1..the room left", () => {
    const rows = [row(A, 0, 10), row(B, 0, 10)];
    expect(setCount(rows, 1, 0)[1]!.count).toBe(1);
    expect(setCount(rows, 1, 7.9)[1]!.count).toBe(7);
    expect(setCount(rows, 1, 999)[1]!.count).toBe(MAX_ITEM_COUNT);
    expect(setCount([row(A, 0, 50), row(B, 0, 50), row(C, 0, 50), row(A, 1, 45), row(B, 1, 1)], 4, 40)[4]!.count).toBe(5);
    expect(maxCountFor([row(A, 0, 50), row(B, 0, 50), row(C, 0, 50), row(A, 1, 50)], 3)).toBe(50);
  });

  it("setLevel changes a row, or merges it into a row that already has that level", () => {
    expect(setLevel([row(A, 0, 2), row(B, 0, 1)], 0, 2)).toEqual({ rows: [row(A, 2, 2), row(B, 0, 1)], index: 0 });
    expect(setLevel([row(A, 1, 2), row(B, 0, 1), row(A, 0, 3)], 2, 1)).toEqual({ rows: [row(A, 1, 5), row(B, 0, 1)], index: 0 });
    expect(setLevel([row(A, 0, 3), row(B, 0, 1), row(A, 1, 2)], 0, 1)).toEqual({ rows: [row(A, 1, 5), row(B, 0, 1)], index: 0 });
  });

  it("setFormat changes a row, or merges it into a row that already has that level and format", () => {
    expect(setFormat([row(A, 0, 2), row(B, 0, 1)], 0, "true-false")).toEqual({ rows: [row(A, 0, 2, "true-false"), row(B, 0, 1)], index: 0 });
    expect(setFormat([row(A, 0, 2, "true-false"), row(B, 0, 1), row(A, 0, 3)], 2, "true-false")).toEqual({ rows: [row(A, 0, 5, "true-false"), row(B, 0, 1)], index: 0 });
    expect(setFormat([row(A, 0, 2), row(B, 0, 1)], 0, row(A, 0, 2).format)).toEqual({ rows: [row(A, 0, 2), row(B, 0, 1)], index: 0 });
    // Same format, other level: no merge.
    expect(setFormat([row(A, 0, 2), row(A, 1, 1, "open")], 0, "open").rows).toHaveLength(2);
  });

  it("moves and removes rows", () => {
    const rows = [row(A, 0, 1), row(B, 0, 2), row(C, 0, 3)];
    expect(moveRow(rows, 0, 1)).toEqual([row(B, 0, 2), row(A, 0, 1), row(C, 0, 3)]);
    expect(moveRow(rows, 2, -1)).toEqual([row(A, 0, 1), row(C, 0, 3), row(B, 0, 2)]);
    expect(moveRow(rows, 0, -1)).toEqual(rows);
    expect(moveRow(rows, 2, 1)).toEqual(rows);
    expect(removeRow(rows, 1)).toEqual([row(A, 0, 1), row(C, 0, 3)]);
  });

  it("normalizes titles", () => {
    expect(normalizeTitle("  Parcial \n  1  ")).toBe("Parcial 1");
    expect([...normalizeTitle("é".repeat(500))]).toHaveLength(MAX_TITLE_LENGTH);
  });
});

describe("exam plan in the URL hash", () => {
  const c = { generators };
  const plan: ExamPlan = { rows: [row(A, 1, 3), row(B, 0, 2, "true-false"), row(five.id, 4, 1, five.formats[1])], seed: "abc 1.5", title: "Parcial & 1 · Álgebra", key: false };

  it("round-trips through the hash", () => {
    const hash = serializePlan(plan, "es");
    expect(isExamHash(hash)).toBe(true);
    expect(parsePlan(hash, emptyPlan(), c)).toEqual(plan);
    expect(new URLSearchParams(hash.slice(1)).get("lang")).toBe("es");
  });

  it("drops invalid rows, merges repeats and clamps counts", () => {
    const hash = `#view=exam&q=${A}_1_3&q=nope.x_0_1&q=${A}_7_1&q=${B}_0_0&q=${A}_1_2_${row(A, 0, 1).format}&q=${C}_2_999&q=garbage&q=${A}_0_1_match&q=${single.id}_1_1&seed=%20%20`;
    expect(parsePlan(hash, emptyPlan(), c)).toEqual({ rows: [row(A, 1, 5), row(C, 2, MAX_ITEM_COUNT)], seed: "1", title: "", key: true });
  });

  it("reads rows without a format (older links) as the exercise's default format", () => {
    expect(parsePlan(`#view=exam&q=${five.id}_3_2`, emptyPlan(), c).rows).toEqual([row(five.id, 3, 2, five.formats[0])]);
    expect(parsePlan(`#view=exam&q=${A}_2_2`, emptyPlan(), c).rows).toEqual([row(A, 2, 2)]);
  });

  it("falls back to the defaults for missing fields", () => {
    expect(parsePlan("#view=exam", plan, c)).toEqual(plan);
    expect(parsePlan("", emptyPlan(), c)).toEqual(emptyPlan());
    expect(isExamHash("#g=x&l=1")).toBe(false);
  });

  it("the practice parser ignores exam parameters except the language", () => {
    const defaults: PracticeState = { generator: A, level: 0, format: "choice", seed: "1", locale: "en" };
    const s = parseState(serializePlan(plan, "es"), defaults, { generators, locales });
    expect(s).toEqual({ ...defaults, locale: "es" });
  });
});
