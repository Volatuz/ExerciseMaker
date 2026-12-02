import { describe, expect, it } from "vitest";
import { generate, levelsOf } from "@exammaker/core";
import { probability } from "../src/index.js";
import { coreCases } from "./cases/core.js";
import { testGenerators } from "./harness.js";

testGenerators(coreCases);

describe("probability coverage", () => {
  it("reaches every kind and every die and two-dice event", () => {
    const seen = new Set<string>();
    for (const level of levelsOf(probability))
      for (let i = 0; i < 400; i++) {
        const p = generate(probability, { seed: i, level }).params;
        seen.add(`${p.kind}:${p.event ?? p.color ?? ""}`);
      }
    for (const k of ["die:even", "die:odd", "die:gt", "die:atmost", "die:mult3", "die:prime", "cards:mult", "cards:gt", "two-dice:eq", "two-dice:gt", "bag:red", "bag-not:green"]) expect(seen, k).toContain(k);
  });
});
