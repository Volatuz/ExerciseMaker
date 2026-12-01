/**
 * Table-driven test harness: one entry per generator, the same checks for all of them.
 *
 * Adding a generator means adding one row to a table in test/cases/ (its oracle, how varied each level must be,
 * and which kinds each level reaches). The harness then checks, for every generator:
 *   - 2000 seeds per level pass the structural invariants and the independent oracle;
 *   - same seed => same output, and Math.random is never used;
 *   - different seeds => different output, with enough variety per level;
 *   - golden output for fixed seeds (test/golden/<id>.json), so any change to an approved exercise shows up in review;
 *   - optional: the set of `params.kind` values each level reaches.
 * test/coverage.test.ts makes sure every generator in the pack has exactly one row.
 */
import { describe, expect, it } from "vitest";
import { Catalog } from "@exammaker/i18n";
import { checkDeterminism, fuzz, variety } from "@exammaker/verify";
import { generate, LEVELS } from "@exammaker/core";
import type { ExerciseDefinition, Level } from "@exammaker/core";
import type { Oracle } from "@exammaker/verify";
import { pack } from "../src/index.js";

export interface Case {
  def: ExerciseDefinition;
  oracle: Oracle;
  /** Minimum distinct instances per level out of SEEDS. */
  minDistinct: [number, number, number];
  /** Values of params[kindParam] each level must reach, exactly. `all` = the union over the three levels. */
  kinds?: Partial<Record<Level, string[]>> | { all: string[] };
  /** Default "kind". */
  kindParam?: string;
}

export const catalog = new Catalog("en");
for (const [loc, msgs] of Object.entries(pack.locales)) catalog.register(loc, msgs);

export const SEEDS = Number(process.env.FUZZ_SEEDS ?? 2000);

export function testGenerators(cases: Case[]): void {
  describe.each(cases)("$def.id", ({ def, oracle, minDistinct, kinds, kindParam = "kind" }) => {
    const report = fuzz(def, { seeds: SEEDS, oracle, catalog });

    it(`passes invariants and the independent oracle on ${SEEDS * 3} seeds`, () => {
      expect(report.failures.slice(0, 5)).toEqual([]);
    });

    it("is deterministic per seed and never touches Math.random", () => {
      for (const level of LEVELS) expect(checkDeterminism(def, level, ["a", "b", "42", "seed with spaces"])).toEqual([]);
    });

    it("differs across seeds and has enough variety per level", () => {
      for (const level of LEVELS) {
        expect(JSON.stringify(generate(def, { seed: "one", level }))).not.toBe(JSON.stringify(generate(def, { seed: "two", level })));
        const v = variety(report.byLevel[level]!);
        const min = Math.min(minDistinct[level]!, SEEDS);
        expect(v.distinctInstances, `L${level}: ${JSON.stringify(v)}`).toBeGreaterThanOrEqual(min);
        expect(v.distinctPromptKeys, `L${level} prompt templates`).toBeGreaterThanOrEqual(3);
        expect(v.distinctAnswers, `L${level} answers`).toBeGreaterThanOrEqual(5);
      }
    });

    if (kinds) {
      it("reaches exactly the expected kinds", () => {
        const seen = (level: Level) => new Set(report.byLevel[level]!.map((i) => String(i.params[kindParam])));
        if ("all" in kinds) {
          const union = new Set(LEVELS.flatMap((l) => [...seen(l)]));
          expect([...union].sort()).toEqual([...kinds.all].sort());
        } else {
          for (const level of LEVELS) if (kinds[level]) expect([...seen(level)].sort(), `L${level}`).toEqual([...kinds[level]!].sort());
        }
      });
    }

    it("matches golden output for fixed seeds", async () => {
      const golden = LEVELS.flatMap((level) => [1, 2, 3].map((i) => generate(def, { seed: "golden", level, index: i })));
      await expect(`${JSON.stringify(golden, null, 2)}\n`).toMatchFileSnapshot(`./golden/${def.id}.json`);
    });
  });
}
