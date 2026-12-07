import { describe, expect, it } from "vitest";
import { Rng, checkAnswer, checkMatch, checkOrder, checkParts, checkSelection, decimalSeparator, defineExercise, generate, levelsOf, localizeDecimals, localizeLatexDecimals, parseRational, rat, schemaVersionOf, STANDARD_FORMATS, V3_FIGURE_ELEMENTS, v3Features, STAGES, isStage, stageOf, stagesOf } from "../src/index.js";
import type { Answer, ExerciseDefinition, ValueAnswer } from "../src/index.js";

type Kind<K extends Answer["kind"]> = Extract<Answer, { kind: K }>;

describe("Rng", () => {
  it("is reproducible and seed-sensitive", () => {
    const a = new Rng("s"), b = new Rng("s"), c = new Rng("t");
    const xs = Array.from({ length: 20 }, () => a.next());
    expect(Array.from({ length: 20 }, () => b.next())).toEqual(xs);
    expect(Array.from({ length: 20 }, () => c.next())).not.toEqual(xs);
  });
  it("golden values never change (changing the PRNG breaks every published seed)", () => {
    const r = new Rng("exammaker");
    expect([r.int(0, 99), r.int(0, 99), r.int(0, 99), r.int(0, 99)]).toMatchInlineSnapshot(`
      [
        70,
        10,
        12,
        21,
      ]
    `);
  });
  it("int is inclusive and uniform-ish", () => {
    const r = new Rng("range");
    const counts = [0, 0, 0];
    for (let i = 0; i < 3000; i++) counts[r.int(1, 3) - 1]!++;
    for (const c of counts) expect(c).toBeGreaterThan(850);
  });
});

describe("parseRational", () => {
  it.each([
    ["3", 3, 1], ["-2/4", -1, 2], ["−0,5", -1, 2], ["1 1/2", 3, 2], ["\\frac{-1}{2}", -1, 2], [" 0.75 ", 3, 4],
  ])("%s", (input, num, den) => expect(parseRational(input)).toEqual({ num, den }));
  it("rejects garbage", () => {
    expect(parseRational("abc")).toBeNull();
    expect(parseRational("1/0")).toBeNull();
  });
});

describe("checkAnswer", () => {
  const half: ValueAnswer = { kind: "rational", value: rat(1, 2), display: "1/2", equivalence: "value" };
  it("accepts equivalent forms under 'value'", () => {
    for (const r of ["1/2", "2/4", "0.5", "0,5", "\\frac{1}{2}"]) expect(checkAnswer(half, r).correct).toBe(true);
    expect(checkAnswer(half, "1/3").correct).toBe(false);
  });
  it("requires lowest terms under 'reduced'", () => {
    const a: ValueAnswer = { ...half, equivalence: "reduced" } as ValueAnswer;
    expect(checkAnswer(a, "1/2").correct).toBe(true);
    expect(checkAnswer(a, "2/4")).toEqual({ correct: false, note: "not-reduced" });
    expect(checkAnswer(a, "0.5").correct).toBe(false);
  });
  it("uses tolerance under 'decimal'", () => {
    const a: ValueAnswer = { kind: "rational", value: rat(1, 3), display: "0.33", equivalence: "decimal", tolerance: 0.01 };
    expect(checkAnswer(a, "0.333").correct).toBe(true);
    expect(checkAnswer(a, "0.4").correct).toBe(false);
  });
  it("handles keywords and multi-part", () => {
    const k: ValueAnswer = { kind: "keyword", accepted: ["undefined"], display: "undefined" };
    expect(checkAnswer(k, "  Undefined ").correct).toBe(true);
    const m: Kind<"multi"> = { kind: "multi", parts: [{ label: { key: "x" }, answer: half }, { label: { key: "y" }, answer: k }] };
    expect(checkAnswer(m, "2/4; undefined").correct).toBe(true);
    expect(checkAnswer(m, "2/4").correct).toBe(false);
    expect(checkParts(m, ["0.5", "  "])).toEqual([{ correct: true }, { correct: false }]);
    expect(checkParts(m, ["1/3", "undefined"]).map((r) => r.correct)).toEqual([false, true]);
  });
  it("accepts a typed answer that repeats the unknown (x = 3)", () => {
    const a = { kind: "rational", value: rat(-3), display: "x = −3", equivalence: "value" } as const;
    for (const r of ["x = -3", "X=−3", "-3", " −3 "]) expect(checkAnswer(a, r).correct, r).toBe(true);
    expect(checkAnswer(a, "x = 3").correct).toBe(false);
  });
  it("checks the written form when the answer asks for one", () => {
    const dec = { kind: "rational", value: rat(3, 4), display: "0.75", equivalence: "value", form: "decimal" } as const;
    expect(checkAnswer(dec, "0.75").correct).toBe(true);
    expect(checkAnswer(dec, ",75", { locale: "es" }).correct).toBe(true);
    expect(checkAnswer(dec, "3/4")).toEqual({ correct: false, note: "wrong-form" });
    const mixed = { kind: "rational", value: rat(7, 3), display: "2 1/3", equivalence: "value", form: "mixed" } as const;
    expect(checkAnswer(mixed, "2 1/3").correct).toBe(true);
    expect(checkAnswer(mixed, "-2 1/3").correct).toBe(false);
    expect(checkAnswer(mixed, "7/3")).toEqual({ correct: false, note: "wrong-form" });
    expect(checkAnswer({ ...mixed, value: rat(1, 3), display: "1/3" }, "1/3").correct).toBe(true);
    const frac = { kind: "rational", value: rat(7, 3), display: "7/3", equivalence: "value", form: "fraction" } as const;
    expect(checkAnswer(frac, "14/6").correct).toBe(true);
    expect(checkAnswer(frac, "2 1/3")).toEqual({ correct: false, note: "wrong-form" });
    expect(checkAnswer({ ...frac, value: rat(4), display: "4" }, "4").correct).toBe(true);
  });
});

