import { describe, expect, it } from "vitest";
import { assembleExam, defineExercise, generate, MAX_ITEM_COUNT } from "../src/index.js";
import type { ExerciseDefinition, ExerciseInstance } from "../src/index.js";

/** A generator with `size` distinct exercises per level: x + n = ?, n drawn from 1..size. */
const tiny = (size: number): ExerciseDefinition =>
  defineExercise({
    id: `test.tiny${size}`,
    topic: "test",
    tags: [],
    curriculum: [],
    description: "tiny",
    levels: 3,
    formats: ["choice", "open"],
    generate: ({ rng, level }) => {
      const n = rng.int(1, size);
      return {
        prompt: { key: "p", params: { n } },
        params: { n, level },
        answer: { kind: "rational", value: { num: n, den: 1 }, display: String(n), equivalence: "value" },
        distractors: [{ display: String(n + 1), errorType: "off" }],
        hints: {},
        solution: [],
      };
    },
  });

const big = tiny(1_000_000);
const small = tiny(3);
const defs = [big, small];
const ns = (xs: ExerciseInstance[]) => xs.map((x) => (x.params as { n: number }).n);

describe("assembleExam", () => {
  it("is deterministic and keeps plan order", () => {
    const plan = [
      { generator: small.id, level: 1 as const, format: "choice" as const, count: 2 },
      { generator: big.id, level: 0 as const, format: "choice" as const, count: 3 },
    ];
    const a = assembleExam(defs, plan, "s");
    expect(assembleExam(defs, plan, "s")).toEqual(a);
    expect(a.map((x) => x.generator)).toEqual([small.id, small.id, big.id, big.id, big.id]);
    expect(a.map((x) => x.level)).toEqual([1, 1, 0, 0, 0]);
    expect(assembleExam(defs, plan, "other")).not.toEqual(a);
  });

  it("matches generate() index by index when there are no repeats (same exam as the CLI --n)", () => {
    const got = assembleExam(defs, [{ generator: big.id, level: 2, format: "choice" as const, count: 5 }], 9);
    expect(got).toEqual(Array.from({ length: 5 }, (_, index) => generate(big, { seed: 9, level: 2, index })));
  });

  it("a repeated generator and level continues the sequence instead of copying it", () => {
    const got = assembleExam(defs, [
      { generator: big.id, level: 0, format: "choice" as const, count: 2 },
      { generator: big.id, level: 1, format: "choice" as const, count: 1 },
      { generator: big.id, level: 0, format: "choice" as const, count: 2 },
    ], "r");
    expect(got.filter((x) => x.level === 0).map((x) => x.index)).toEqual([0, 1, 2, 3]);
    expect(new Set(got.map((x) => x.id)).size).toBe(5);
  });

  it("skips repeated exercises while new ones exist, then allows repeats instead of failing", () => {
    const three = assembleExam(defs, [{ generator: small.id, level: 0, format: "choice" as const, count: 3 }], "d");
    expect(ns(three).sort()).toEqual([1, 2, 3]);
    const many = assembleExam(defs, [{ generator: small.id, level: 0, format: "choice" as const, count: 7 }], "d");
    expect(many).toHaveLength(7);
    expect(ns(many.slice(0, 3)).sort()).toEqual([1, 2, 3]);
  });

  it("rejects unknown generators and bad counts or levels", () => {
    expect(() => assembleExam(defs, [{ generator: "nope.x", level: 0, format: "choice" as const, count: 1 }], 1)).toThrow(/Unknown generator/);
    for (const count of [0, -1, 1.5, MAX_ITEM_COUNT + 1]) expect(() => assembleExam(defs, [{ generator: big.id, level: 0, format: "choice" as const, count }], 1)).toThrow(/Invalid count/);
    expect(() => assembleExam(defs, [{ generator: big.id, level: 3, format: "choice" as const, count: 1 }], 1)).toThrow(/Invalid level/);
    expect(() => assembleExam(defs, [{ generator: big.id, level: 0, format: "match", count: 1 }], 1)).toThrow(/does not support the "match" format/);
  });

  it("keeps a separate sequence per format, and passes the format on", () => {
    const got = assembleExam(defs, [
      { generator: big.id, level: 0, format: "choice", count: 2 },
      { generator: big.id, level: 0, format: "open", count: 2 },
    ], "f");
    expect(got.map((x) => x.format)).toEqual(["choice", "choice", "open", "open"]);
    expect(got.map((x) => x.index)).toEqual([0, 1, 0, 1]);
    // Same seed, level and index: the open version asks the same question as the choice one.
    expect(got[2]!.params).toEqual(got[0]!.params);
  });

  it("an empty plan is an empty exam", () => {
    expect(assembleExam(defs, [], 1)).toEqual([]);
  });
});
