import { describe, expect, it } from "vitest";
import { Rng, checkAnswer, parseRational, rat } from "../src/index.js";
import type { Answer } from "../src/index.js";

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
    counts.forEach((c) => expect(c).toBeGreaterThan(850));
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
  const half: Answer = { kind: "rational", value: rat(1, 2), display: "1/2", equivalence: "value" };
  it("accepts equivalent forms under 'value'", () => {
    for (const r of ["1/2", "2/4", "0.5", "0,5", "\\frac{1}{2}"]) expect(checkAnswer(half, r).correct).toBe(true);
    expect(checkAnswer(half, "1/3").correct).toBe(false);
  });
  it("requires lowest terms under 'reduced'", () => {
    const a: Answer = { ...half, equivalence: "reduced" } as Answer;
    expect(checkAnswer(a, "1/2").correct).toBe(true);
    expect(checkAnswer(a, "2/4")).toEqual({ correct: false, note: "not-reduced" });
    expect(checkAnswer(a, "0.5").correct).toBe(false);
  });
  it("uses tolerance under 'decimal'", () => {
    const a: Answer = { kind: "rational", value: rat(1, 3), display: "0.33", equivalence: "decimal", tolerance: 0.01 };
    expect(checkAnswer(a, "0.333").correct).toBe(true);
    expect(checkAnswer(a, "0.4").correct).toBe(false);
  });
  it("handles keywords and multi-part", () => {
    const k: Answer = { kind: "keyword", accepted: ["undefined"], display: "undefined" };
    expect(checkAnswer(k, "  Undefined ").correct).toBe(true);
    const m: Answer = { kind: "multi", parts: [{ label: "x", answer: half }, { label: "y", answer: k }] };
    expect(checkAnswer(m, "2/4; undefined").correct).toBe(true);
    expect(checkAnswer(m, "2/4").correct).toBe(false);
  });
});
