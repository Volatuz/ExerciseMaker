import { readFileSync } from "node:fs";
import { assembleExam, generate as coreGenerate } from "@exammaker/core";
import type { ExerciseDefinition, Level } from "@exammaker/core";
import { pack } from "@exammaker/pack-math-basics";
import { describe, expect, it } from "vitest";
import { exam, type Exercise, FORMATS, generate, LIMITS, list, locales, VERSION } from "../src/index.js";

const defs = pack.generators as ExerciseDefinition[];
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string; name: string };

/** Texts a person reads (not LaTeX, where braces are syntax). */
function texts(e: Exercise): string[] {
  return [
    e.prompt,
    e.directive,
    e.answer.text,
    e.answer.key,
    ...(e.options ?? []).map((o) => o.text),
    ...(e.claim ? [e.claim.text] : []),
    ...(e.items ?? []).map((o) => o.text),
    ...(e.left ?? []).map((o) => o.text),
    ...(e.right ?? []).map((o) => o.text),
    ...(e.fields ?? []),
    ...e.steps.map((s) => s.text),
    ...Object.values(e.hints),
    ...(e.figure ? [e.figure.alt] : []),
  ];
}

/** The structured solution agrees with what is shown. */
function checkSolution(e: Exercise) {
  const s = e.answer.solution;
  expect(s.format).toBe(e.format);
  switch (s.format) {
    case "choice":
      expect(e.options!.filter((o) => o.correct)).toHaveLength(1);
      expect(e.options![s.option]!.correct).toBe(true);
      expect(e.answer.key).toBe(String.fromCharCode(97 + s.option));
      break;
    case "true-false":
      expect(e.claim).toBeDefined();
      break;
    case "multi-select":
      expect(s.options.length).toBeGreaterThan(0);
      expect(s.options).toEqual(e.options!.flatMap((o, i) => (o.correct ? [i] : [])));
      break;
    case "order":
      expect([...s.order].sort((a, b) => a - b)).toEqual(e.items!.map((_, i) => i));
      break;
    case "match":
      expect(s.pairs).toHaveLength(e.left!.length);
      for (const p of s.pairs) expect(e.right![p]).toBeDefined();
      break;
    case "open":
      expect(s.values).toHaveLength(e.fields!.length);
      for (const v of s.values) expect(v.length).toBeGreaterThan(0);
      break;
  }
}

describe("package", () => {
  it("VERSION matches package.json and the package is named exammaker", () => {
    expect(VERSION).toBe(pkg.version);
    expect(pkg.name).toBe("exammaker");
  });

  it("offers English and Spanish", () => {
    expect(locales()).toEqual(expect.arrayContaining(["en", "es"]));
    expect(FORMATS).toEqual(["choice", "open", "true-false", "multi-select", "order", "match"]);
  });
});

