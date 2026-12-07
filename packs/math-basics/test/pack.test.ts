/**
 * Pack-wide checks: the picker tree, the message catalogs, that every generator has a test case, and the
 * fingerprints that let the browser checks skip exercises whose output did not change.
 */
import { describe, expect, it } from "vitest";
import { generate, packLocales, packProblems } from "@exammaker/core";
import { translationProblems } from "@exammaker/i18n";
import { packFingerprints } from "@exammaker/verify";
import { frameworks, isSkill } from "@exammaker/curriculum";
import { combinations, localeParts, pack } from "../src/index.js";
import { coreCases } from "./cases/core.js";
import { decimalCases } from "./cases/decimals.js";
import { fractionCases } from "./cases/fractions.js";
import { integerCases } from "./cases/integers.js";
import { geometryCases, measureCases } from "./cases/measures.js";
import { moreCases } from "./cases/more.js";
import { numberTheoryCases } from "./cases/number-theory.js";
import { setCases } from "./cases/sets.js";
import { appliedCases } from "./cases/applied.js";
import { figureCases } from "./cases/figures.js";
import { graphCases } from "./cases/graphs.js";
import { numbersExtraCases } from "./cases/numbers-extra.js";
import { ratiosCases } from "./cases/ratios.js";
import { measuresExtraCases } from "./cases/measures-extra.js";
import { geometryExtraCases } from "./cases/geometry-extra.js";
import { geometryAnglesCases } from "./cases/geometry-angles.js";
import { geometryShapesCases } from "./cases/geometry-shapes.js";
import { statsExtraCases } from "./cases/stats-extra.js";
import { catalog } from "./harness.js";
import { extraCases } from "./cases/extra.js";

const allCases = [...coreCases, ...integerCases, ...fractionCases, ...decimalCases, ...measureCases, ...geometryCases, ...moreCases, ...numberTheoryCases, ...setCases, ...appliedCases, ...figureCases, ...graphCases, ...extraCases, ...numbersExtraCases, ...ratiosCases, ...measuresExtraCases, ...geometryExtraCases, ...geometryAnglesCases, ...geometryShapesCases, ...statsExtraCases];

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

  it("has every area and subtopic label in English", () => {
    const en = pack.locales.en!;
    for (const a of pack.taxonomy) {
      expect(en[`taxonomy.area.${a.id}`], `area ${a.id}`).toBeTruthy();
      for (const s of a.subtopics) expect(en[`taxonomy.subtopic.${a.id}.${s.id}`], `${a.id}.${s.id}`).toBeTruthy();
    }
  });
});

describe("manifest", () => {
  it("matches the pack: subject, stage band, taxonomy (packProblems)", () => {
    expect(packProblems(pack)).toEqual([]);
  });

  it("keeps its message keys apart from those of its libraries", () => {
    const own = new Set(Object.keys(pack.locales.en!));
    for (const lib of pack.libraries ?? []) for (const k of Object.keys(lib.locales.en ?? {})) expect(own.has(k), `${k} is in ${lib.id} too`).toBe(false);
  });
});

describe("schema version", () => {
  // Schema v3 is only for instances using v3 features (core schema.ts); this pack must keep writing v2.
  it("writes v2 for every generator, level and format", () => {
    for (const def of pack.generators)
      for (const format of def.formats)
        for (let level = 0; level < def.levels; level++) expect(generate(def, { seed: "v2", level: level as 0, format }).schemaVersion, `${def.id} L${level} ${format}`).toBe(2);
  });
});

describe("classification", () => {
  it("gives every generator skills from the skill graph and a stage for each level", () => {
    for (const def of pack.generators) {
      expect(def.skills?.length, def.id).toBeGreaterThan(0);
      for (const s of def.skills ?? []) expect(isSkill(s), `${def.id}: unknown skill ${s}`).toBe(true);
      expect(def.levelInfo?.length, def.id).toBe(def.levels);
    }
  });

  it("finds every curriculum code of a generator in its framework file, listing that generator", () => {
    const mapped = new Map<string, Set<string>>();
    for (const f of frameworks) for (const g of f.grades) for (const m of g.mappings) mapped.set(m.code, new Set(m.generators));
    for (const def of pack.generators) for (const code of def.curriculum) expect(mapped.get(code)?.has(def.id), `${def.id}: ${code}`).toBe(true);
  });
});

describe("message catalogs", () => {
  // English is required and complete (every generator test renders its keys in English). Other locales may be
  // partial: what they translate must use English keys and the same placeholders.
  it("translations only use English keys, with the same placeholders", () => {
    const en = pack.locales.en!;
    for (const [loc, msgs] of Object.entries(pack.locales)) if (loc !== "en") expect(translationProblems(en, msgs), loc).toEqual([]);
  });

  it("defines each key in only one catalog file per language", () => {
    for (const [loc, parts] of Object.entries(localeParts)) {
      const owner = new Map<string, string>();
      for (const [part, msgs] of Object.entries(parts))
        for (const k of Object.keys(msgs)) {
          expect(owner.get(k), `${loc}: "${k}" is in both ${owner.get(k)} and ${part}`).toBeUndefined();
          owner.set(k, part);
        }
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

describe("test coverage", () => {
  it("has exactly one test case per generator", () => {
    expect(allCases.map((c) => c.def.id).sort()).toEqual(pack.generators.map((g) => g.id).sort());
  });
});

describe("fingerprints", () => {
  // Committed so that CI can tell which exercises changed since the base commit and run the browser checks only
  // for those (scripts/changed-generators.mjs). Refresh with `pnpm test -u` after changing a generator or its texts.
  it("match test/fingerprints.json", async () => {
    const fp = packFingerprints(pack, catalog, Object.keys(packLocales(pack)));
    await expect(`${JSON.stringify(fp, null, 2)}\n`).toMatchFileSnapshot("./fingerprints.json");
  });
});
