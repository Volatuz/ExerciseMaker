/**
 * Table-driven test harness: one entry per generator, the same checks for all of them.
 *
 * Adding a generator means adding one row to a table in test/cases/ (its oracle, how varied each level must be,
 * and which kinds each level reaches). The harness then checks, for every generator, at each of its levels (1 to
 * 5) and in each response format it declares:
 *   - 2000 seeds pass the structural invariants (including the rules of the format) and the independent oracle;
 *   - same seed => same output, and Math.random is never used;
 *   - different seeds => different output, with enough variety;
 *   - golden output for fixed seeds (test/golden/<id>.json), so any change to an approved exercise shows up in review;
 *   - optional: the set of `params.kind` values each level reaches.
 * test/coverage.test.ts makes sure every generator in the pack has exactly one row.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { Catalog } from "@exammaker/i18n";
import { checkDeterminism, fuzz, rigor as rigorReport, variety } from "@exammaker/verify";
import { generate, levelsOf, packLocales } from "@exammaker/core";
import type { ExerciseDefinition, ExerciseInstance, Level, ResponseFormat } from "@exammaker/core";
import type { FuzzReport, Oracle } from "@exammaker/verify";
import { pack } from "../src/index.js";

export interface Case {
  def: ExerciseDefinition;
  oracle: Oracle;
  /** Minimum distinct instances per level out of SEEDS, one number per level of the generator. */
  minDistinct: number[];
  /** Same, for a format whose questions differ from the default format's (default: minDistinct). */
  formatMinDistinct?: Partial<Record<ResponseFormat, number[]>>;
  /**
   * Values of params[kindParam] each level must reach, exactly, in the shared question of choice and open answers (or,
   * without those, in the default format). `all` = the union over the levels.
   */
  kinds?: Partial<Record<Level, string[]>> | { all: string[] };
  /** Default "kind". */
  kindParam?: string;
  /**
   * How demanding each level must be, measured on the default format's instances (see `rigor` in
   * @exammaker/verify). Declaring it pins a level's difficulty: making a level easier by mistake fails the test.
   */
  rigor?: RigorSpec;
}

export interface RigorSpec {
  /**
   * One entry per level, [k, share]: at least `share` of the instances handle k or more decimal places (counting
   * the question and the answer). The k must not go down from one level to the next.
   */
  reach: [number, number][];
  /** One entry per level: no instance handles more decimal places than this. */
  maxPlaces: number[];
  /** Highest share of trivial answers (0, 1, or a number copied from the question) per level. Default 0.05. */
  maxTrivial?: number;
}

export const catalog = new Catalog("en");
for (const [loc, msgs] of Object.entries(packLocales(pack))) catalog.register(loc, msgs);

export const SEEDS = Number(process.env.FUZZ_SEEDS ?? 2000);

/** An instance without what only names its format, to tell whether two formats ask the same question. */
const body = (i: ExerciseInstance) => JSON.stringify({ ...i, id: undefined, format: undefined });

