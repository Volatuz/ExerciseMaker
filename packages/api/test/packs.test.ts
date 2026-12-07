// `use` changes what the module serves, so these tests live in their own file (vitest gives each file its own
// module instance): the other API tests always see the bundled packs only.
import { defineExercise, rat } from "@exammaker/core";
import type { Pack } from "@exammaker/core";
import { describe, expect, it } from "vitest";
import { exam, generate, list, packs, use } from "../src/index.js";

const demo: Pack = {
  manifest: { id: "demo", subject: "math", stages: ["early-childhood"], keyPrefixes: ["demo."] },
  generators: [
    defineExercise({
      id: "demo.count",
      topic: "demo.counting",
      tags: [],
      curriculum: [],
      description: "Count the stars.",
      levels: 1,
      formats: ["open"],
      skills: ["math.number"],
      levelInfo: [{ stage: "early-childhood" }],
      generate: ({ rng }) => {
        const n = rng.int(2, 9);
        return {
          prompt: { key: "demo.count.prompt", params: { n } },
          params: { n },
          answer: { kind: "rational", value: rat(n), display: String(n), equivalence: "value" },
          distractors: [],
          hints: {},
          solution: [],
        };
      },
    }),
  ],
  locales: {
    en: { "demo.count.prompt": "How many stars are in a row of {n} stars?", "taxonomy.area.demo": "Demo", "taxonomy.subtopic.demo.counting": "Counting" },
    es: { "demo.count.prompt": "¿Cuántas estrellas hay en una fila de {n} estrellas?", "taxonomy.area.demo": "Demo", "taxonomy.subtopic.demo.counting": "Contar" },
  },
  taxonomy: [{ id: "demo", subtopics: [{ id: "counting", generators: ["demo.count"] }] }],
};

describe("packs and use", () => {
  it("lists the bundled packs", () => {
    expect(packs()).toEqual([{ id: "math-basics", subject: "math", stages: ["primary", "lower-secondary", "upper-secondary"], generators: list().length }]);
  });

  it("refuses a pack that clashes, and keeps serving what it served", () => {
    const before = list().length;
    const clash: Pack = { ...demo, manifest: { ...demo.manifest, id: "clash" }, locales: { en: { ...demo.locales.en, "cmp.step.reverse": "mine" } } };
    expect(() => use(clash)).toThrow(/exammaker: these packs cannot be combined:\n- .*"cmp.step.reverse"/s);
    expect(list().length).toBe(before);
    expect(packs().map((p) => p.id)).toEqual(["math-basics"]);
  });

  it("adds a pack: list, generate and exam include it, in every language it has", () => {
    const before = list().length;
    use(demo);
    use(demo); // the same pack again changes nothing
    expect(packs().map((p) => p.id)).toEqual(["math-basics", "demo"]);
    const all = list({ locale: "es" });
    expect(all.length).toBe(before + 1);
    const info = all.at(-1)!;
    expect([info.id, info.area.name, info.subtopic.name]).toEqual(["demo.count", "Demo", "Contar"]);
    expect(list({ stage: "early-childhood" }).map((g) => g.id)).toEqual(["demo.count"]);
    const [e] = generate({ generator: "demo.count", seed: 5, locale: "es" });
    const n = e!.instance.params.n as number;
    expect(e!.prompt).toBe(`¿Cuántas estrellas hay en una fila de ${n} estrellas?`);
    expect(e!.answer.text).toBe(String(n));
    const x = exam({ items: [{ generator: "demo.count", count: 2 }, { generator: "integers.add-subtract" }], seed: "s" });
    expect(x.exercises.map((q) => q.generator)).toEqual(["demo.count", "demo.count", "integers.add-subtract"]);
  });
});
