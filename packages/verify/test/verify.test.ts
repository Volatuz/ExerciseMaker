import { describe, expect, it } from "vitest";
import { defineExercise, rat } from "@exammaker/core";
import { checkDeterminism, fuzz } from "../src/index.js";

/** Meta-tests: the harness must catch broken generators, otherwise a green run means nothing. */
const base = (over: Record<string, unknown>) =>
  defineExercise({
    id: "test.broken",
    topic: "test",
    tags: [],
    curriculum: [],
    description: "",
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
    expect(fuzz(def, { seeds: 5, oracle, levels: [0] }).failures.length).toBe(5);
  });
  it("flags a wrong answer through the oracle", () => {
    const def = defineExercise({ ...base({}), generate: (c) => { const b = base({}).generate(c)!; return { ...b, params: { v: 0 } }; } });
    expect(fuzz(def, { seeds: 5, oracle }).failures[0]?.problems.join()).toContain("oracle");
  });
  it("flags NaN values", () => {
    const def = defineExercise({ ...base({}), generate: (c) => ({ ...base({}).generate(c)!, params: { v: Number.NaN } }) });
    expect(fuzz(def, { seeds: 3, oracle: () => null, levels: [0] }).failures.length).toBe(3);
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
  it("flags Math.random use", () => {
    const def = defineExercise({ ...base({}), generate: (c) => { Math.random(); return base({}).generate(c); } });
    expect(checkDeterminism(def, 0, ["a"]).join()).toContain("Math.random");
  });
});