describe("selection, order and match checks", () => {
  const item = (display: string) => ({ display });
  it("multi-select is right only with exactly the correct options", () => {
    const a: Kind<"select"> = { kind: "select", options: [{ display: "a", correct: true }, { display: "b", correct: false, errorType: "e" }, { display: "c", correct: true }] };
    expect(checkSelection(a, [0, 2])).toEqual({ correct: true, missed: [], wrong: [] });
    expect(checkSelection(a, [2, 0])).toEqual({ correct: true, missed: [], wrong: [] });
    expect(checkSelection(a, [0])).toEqual({ correct: false, missed: [2], wrong: [] });
    expect(checkSelection(a, [0, 1, 2])).toEqual({ correct: false, missed: [], wrong: [1] });
  });
  it("order compares positions, and equal-looking items are interchangeable", () => {
    const a: Kind<"order"> = { kind: "order", items: [item("3"), item("1"), item("2")], order: [1, 2, 0] };
    expect(checkOrder(a, [1, 2, 0]).correct).toBe(true);
    expect(checkOrder(a, [2, 1, 0])).toEqual({ correct: false, wrong: [0, 1] });
    expect(checkOrder(a, [1, 2]).correct).toBe(false);
    expect(checkOrder(a, [1, 1, 0]).correct).toBe(false);
    const ties: Kind<"order"> = { kind: "order", items: [item("2"), item("1"), item("2")], order: [1, 0, 2] };
    expect(checkOrder(ties, [1, 2, 0]).correct).toBe(true);
  });
  it("match checks every left item", () => {
    const a: Kind<"match"> = { kind: "match", left: [item("1/2"), item("1/4")], right: [item("0.25"), item("0.5"), item("0.75")], pairs: [1, 0] };
    expect(checkMatch(a, [1, 0]).correct).toBe(true);
    expect(checkMatch(a, [1, 2])).toEqual({ correct: false, wrong: [1] });
    expect(checkMatch(a, [null, 0])).toEqual({ correct: false, wrong: [0] });
  });
});