export function testGenerators(cases: Case[]): void {
  describe.each(cases)("$def.id", ({ def, oracle, minDistinct, formatMinDistinct = {}, kinds, kindParam = "kind", rigor }) => {
    const levels = levelsOf(def);
    const kindFormat = def.formats.find((f) => f === "choice" || f === "open") ?? def.formats[0]!;
    // Fuzz once per generator and keep only the numbers the tests check: holding every instance of every generator
    // until the end of the file ran out of memory on files with many figures.
    let summary: {
      failures: FuzzReport["failures"];
      variety: Partial<Record<ResponseFormat, Record<number, ReturnType<typeof variety>>>>;
      rigor: Record<number, ReturnType<typeof rigorReport>>;
      kinds: Record<number, Set<string>>;
    };
    beforeAll(() => {
      const report = fuzz(def, { seeds: SEEDS, oracle, catalog });
      summary = { failures: report.failures, variety: {}, rigor: {}, kinds: {} };
      for (const format of def.formats) {
        const v: Record<number, ReturnType<typeof variety>> = {};
        for (const level of levels) v[level] = variety(report.byFormat[format]![level]!);
        summary.variety[format] = v;
      }
      for (const level of levels) {
        if (rigor) summary.rigor[level] = rigorReport(report.byLevel[level]!);
        summary.kinds[level] = new Set(report.byFormat[kindFormat]![level]!.map((i) => String(i.params[kindParam])));
      }
    });

    it("has one minDistinct entry per level", () => {
      expect(minDistinct.length).toBe(def.levels);
      for (const [f, mins] of Object.entries(formatMinDistinct)) expect(mins!.length, f).toBe(def.levels);
    });

    it(`passes invariants and the independent oracle on ${SEEDS} seeds per level and format`, () => {
      expect(summary.failures.slice(0, 5)).toEqual([]);
    });

    it("is deterministic per seed and never touches Math.random", () => {
      for (const format of def.formats) for (const level of levels) expect(checkDeterminism(def, level, ["a", "b", "42", "seed with spaces"], format)).toEqual([]);
    });

    it("differs across seeds and has enough variety per level and format", () => {
      for (const format of def.formats)
        for (const level of levels) {
          const at = `${format} L${level}`;
          expect(JSON.stringify(generate(def, { seed: "one", level, format })), at).not.toBe(JSON.stringify(generate(def, { seed: "two", level, format })));
          const v = summary.variety[format]![level]!;
          const min = Math.min((formatMinDistinct[format] ?? minDistinct)[level]!, SEEDS);
          expect(v.distinctInstances, `${at}: ${JSON.stringify(v)}`).toBeGreaterThanOrEqual(min);
          expect(v.distinctPromptKeys, `${at} prompt templates`).toBeGreaterThanOrEqual(3);
          expect(v.distinctAnswers, `${at} answers`).toBeGreaterThanOrEqual(5);
        }
    });

    if (rigor) {
      it("keeps the declared rigor per level: decimal places reached, upper bound, few trivial answers", () => {
        expect(rigor.reach.length, "reach entries").toBe(def.levels);
        expect(rigor.maxPlaces.length, "maxPlaces entries").toBe(def.levels);
        for (let l = 1; l < def.levels; l++) expect(rigor.reach[l]![0], `L${l} reaches fewer places than L${l - 1}`).toBeGreaterThanOrEqual(rigor.reach[l - 1]![0]);
        for (const level of levels) {
          const r = summary.rigor[level]!;
          const [k, share] = rigor.reach[level]!;
          expect(r.reach[k] ?? 0, `L${level}: share of instances with ${k}+ decimal places`).toBeGreaterThanOrEqual(share);
          expect(r.maxPlaces, `L${level}: most decimal places`).toBeLessThanOrEqual(rigor.maxPlaces[level]!);
          expect(r.trivialShare, `L${level}: share of trivial answers`).toBeLessThanOrEqual(rigor.maxTrivial ?? 0.05);
        }
      });
    }

    if (kinds) {
      it("reaches exactly the expected kinds", () => {
        const seen = (level: Level) => summary.kinds[level]!;
        if ("all" in kinds) {
          const union = new Set(levels.flatMap((l) => [...seen(l)]));
          expect([...union].sort()).toEqual([...kinds.all].sort());
        } else {
          for (const level of levels) if (kinds[level]) expect([...seen(level)].sort(), `L${level}`).toEqual([...kinds[level]!].sort());
        }
      });
    }

    // Default format: three seeds per level. Other formats: one seed per level, and only when the format asks a
    // different question (choice, open and true-false usually share one), so the file does not repeat itself.
    it("matches golden output for fixed seeds", async () => {
      const [first, ...others] = def.formats;
      const golden = levels.flatMap((level) => [1, 2, 3].map((i) => generate(def, { seed: "golden", level, index: i, format: first })));
      for (const format of others)
        for (const level of levels) {
          const inst = generate(def, { seed: "golden", level, index: 1, format });
          if (body(inst) !== body(generate(def, { seed: "golden", level, index: 1, format: first }))) golden.push(inst);
        }
      await expect(`${JSON.stringify(golden, null, 2)}\n`).toMatchFileSnapshot(`./golden/${def.id}.json`);
    });
  });
}
