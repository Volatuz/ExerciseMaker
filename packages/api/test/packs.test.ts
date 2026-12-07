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
      description: "Count the circles.",
      levels: 1,
      formats: ["open"],
      skills: ["math.number"],
      levelInfo: [{ stage: "early-childhood" }],
      generate: ({ rng }) => {
        const n = rng.int(2, 9);
        // Circles are a schema v3 figure element, so these instances say schemaVersion 3.
        const elements = Array.from({ length: n }, (_, i) => ({ type: "circle" as const, center: { x: 1 + 2 * i, y: 1 }, radius: 0.8, fill: 0.3 }));
        return {
          prompt: { key: "demo.count.prompt", params: { n } },
          figure: { kind: "plain", viewport: { xMin: 0, xMax: 2 * n, yMin: 0, yMax: 2 }, gridStep: 1, alt: { key: "demo.count.alt", params: { n } }, elements },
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
    en: { "demo.count.prompt": "How many circles are there?", "demo.count.alt": "{n} circles in a row", "taxonomy.area.demo": "Demo", "taxonomy.subtopic.demo.counting": "Counting" },
    es: { "demo.count.prompt": "¿Cuántos círculos hay?", "demo.count.alt": "{n} círculos en fila", "taxonomy.area.demo": "Demo", "taxonomy.subtopic.demo.counting": "Contar" },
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
    expect(e!.prompt).toBe("¿Cuántos círculos hay?");
    expect(e!.answer.text).toBe(String(n));
    expect(e!.instance.schemaVersion).toBe(3);
    expect(e!.figure!.alt).toBe(`${n} círculos en fila`);
    expect(e!.figure!.svg.match(/<circle [^>]*fill-opacity="0.3"/g)?.length).toBe(n);
    // Bundled exercises stay v2.
    expect(generate({ generator: "integers.add-subtract" })[0]!.instance.schemaVersion).toBe(2);
    const x = exam({ items: [{ generator: "demo.count", count: 2 }, { generator: "integers.add-subtract" }], seed: "s" });
    expect(x.exercises.map((q) => q.generator)).toEqual(["demo.count", "demo.count", "integers.add-subtract"]);
  });
});
