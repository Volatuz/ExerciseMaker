import { describe, expect, it } from "vitest";
import { Catalog, placeholders } from "@exammaker/i18n";
import { checkDeterminism, fuzz, variety } from "@exammaker/verify";
import { generate, LEVELS } from "@exammaker/core";
import type { ExerciseDefinition } from "@exammaker/core";
import { pack } from "../src/index.js";
import { centralTendency, combinations, geometricMean, harmonicMean, linearEquations, permutations, probability, quadraticMean, range, slopeTwoPoints } from "../src/index.js";
import { centralOracle, combinationsOracle, geometricMeanOracle, harmonicMeanOracle, linearOracle, permutationsOracle, probabilityOracle, quadraticMeanOracle, rangeOracle, slopeOracle } from "./oracles.js";

const catalog = new Catalog("en");
for (const [loc, msgs] of Object.entries(pack.locales)) catalog.register(loc, msgs);

const SEEDS = 2000; // per level

const cases = [
  { def: combinations, oracle: combinationsOracle, minDistinct: [12, 30, 150] },
  { def: linearEquations, oracle: linearOracle, minDistinct: [300, 800, 800] },
  { def: slopeTwoPoints, oracle: slopeOracle, minDistinct: [150, 400, 600] },
  { def: geometricMean, oracle: geometricMeanOracle, minDistinct: [500, 1500, 1500] },
  { def: harmonicMean, oracle: harmonicMeanOracle, minDistinct: [500, 1500, 1500] },
  { def: quadraticMean, oracle: quadraticMeanOracle, minDistinct: [300, 1500, 1500] },
  { def: centralTendency, oracle: centralOracle, minDistinct: [1500, 1500, 1500] },
  { def: range, oracle: rangeOracle, minDistinct: [1500, 1500, 1500] },
  { def: probability, oracle: probabilityOracle, minDistinct: [800, 1000, 1100] },
  { def: permutations, oracle: permutationsOracle, minDistinct: [20, 70, 300] },
] satisfies { def: ExerciseDefinition; oracle: typeof combinationsOracle; minDistinct: number[] }[];

describe.each(cases)("$def.id", ({ def, oracle, minDistinct }) => {
  const report = fuzz(def, { seeds: SEEDS, oracle, catalog });

  it(`passes invariants and the independent oracle on ${SEEDS * 3} seeds`, () => {
    expect(report.failures.slice(0, 5)).toEqual([]);
  });

  it("is deterministic per seed and never touches Math.random", () => {
    for (const level of LEVELS) expect(checkDeterminism(def, level, ["a", "b", "42", "seed with spaces"])).toEqual([]);
  });

  it("differs across seeds", () => {
    for (const level of LEVELS) {
      const a = JSON.stringify(generate(def, { seed: "one", level }));
      const b = JSON.stringify(generate(def, { seed: "two", level }));
      expect(a).not.toBe(b);
    }
  });

  it("has enough variety per level", () => {
    for (const level of LEVELS) {
      const v = variety(report.byLevel[level]!);
      expect(v.distinctInstances, `L${level}: ${JSON.stringify(v)}`).toBeGreaterThanOrEqual(minDistinct[level]!);
      expect(v.distinctPromptKeys).toBeGreaterThanOrEqual(3);
      expect(v.distinctAnswers).toBeGreaterThanOrEqual(5);
    }
  });

  it("matches golden output for fixed seeds", async () => {
    const golden = LEVELS.flatMap((level) => [1, 2, 3].map((i) => generate(def, { seed: "golden", level, index: i })));
    await expect(`${JSON.stringify(golden, null, 2)}\n`).toMatchFileSnapshot(`./golden/${def.id}.json`);
  });
});