describe("list", () => {
  it("lists every generator exactly once, with names in the requested language", () => {
    const en = list();
    expect(en.map((g) => g.id).sort()).toEqual(defs.map((d) => d.id).sort());
    const es = list({ locale: "es" });
    expect(es.map((g) => g.id)).toEqual(en.map((g) => g.id));
    for (const [i, g] of en.entries()) {
      const def = defs.find((d) => d.id === g.id)!;
      expect(g.levels).toBe(def.levels);
      expect(g.formats).toEqual(def.formats);
      expect(g.defaultFormat).toBe(def.formats[0]);
      expect(g.levelNames).toHaveLength(def.levels);
      expect(g.formatNames).toHaveLength(def.formats.length);
      expect(g.name.length).toBeGreaterThan(0);
      expect(g.area.name.length).toBeGreaterThan(0);
      expect(g.subtopic.name.length).toBeGreaterThan(0);
      expect(es[i]!.levelNames).toHaveLength(def.levels);
    }
    // Spanish names are actually Spanish, not English copies (most of them).
    const same = en.filter((g, i) => g.name === es[i]!.name).length;
    expect(same).toBeLessThan(en.length / 10);
    expect(list({ locale: "es" }).find((g) => g.levels === 5)!.levelNames).toEqual(["Muy fácil", "Fácil", "Medio", "Difícil", "Muy difícil"]);
  });

  it("filters by area, topic, id or tag", () => {
    const fractions = list({ topic: "fractions" });
    expect(fractions.length).toBeGreaterThan(3);
    expect(fractions.every((g) => g.area.id === "fractions" || g.id.startsWith("fractions.") || g.topic.startsWith("fractions.") || g.tags.includes("fractions"))).toBe(true);
    expect(list({ topic: "fractions.add-subtract" }).map((g) => g.id)).toEqual(["fractions.add-subtract"]);
    expect(list({ topic: "no-such-topic" })).toEqual([]);
  });

  it("rejects an unknown locale", () => {
    expect(() => list({ locale: "fr" })).toThrow(/unknown locale "fr" \(available: en, es/);
  });
});

describe("generate", () => {
  it("uses sensible defaults: level 0, the default format, seed 1, one exercise, English", () => {
    const def = defs.find((d) => d.id === "fractions.add-subtract")!;
    const [e, ...more] = generate({ generator: def.id });
    expect(more).toEqual([]);
    expect(e!.level).toBe(0);
    expect(e!.format).toBe(def.formats[0]);
    expect(e!.seed).toBe("1");
    expect(e!.locale).toBe("en");
    expect(e!.fallback).toBe(false);
    // The same instance the web app shows for this generator, level, format and seed.
    expect(e!.instance).toEqual(coreGenerate(def, { seed: "1", level: 0, format: def.formats[0]!, index: 0 }));
  });

  it("is deterministic, and a number seed equals the same string", () => {
    const a = generate({ generator: "integers.add-subtract", level: 2, seed: 42, count: 5, locale: "es" });
    const b = generate({ generator: "integers.add-subtract", level: 2, seed: "42", count: 5, locale: "es" });
    expect(a).toEqual(b);
    expect(new Set(a.map((e) => e.id)).size).toBe(5);
    expect(new Set(a.map((e) => JSON.stringify(e.instance.params))).size).toBe(5);
  });

  it("returns the same instances as an exam with one row", () => {
    const def = defs.find((d) => d.id === "geometry.slope-two-points")!;
    const got = generate({ generator: def.id, level: 1, format: "open", seed: "s", count: 4 });
    expect(got.map((e) => e.instance)).toEqual(assembleExam(defs, [{ generator: def.id, level: 1, format: "open", count: 4 }], "s"));
  });

  it("writes decimals the way each language does", () => {
    const en = generate({ generator: "decimals.add-subtract", level: 2, seed: 3, format: "choice" })[0]!;
    const es = generate({ generator: "decimals.add-subtract", level: 2, seed: 3, format: "choice", locale: "es" })[0]!;
    expect(en.instance).toEqual(es.instance);
    expect(en.answer.text).toMatch(/\d\.\d/);
    expect(es.answer.text).toBe(en.answer.text.replace(/(\d)\.(?=\d)/g, "$1,"));
  });

  it("explains what is wrong with bad options", () => {
    expect(() => generate({ generator: "nope" })).toThrow(/unknown generator "nope"/);
    expect(() => generate({} as never)).toThrow(/give a generator id/);
    expect(() => generate(undefined as never)).toThrow(/options object/);
    const def = defs.find((d) => d.levels === 5)!;
    expect(() => generate({ generator: def.id, level: 5 })).toThrow(/has 5 levels: 0 to 4 \(got 5\)/);
    expect(() => generate({ generator: def.id, level: 1.5 })).toThrow(RangeError);
    const notMatch = defs.find((d) => !d.formats.includes("match"))!;
    expect(() => generate({ generator: notMatch.id, format: "match" })).toThrow(/supports the formats/);
    expect(() => generate({ generator: def.id, count: 0 })).toThrow(/count .* 1 to 50/);
    expect(() => generate({ generator: def.id, count: LIMITS.count + 1 })).toThrow(/count .* 1 to 50/);
    expect(() => generate({ generator: def.id, seed: "  " })).toThrow(/seed must have 1 to 64/);
    expect(() => generate({ generator: def.id, seed: "x".repeat(65) })).toThrow(/seed must have 1 to 64/);
    expect(() => generate({ generator: def.id, seed: Number.NaN })).toThrow(/seed must be a string or a number/);
    expect(() => generate({ generator: def.id, locale: "de" })).toThrow(/unknown locale/);
  });

  it("renders every generator in every format, at its easiest and hardest level, in every language", () => {
    let figures = 0;
    for (const def of defs) {
      for (const format of def.formats) {
        for (const level of new Set([0, def.levels - 1]) as Set<Level>) {
          for (const locale of locales()) {
            const [e] = generate({ generator: def.id, level, format, seed: "check", locale });
            expect(e!.generator).toBe(def.id);
            for (const s of texts(e!)) {
              expect(s, `${e!.id} ${locale}: ${s}`).not.toMatch(/NaN|undefined|\[object/);
              expect(s.trim().length, `${e!.id} ${locale}: empty text`).toBeGreaterThan(0);
            }
            if (locale === "en") expect(e!.fallback).toBe(false);
            checkSolution(e!);
            if (e!.figure) {
              figures++;
              expect(e!.figure.svg.startsWith("<svg")).toBe(true);
            }
          }
        }
      }
    }
    expect(figures).toBeGreaterThan(0);
  });

  it("output is plain JSON", () => {
    const e = generate({ generator: "geometry.slope-two-points", format: "choice", locale: "es" });
    expect(JSON.parse(JSON.stringify(e))).toEqual(e);
  });
});

describe("exam", () => {
  const rows = [
    { generator: "fractions.add-subtract", level: 1, count: 3 },
    { generator: "geometry.slope-two-points", count: 2, format: "open" as const },
    { generator: "fractions.add-subtract", level: 1, count: 2 },
  ];

  it("makes the questions of the web exam builder, in row order, with key and page", () => {
    const x = exam({ items: rows, seed: 7, locale: "es", title: "Parcial 1" });
    expect(x.title).toBe("Parcial 1");
    expect(x.seed).toBe("7");
    expect(x.rows).toEqual([
      { generator: "fractions.add-subtract", level: 1, count: 3, format: "open" },
      { generator: "geometry.slope-two-points", level: 0, count: 2, format: "open" },
      { generator: "fractions.add-subtract", level: 1, count: 2, format: "open" },
    ]);
    expect(x.exercises.map((e) => e.instance)).toEqual(assembleExam(defs, x.rows, "7"));
    // A repeated row continues the sequence: no copies.
    expect(new Set(x.exercises.map((e) => e.id)).size).toBe(7);
    expect(x.key).toEqual(x.exercises.map((e) => e.answer.key));
    expect(x.html).toContain("<!doctype html>");
    expect(x.html).toContain("<title>Parcial 1</title>");
    expect(x.html).toContain('lang="es"');
    expect(x.html).toContain('class="key"');
  });

  it("takes the rows as text, as in a web exam-builder link", () => {
    const text = exam({ items: "fractions.add-subtract_1_3_open,geometry.slope-two-points_0_2_open, fractions.add-subtract_1_2", seed: 7, locale: "es" });
    expect(text.exercises).toEqual(exam({ items: rows, seed: 7, locale: "es" }).exercises);
    expect(text.title).toBe("Examen");
    expect(() => exam({ items: "fractions.add-subtract:1:3" })).toThrow(/must be generator_level_count/);
  });

  it("leaves out the key when asked, and uses renderMath for formulas", () => {
    const x = exam({ items: [{ generator: "fractions.add-subtract", count: 1 }], answerKey: false, renderMath: (tex) => `<m>${tex.length}</m>` });
    expect(x.html).not.toContain('class="key"');
    expect(x.html).toContain("<m>");
    expect(x.html).not.toContain("katex.min.js");
  });

  it("escapes the title", () => {
    const x = exam({ items: [{ generator: "fractions.add-subtract" }], title: "<b>A & B</b>" });
    expect(x.html).toContain("&lt;b&gt;A &amp; B&lt;/b&gt;");
    expect(x.html).not.toContain("<b>A & B</b>");
  });

  it("enforces the web exam builder's limits", () => {
    expect(() => exam({ items: [] })).toThrow(/at least one row/);
    const many = Array.from({ length: LIMITS.rows + 1 }, () => ({ generator: "fractions.add-subtract" }));
    expect(() => exam({ items: many })).toThrow(/at most 40 rows/);
    const big = Array.from({ length: 5 }, () => ({ generator: "fractions.add-subtract", count: 50 }));
    expect(() => exam({ items: big })).toThrow(/at most 200 questions/);
    expect(() => exam({ items: [{ generator: "fractions.add-subtract", level: 9 }] })).toThrow(/level/);
    expect(() => exam({ items: [null as never] })).toThrow(/each exam row/);
  });
});
