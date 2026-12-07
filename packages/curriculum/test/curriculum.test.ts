import { describe, expect, it } from "vitest";
import { STAGES } from "@exammaker/core";
import { translationProblems } from "@exammaker/i18n";
import { pack } from "@exammaker/pack-math-basics";
import { childrenOf, codeGrade, dataProblems, frameworks, generatorsForGrade, gradesOf, isSkill, isUnder, locales, skillById, skillPath, skills, stageLabelKey } from "../src/index.js";

/** Every pack in the repository: framework files may map generators of any of them. */
const generatorIds = new Set(pack.generators.map((g) => g.id));

describe("skill graph and frameworks", () => {
  it("has no data problems", () => {
    expect(dataProblems()).toEqual([]);
  });

  it("derives parents and paths from the ids", () => {
    expect(skillById("math")?.parent).toBeNull();
    expect(skillById("math.number.fractions.operations")?.parent).toBe("math.number.fractions");
    expect(skillPath("math.number.fractions.operations")).toEqual(["math", "math.number", "math.number.fractions", "math.number.fractions.operations"]);
    for (const s of skills) for (const p of skillPath(s.id)) expect(isSkill(p), `${s.id} needs ${p}`).toBe(true);
    expect(isUnder("math.number.fractions.operations", "math.number")).toBe(true);
    expect(isUnder("math.numbers", "math.number")).toBe(false);
    expect(childrenOf(null).map((s) => s.id)).toEqual(["math"]);
    expect(childrenOf("math").length).toBeGreaterThan(5);
  });

  it("maps only generators that exist", () => {
    for (const f of frameworks) for (const g of f.grades) for (const m of g.mappings) for (const id of m.generators) expect(generatorIds.has(id), `${m.code}: ${id}`).toBe(true);
  });

  it("reads grades from codes and lists the generators of a grade", () => {
    expect(codeGrade("CO.MEN.6.PNS")).toBe("6");
    expect(codeGrade("US.CCSS.HSS-CP.B.9")).toBe("HS");
    expect(generatorsForGrade("CO.MEN", "6")).toContain("numeration.roman-to-arabic");
    expect(generatorsForGrade("CO.MEN", "12")).toEqual([]);
    expect(generatorsForGrade("XX", "6")).toEqual([]);
    expect(gradesOf("combinatorics.combinations")).toEqual([{ framework: "US.CCSS", grade: "HS" }]);
  });

  it("names every stage, and translations use English keys and placeholders", () => {
    for (const s of STAGES) expect(locales.en![stageLabelKey(s)], s).toBeTruthy();
    for (const [loc, msgs] of Object.entries(locales)) if (loc !== "en") expect(translationProblems(locales.en!, msgs), loc).toEqual([]);
    // Spanish names everything (skills, stages, frameworks and grades).
    expect(Object.keys(locales.es!).sort()).toEqual(Object.keys(locales.en!).sort());
  });
});