describe("taxonomy", () => {
  const listed = pack.taxonomy.flatMap((a) => a.subtopics.flatMap((s) => s.generators));

  it("places every generator exactly once and lists no unknown ids", () => {
    expect([...listed].sort()).toEqual(pack.generators.map((g) => g.id).sort());
    expect(new Set(listed).size).toBe(listed.length);
  });

  it("has no empty area or subtopic and unique ids", () => {
    expect(new Set(pack.taxonomy.map((a) => a.id)).size).toBe(pack.taxonomy.length);
    for (const a of pack.taxonomy) {
      expect(a.subtopics.length, a.id).toBeGreaterThan(0);
      expect(new Set(a.subtopics.map((s) => s.id)).size, a.id).toBe(a.subtopics.length);
      for (const s of a.subtopics) expect(s.generators.length, `${a.id}.${s.id}`).toBeGreaterThan(0);
    }
  });

  it("has every area and subtopic label in every locale", () => {
    for (const [loc, msgs] of Object.entries(pack.locales))
      for (const a of pack.taxonomy) {
        expect(msgs[`taxonomy.area.${a.id}`], `${loc} area ${a.id}`).toBeTruthy();
        for (const s of a.subtopics) expect(msgs[`taxonomy.subtopic.${a.id}.${s.id}`], `${loc} ${a.id}.${s.id}`).toBeTruthy();
      }
  });
});

describe("message catalogs", () => {
  it("every locale has exactly the English keys and the same placeholders", () => {
    const en = pack.locales.en!;
    for (const [loc, msgs] of Object.entries(pack.locales)) {
      if (loc === "en") continue;
      expect(Object.keys(msgs).sort(), loc).toEqual(Object.keys(en).sort());
      for (const k of Object.keys(en)) expect(placeholders(msgs[k]!), `${loc}:${k}`).toEqual(placeholders(en[k]!));
    }
  });

  it("renders in English and Spanish", () => {
    const inst = generate(combinations, { seed: "i18n", level: 2 });
    const en = catalog.t(inst.prompt, "en"), es = catalog.t(inst.prompt, "es");
    expect(en).not.toBe(es);
    expect(en).not.toMatch(/[{}]/);
    expect(es).not.toMatch(/[{}]/);
  });
});

describe("generator coverage", () => {
  it("combinations reaches every problem kind", () => {
    const kinds = new Set<string>();
    for (const level of LEVELS) for (let i = 0; i < 300; i++) kinds.add(String(generate(combinations, { seed: i, level }).params.kind));
    expect([...kinds].sort()).toEqual(["atleast", "context", "diagonals", "groups", "notation", "pairs", "unknown"]);
  });
  it("central tendency reaches every kind, with the missing-value kind at level 2 only", () => {
    const byLevel = LEVELS.map((level) => new Set(Array.from({ length: 200 }, (_, i) => String(generate(centralTendency, { seed: i, level }).params.kind))));
    expect([...byLevel[0]!].sort()).toEqual(["mean", "median", "mode"]);
    expect([...byLevel[1]!].sort()).toEqual(["mean", "median", "mode"]);
    expect([...byLevel[2]!].sort()).toEqual(["mean", "median", "missing"]);
  });
  it("range uses negative temperatures from level 1 and unknown extremes at level 2", () => {
    const kinds = (level: 0 | 1 | 2) => [...new Set(Array.from({ length: 300 }, (_, i) => String(generate(range, { seed: i, level }).params.kind)))].sort();
    expect(kinds(0)).toEqual(["basic"]);
    expect(kinds(1)).toEqual(["temps"]);
    expect(kinds(2)).toEqual(["greater", "smaller", "temps"]);
  });
  it("probability reaches every kind and every die and two-dice event", () => {
    const seen = new Set<string>();
    for (const level of LEVELS) for (let i = 0; i < 400; i++) { const p = generate(probability, { seed: i, level }).params; seen.add(`${p.kind}:${p.event ?? p.color ?? ""}`); }
    for (const k of ["die:even", "die:odd", "die:gt", "die:atmost", "die:mult3", "die:prime", "cards:mult", "cards:gt", "two-dice:eq", "two-dice:gt", "bag:red", "bag-not:green"]) expect(seen, k).toContain(k);
  });
  it("permutations reaches every kind", () => {
    const kinds = new Set<string>();
    for (const level of LEVELS) for (let i = 0; i < 300; i++) kinds.add(String(generate(permutations, { seed: i, level }).params.kind));
    expect([...kinds].sort()).toEqual(["arrange", "codes", "podium", "repeated", "together", "unknown"]);
  });
  it("slope reaches horizontal and vertical lines at level 2 only", () => {
    const cases = (level: 0 | 1 | 2) => new Set(Array.from({ length: 400 }, (_, i) => String(generate(slopeTwoPoints, { seed: i, level }).params.case)));
    expect([...cases(2)].sort()).toEqual(["general", "horizontal", "vertical"]);
    expect([...cases(0)]).toEqual(["general"]);
    expect([...cases(1)]).toEqual(["general"]);
  });
});
