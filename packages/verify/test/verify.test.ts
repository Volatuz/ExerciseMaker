import { describe, expect, it } from "vitest";
import { defineExercise, generate, rat } from "@exammaker/core";
import { checkDeterminism, checkInvariants, fuzz } from "../src/index.js";
import type { ExerciseDefinition } from "@exammaker/core";

/** Meta-tests: the harness must catch broken generators, otherwise a green run means nothing. */
const base = (over: Record<string, unknown>) =>
  defineExercise({
    id: "test.broken",
    topic: "test",
    tags: [],
    curriculum: [],
    description: "",
    levels: 3,
    formats: ["choice", "open", "true-false"],
    generate: ({ rng }) => {
      const v = rng.int(2, 50);
      return {
        prompt: { key: "p" },
        params: { v },
        answer: { kind: "rational", value: rat(v), display: String(v), equivalence: "value" },
        distractors: [v + 1, v + 2, v + 3].map((d) => ({ display: String(d), errorType: "arithmetic" })),
        hints: { arithmetic: { key: "h" } },
        solution: [{ message: { key: "s" } }],
        ...over,
      } as never;
    },
  });

const oracle = (inst: { params: Record<string, unknown>; answer: any }) => (inst.answer.value.num === inst.params.v ? null : "wrong answer");