describe("locale-aware decimals", () => {
  it("knows each locale's decimal separator", () => {
    expect(decimalSeparator("en")).toBe(".");
    expect(decimalSeparator("es")).toBe(",");
    expect(decimalSeparator("not a locale!")).toBe(".");
  });

  it("localises decimals between digits only", () => {
    expect(localizeDecimals("3.5", "es")).toBe("3,5");
    expect(localizeDecimals("x = −12.25", "es")).toBe("x = −12,25");
    expect(localizeDecimals("3.5", "en")).toBe("3.5");
    expect(localizeDecimals("1/2", "es")).toBe("1/2");
    expect(localizeDecimals("Mr. Smith", "es")).toBe("Mr. Smith");
    expect(localizeLatexDecimals("\bar{x}=3.5", "es")).toBe("\bar{x}=3{,}5");
    expect(localizeLatexDecimals("\bar{x}=3.5", "en")).toBe("\bar{x}=3.5");
  });

  it("accepts 3,5 and 3.5 in es, only 3.5 in en, and both without a locale", () => {
    const a = { kind: "rational", value: rat(7, 2), display: "3.5", equivalence: "decimal", tolerance: 0.001 } as const;
    for (const r of ["3,5", "3.5", " 3,50 "]) expect(checkAnswer(a, r, { locale: "es" }).correct, r).toBe(true);
    expect(checkAnswer(a, "3.5", { locale: "en" }).correct).toBe(true);
    expect(checkAnswer(a, "3,5", { locale: "en" })).toEqual({ correct: false, note: "unparseable" });
    for (const r of ["3,5", "3.5"]) expect(checkAnswer(a, r).correct, r).toBe(true);
    expect(checkAnswer(a, "3,6", { locale: "es" }).correct).toBe(false);
    const v = { kind: "rational", value: rat(1, 2), display: "1/2", equivalence: "value" } as const;
    expect(checkAnswer(v, "0,5", { locale: "es" }).correct).toBe(true);
    expect(checkAnswer({ kind: "multi", parts: [{ label: { key: "a" }, answer: a }, { label: { key: "b" }, answer: v }] }, "3,5; 0,5", { locale: "es" }).correct).toBe(true);
    expect(parseRational("2,5", ".")).toBeNull();
  });
});

