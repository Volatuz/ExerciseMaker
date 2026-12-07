import { describe, expect, it } from "vitest";
import { createRegistry, defineExercise, packLocales, packProblems, rat, registryProblems } from "../src/index.js";
import type { ExerciseDefinition, Library, Pack, PackManifest, Stage } from "../src/index.js";

const gen = (id: string, over: Partial<ExerciseDefinition> = {}) =>
  defineExercise({
    id,
    topic: id,
    tags: [],
    curriculum: [],
    description: "",
    levels: 2,
    formats: ["open"],
    skills: ["math.number"],
    levelInfo: [{ stage: "primary" }, { stage: "primary" }],
    generate: () => ({ prompt: { key: `${id}.prompt` }, params: {}, answer: { kind: "rational", value: rat(1), display: "1", equivalence: "value" }, distractors: [], hints: {}, solution: [] }),
    ...over,
  });

const pack = (id: string, keys: Record<string, string>, over: Partial<Pack> = {}, manifest: Partial<PackManifest> = {}): Pack => ({
  manifest: { id, subject: "math", stages: ["early-childhood", "primary"] as Stage[], keyPrefixes: [`${id}.`], ...manifest },
  generators: [gen(`${id}.count`)],
  locales: { en: keys },
  taxonomy: [{ id: "numbers", subtopics: [{ id: "counting", generators: [`${id}.count`] }] }],
  ...over,
});

const kit: Library = { id: "kit", locales: { en: { "kit.step": "Step" }, es: { "kit.step": "Paso" } } };

describe("packs", () => {
  it("accepts a pack whose keys, skills and stages match its manifest", () => {
    expect(packProblems(pack("early", { "early.count.prompt": "Count" }))).toEqual([]);
  });

  it("finds keys outside the pack's prefixes, skills outside its subject and levels outside its stages", () => {
    const p = pack("early", { "early.count.prompt": "Count", "hint.miscount": "Count again" }, {
      generators: [gen("early.count", { skills: ["physics.motion"], levelInfo: [{ stage: "primary" }, { stage: "lower-secondary" }] })],
    });
    expect(packProblems(p)).toEqual([
      'pack early: key "hint.miscount" does not start with one of its prefixes (early.)',
      'pack early: early.count has skill "physics.motion" outside the subject "math"',
      'pack early: early.count has a level at "lower-secondary", outside the pack\'s stages (early-childhood, primary)',
    ]);
  });

  it("checks the manifest itself", () => {
    const problems = (m: Partial<PackManifest>) => packProblems(pack("early", { "early.x": "x" }, {}, m));
    expect(problems({ keyPrefixes: [] })).toEqual(["pack early: declare at least one key prefix", 'pack early: key "early.x" does not start with one of its prefixes ()']);
    expect(problems({ keyPrefixes: ["early"] })[0]).toMatch(/must end with "\." or "-"/);
    expect(problems({ keyPrefixes: ["early.", "early.count."] })).toContain('pack early: key prefix "early.count." is inside "early."');
    expect(problems({ stages: ["primary", "early-childhood"] })).toContain("pack early: stages must be in order, each once");
    expect(problems({ stages: ["grade-1" as Stage, "primary"] })[0]).toMatch(/unknown stage "grade-1"/);
    expect(problems({ id: "Early Math" })[0]).toMatch(/id must be lowercase/);
    // math-basics predates prefixes: null skips the prefix check, nothing else.
    expect(packProblems(pack("legacy", { "anything.at.all": "x" }, {}, { keyPrefixes: null }))).toEqual([]);
  });

  it("lets a pack label its own areas and subtopics, and nothing else outside its prefixes", () => {
    const labels = { "early.x": "x", "taxonomy.area.numbers": "Numbers", "taxonomy.subtopic.numbers.counting": "Counting" };
    expect(packProblems(pack("early", labels))).toEqual([]);
    expect(packProblems(pack("early", { ...labels, "taxonomy.area.algebra": "Algebra" }))).toEqual(['pack early: key "taxonomy.area.algebra" does not start with one of its prefixes (early.)']);
  });

  it("finds taxonomy entries for generators the pack does not have", () => {
    const p = pack("early", { "early.x": "x" }, { taxonomy: [{ id: "numbers", subtopics: [{ id: "c", generators: ["early.count", "early.missing"] }] }] });
    expect(packProblems(p)).toEqual(['pack early: its taxonomy lists "early.missing", which it does not have']);
  });

  it("merges a pack's own messages with those of its libraries", () => {
    expect(packLocales(pack("early", { "early.x": "x" }, { libraries: [kit] }))).toEqual({ en: { "kit.step": "Step", "early.x": "x" }, es: { "kit.step": "Paso" } });
  });
});