describe("verify harness", () => {
  it("accepts a correct generator", () => {
    expect(fuzz(base({}), { seeds: 50, oracle }).failures).toEqual([]);
  });
  it("flags a distractor equal to the answer", () => {
    const def = defineExercise({ ...base({}), generate: (c) => ({ ...base({}).generate(c)!, distractors: [1, 2, 3].map((d) => ({ display: "7", errorType: "arithmetic" })) }) });
    expect(fuzz(def, { seeds: 5, oracle, levels: [0], formats: ["choice"] }).failures.length).toBe(5);
  });
  it("flags a wrong answer through the oracle", () => {
    const def = defineExercise({ ...base({}), generate: (c) => { const b = base({}).generate(c)!; return { ...b, params: { v: 0 } }; } });
    expect(fuzz(def, { seeds: 5, oracle }).failures[0]?.problems.join()).toContain("oracle");
  });
  it("flags NaN values", () => {
    const def = defineExercise({ ...base({}), generate: (c) => ({ ...base({}).generate(c)!, params: { v: Number.NaN } }) });
    expect(fuzz(def, { seeds: 3, oracle: () => null, levels: [0], formats: ["choice"] }).failures.length).toBe(3);
  });
  it("flags word-valued display text that has no displayMessage, and accepts it with one", () => {
    const words = (withMessage: boolean) => (c: Parameters<ReturnType<typeof base>["generate"]>[0]) => {
      const b = base({}).generate(c)!;
      const msg = withMessage ? { displayMessage: { key: "none" } } : {};
      return { ...b, distractors: [{ display: "none", errorType: "arithmetic", ...msg }, ...b.distractors.slice(1)] };
    };
    const bad = defineExercise({ ...base({}), generate: words(false) });
    expect(fuzz(bad, { seeds: 3, oracle, levels: [0] }).failures[0]?.problems.join()).toContain("cannot be translated");
    const good = defineExercise({ ...base({}), generate: words(true) });
    expect(fuzz(good, { seeds: 3, oracle, levels: [0] }).failures).toEqual([]);
  });
  it("expects schema v3 exactly when an instance uses a v3 feature", () => {
    const circle = { kind: "plain", viewport: { xMin: 0, xMax: 4, yMin: 0, yMax: 4 }, gridStep: 1, alt: { key: "a" }, elements: [{ type: "circle", center: { x: 2, y: 2 }, radius: 1 }] };
    const v3 = defineExercise({ ...base({}), generate: (c) => ({ ...base({}).generate(c)!, figure: circle }) as never });
    expect(fuzz(v3, { seeds: 3, oracle }).failures).toEqual([]);
    // A version that does not match what the instance uses is flagged both ways.
    const inst = generate(v3, { seed: 1, level: 0 });
    expect(inst.schemaVersion).toBe(3);
    expect(checkInvariants({ ...inst, schemaVersion: 2 })).toContain("schemaVersion must be 3 (it uses figure element circle)");
    const plain = generate(base({}), { seed: 1, level: 0 });
    expect(checkInvariants({ ...plain, schemaVersion: 3 })).toContain("schemaVersion must be 2 (it uses no v3 feature)");
  });

  it("checks every level and format the generator declares", () => {
    const def = defineExercise({ ...base({}), levels: 5 });
    const r = fuzz(def, { seeds: 4, oracle });
    expect(r.failures).toEqual([]);
    expect(r.total).toBe(4 * 5 * 3);
    expect(Object.keys(r.byFormat)).toEqual(["choice", "open", "true-false"]);
    expect(Object.keys(r.byLevel)).toEqual(["0", "1", "2", "3", "4"]);
  });
  it("lets open answers go without distractors, but not choice", () => {
    const none = defineExercise({ ...base({}), generate: (c) => ({ ...base({}).generate(c)!, distractors: [] }) });
    expect(fuzz(none, { seeds: 2, oracle, formats: ["open"] }).failures).toEqual([]);
    expect(fuzz(none, { seeds: 2, oracle, formats: ["choice"] }).failures[0]?.problems.join()).toContain("expected 3 distractors");
  });

  const item = (display: string) => ({ display });
  const custom = (formats: ExerciseDefinition["formats"], answer: unknown, distractors: unknown[] = []) =>
    defineExercise({ ...base({}), formats, generate: (c) => ({ ...base({}).generate(c)!, answer, distractors, params: { v: 0 } }) as never });
  const problemsOf = (def: ExerciseDefinition) => fuzz(def, { seeds: 1, oracle: () => null, levels: [0] }).failures.flatMap((f) => f.problems).join(" / ");

  it("checks multi-select, order and match answers", () => {
    expect(problemsOf(custom(["multi-select"], { kind: "select", options: [{ display: "1", correct: true }, { display: "2", correct: false, errorType: "arithmetic" }, { display: "3", correct: true }] }))).toBe("");
    expect(problemsOf(custom(["multi-select"], { kind: "select", options: [1, 2, 3].map((d) => ({ display: String(d), correct: true })) }))).toContain("at least one correct and one wrong");
    expect(problemsOf(custom(["multi-select"], { kind: "select", options: [{ display: "1", correct: true }, { display: "2", correct: false, errorType: "nohint" }, { display: "3", correct: false }] }))).toContain('no hint for error type "nohint"');
    expect(problemsOf(custom(["order"], { kind: "order", items: [item("3"), item("1"), item("2")], order: [1, 2, 0] }))).toBe("");
    expect(problemsOf(custom(["order"], { kind: "order", items: [item("1"), item("2"), item("3")], order: [0, 1, 2] }))).toContain("already shown in the correct order");
    expect(problemsOf(custom(["order"], { kind: "order", items: [item("1"), item("2"), item("3")], order: [0, 0, 2] }))).toContain("not a permutation");
    expect(problemsOf(custom(["match"], { kind: "match", left: [item("a"), item("b")], right: [item("2"), item("1")], pairs: [1, 0] }))).toBe("");
    expect(problemsOf(custom(["match"], { kind: "match", left: [item("a"), item("b")], right: [item("1"), item("2")], pairs: [0, 0] }))).toContain("different right item");
    expect(problemsOf(custom(["match"], { kind: "match", left: [item("a"), item("b")], right: [item("1"), item("2")], pairs: [0, 1] }))).toContain("same order");
  });
  it("checks multi-part answers and that an answer fits its format", () => {
    const part = (v: number) => ({ kind: "rational", value: { num: v, den: 1 }, display: String(v), equivalence: "value" });
    expect(problemsOf(custom(["open"], { kind: "multi", parts: [{ label: { key: "q" }, answer: part(3) }, { label: { key: "r" }, answer: part(1) }] }))).toBe("");
    expect(problemsOf(custom(["open"], { kind: "multi", parts: [{ label: { key: "q" }, answer: part(3) }, { label: { key: "q" }, answer: part(1) }] }))).toContain("same label");
    expect(problemsOf(custom(["open"], { kind: "multi", parts: [{ label: { key: "q" }, answer: part(3) }] }))).toContain("at least two parts");
    expect(problemsOf(custom(["choice"], { kind: "multi", parts: [] }))).toContain("generator threw");
  });
  it("flags Math.random use", () => {
    const def = defineExercise({ ...base({}), generate: (c) => { Math.random(); return base({}).generate(c); } });
    expect(checkDeterminism(def, 0, ["a"]).join()).toContain("Math.random");
  });
});
