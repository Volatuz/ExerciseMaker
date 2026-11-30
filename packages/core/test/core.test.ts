import { describe, expect, it } from "vitest";
import { Rng, checkAnswer, decimalSeparator, localizeDecimals, localizeLatexDecimals, parseRational, rat } from "../src/index.js";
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
    expect(checkAnswer({ kind: "multi", parts: [{ label: "a", answer: a }, { label: "b", answer: v }] }, "3,5; 0,5", { locale: "es" }).correct).toBe(true);
    expect(parseRational("2,5", ".")).toBeNull();
  });
});