describe("registry", () => {
  const early = pack("early", { "early.count.prompt": "Count", "taxonomy.area.numbers": "Numbers" }, { libraries: [kit] });
  const calc = pack("calc", { "calc.count.prompt": "Derive" }, {
    libraries: [kit],
    generators: [gen("calc.count", { levelInfo: [{ stage: "university-intro" }, { stage: "university-intro" }] })],
    taxonomy: [
      { id: "calculus", subtopics: [{ id: "derivatives", generators: [] }] },
      { id: "numbers", subtopics: [{ id: "counting", generators: ["calc.count"] }, { id: "limits", generators: [] }] },
    ],
  }, { stages: ["university-intro"] });

  it("combines generators, browsing tree and messages; each library once", () => {
    const r = createRegistry([early, calc]);
    expect(r.generators.map((g) => g.id)).toEqual(["early.count", "calc.count"]);
    expect(r.generator("calc.count")?.id).toBe("calc.count");
    expect(r.generator("nope")).toBeUndefined();
    expect(r.packOf("early.count")?.manifest.id).toBe("early");
    // Areas in order of first appearance; a shared area keeps its subtopics, then gains the new ones.
    expect(r.taxonomy).toEqual([
      { id: "numbers", subtopics: [{ id: "counting", generators: ["early.count", "calc.count"] }, { id: "limits", generators: [] }] },
      { id: "calculus", subtopics: [{ id: "derivatives", generators: [] }] },
    ]);
    expect(r.locales.en).toEqual({ "kit.step": "Step", "early.count.prompt": "Count", "taxonomy.area.numbers": "Numbers", "calc.count.prompt": "Derive" });
    expect(r.locales.es).toEqual({ "kit.step": "Paso" });
    // Building it does not change the packs.
    expect(early.taxonomy[0]!.subtopics[0]!.generators).toEqual(["early.count"]);
  });

  it("refuses the same pack twice, a generator id in two packs, and a key defined twice", () => {
    expect(registryProblems([early, early])).toContain("pack early is listed twice");
    const twin = pack("twin", { "twin.x": "x" }, { generators: [gen("early.count")], taxonomy: [] });
    expect(registryProblems([early, twin])).toEqual(["generator early.count is in both early and twin"]);
    const legacyA = pack("a", { "shared.key": "A" }, {}, { keyPrefixes: null });
    const legacyB = pack("b", { "shared.key": "B" }, {}, { keyPrefixes: null });
    expect(registryProblems([legacyA, legacyB])).toEqual(['message "shared.key" is defined by both pack a and pack b']);
    const stealsKit = pack("steal", { "kit.step": "Mine" }, { libraries: [kit] }, { keyPrefixes: null });
    expect(registryProblems([stealsKit])).toEqual(['message "kit.step" is defined by both library kit and pack steal']);
    expect(() => createRegistry([legacyA, legacyB])).toThrow(/cannot be combined:\n- message "shared.key"/);
  });

  it("keeps a pack's key prefixes its own", () => {
    const intruder = pack("intruder", { "early.extra": "x" }, {}, { keyPrefixes: null });
    expect(registryProblems([early, intruder])).toEqual(['pack intruder defines "early.extra", under the key prefix "early." of pack early']);
    const nested = pack("nested", { "early.sub.x": "x" }, {}, { keyPrefixes: ["early.sub."] });
    expect(registryProblems([early, nested])).toEqual([
      'pack nested defines "early.sub.x", under the key prefix "early." of pack early',
      'key prefix "early.sub." of pack nested is inside "early." of pack early',
    ]);
    const otherKit: Library = { id: "kit", locales: { en: { "kit.step": "Other" } } };
    expect(registryProblems([early, pack("p", { "p.x": "x" }, { libraries: [otherKit] })])).toContain("library kit comes in two different copies");
  });
});