describe("levels and formats", () => {
  const def = (over: Partial<ExerciseDefinition> = {}) =>
    defineExercise({
      id: "test.formats",
      topic: "test",
      tags: [],
      curriculum: [],
      description: "",
      levels: 4,
      formats: [...STANDARD_FORMATS, "order"],
      generate: ({ rng, format }) => {
        const v = rng.int(1, 1000);
        if (format === "order") return { prompt: { key: "p" }, params: { v }, answer: { kind: "order", items: [{ display: "2" }, { display: "1" }, { display: "3" }], order: [1, 0, 2] }, distractors: [], hints: {}, solution: [] };
        return { prompt: { key: "p" }, params: { v }, answer: { kind: "rational", value: rat(v), display: String(v), equivalence: "value" }, distractors: [], hints: {}, solution: [] };
      },
      ...over,
    });

  it("declares 1 to 5 levels and known, distinct formats", () => {
    expect(levelsOf(def())).toEqual([0, 1, 2, 3]);
    expect(levelsOf(def({ levels: 1 }))).toEqual([0]);
    for (const levels of [0, 6, 2.5]) expect(() => def({ levels: levels as 1 })).toThrow(/levels must be 1 to 5/);
    expect(() => def({ formats: [] })).toThrow(/at least one/);
    expect(() => def({ formats: ["choice", "choice"] })).toThrow(/twice/);
    expect(() => def({ formats: ["essay" as "open"] })).toThrow(/unknown response format/);
  });

  it("validates skills and the stage of each level", () => {
    const P = { stage: "primary" } as const, L = { stage: "lower-secondary" } as const;
    const d = def({ skills: ["math.number.fractions"], levelInfo: [P, P, L, L] });
    expect(d.skills).toEqual(["math.number.fractions"]);
    expect(stagesOf(d)).toEqual(["primary", "primary", "lower-secondary", "lower-secondary"]);
    expect(stageOf(d, 2)).toBe("lower-secondary");
    expect(Object.isFrozen(d.skills)).toBe(true);
    expect(Object.isFrozen(d.levelInfo)).toBe(true);
    // Optional: a definition without them still works, and says nothing about stages.
    expect(stagesOf(def())).toBeNull();
    expect(stageOf(def(), 0)).toBeNull();
    expect(() => def({ skills: [] })).toThrow(/at least one skill/);
    expect(() => def({ skills: ["Math.Fractions"] })).toThrow(/invalid skill id/);
    expect(() => def({ skills: ["math.a", "math.a"] })).toThrow(/listed twice/);
    expect(() => def({ levelInfo: [P, P, L] })).toThrow(/3 entries for 4 level/);
    expect(() => def({ levelInfo: [P, P, L, { stage: "grade-7" as "primary" }] })).toThrow(/unknown stage/);
    expect(() => def({ levelInfo: [P, L, P, L] })).toThrow(/earlier stage than level 1/);
    expect(STAGES.map(isStage)).toEqual(STAGES.map(() => true));
    expect(isStage("grade-6")).toBe(false);
  });

  it("writes schema v2 unless the instance uses a v3 feature", () => {
    expect(generate(def(), { seed: 1, level: 0 }).schemaVersion).toBe(2);
    expect(generate(def(), { seed: 1, level: 0, format: "order" }).schemaVersion).toBe(2);
    const fig = (types: string[]) => ({ kind: "plain", viewport: { xMin: 0, xMax: 4, yMin: 0, yMax: 4 }, gridStep: 1, alt: { key: "a" }, elements: types.map((type) => (type === "circle" ? { type, center: { x: 1, y: 1 }, radius: 1 } : type === "polyline" ? { type, points: [{ x: 0, y: 0 }, { x: 1, y: 2 }] } : { type: "point", at: { x: 1, y: 1 } })) }) as never;
    const withFigure = (types: string[]) => def({ generate: (c) => ({ ...def().generate(c)!, figure: fig(types) }) });
    expect(generate(withFigure(["point"]), { seed: 1, level: 0 }).schemaVersion).toBe(2);
    const v3 = generate(withFigure(["point", "circle", "polyline", "circle"]), { seed: 1, level: 0 });
    expect(v3.schemaVersion).toBe(3);
    expect(v3Features(v3)).toEqual(["figure element circle", "figure element polyline"]);
    expect(V3_FIGURE_ELEMENTS).toEqual(["circle", "polyline"]);
    // The same generator and seed give the same exercise; only the version differs from a v2 twin.
    const { schemaVersion: _, figure: __, ...rest } = v3;
    const { schemaVersion: _2, figure: __2, ...twin } = generate(withFigure(["point"]), { seed: 1, level: 0 });
    expect(rest).toEqual(twin);
    expect(schemaVersionOf({ answer: { kind: "multi", parts: [] } })).toBe(2);
  });

  it("generates only the levels and formats a generator declares", () => {
    expect(generate(def(), { seed: 1, level: 3 }).levels).toBe(4);
    expect(() => generate(def(), { seed: 1, level: 4 })).toThrow(/has 4 level/);
    expect(() => generate(def(), { seed: 1, level: 0, format: "match" })).toThrow(/does not support/);
  });

  it("defaults to the first format; choice, open and true-false of a seed ask the same question", () => {
    const choice = generate(def(), { seed: 7, level: 1 });
    expect(choice.format).toBe("choice");
    expect(choice.id).toBe("test.formats/L1/7/0");
    const open = generate(def(), { seed: 7, level: 1, format: "open" });
    expect(open.id).toBe("test.formats/L1/7/0/open");
    expect({ ...open, id: choice.id, format: "choice" }).toEqual(choice);
    expect(generate(def(), { seed: 7, level: 1, format: "order" }).answer.kind).toBe("order");
  });

  it("rejects an answer that does not fit the format", () => {
    const wrong = def({ generate: (c) => ({ ...def().generate({ ...c, format: "choice" })! }) });
    expect(() => generate(wrong, { seed: 1, level: 0, format: "order" })).toThrow(/"rational" answer for the "order" format/);
  });
});
