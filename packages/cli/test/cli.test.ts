import { describe, expect, it } from "vitest";
import { generate, LEVELS } from "@exammaker/core";
import { placeholders } from "@exammaker/i18n";
import { pack } from "@exammaker/pack-math-basics";
import { renderExamHtml, webLocales } from "@exammaker/render-web";
import { untranslatedDisplays } from "@exammaker/verify";
import { buildCatalog, cliLocales, formatText } from "../src/text.js";

const catalog = buildCatalog();
const sources = { pack: pack.locales, web: webLocales, cli: cliLocales };
const all = () => pack.generators.flatMap((def) => LEVELS.flatMap((level) => Array.from({ length: 60 }, (_, i) => generate(def, { seed: `i18n-${i}`, level }))));

describe("catalog parity", () => {
  for (const [name, locales] of Object.entries(sources)) {
    it(`${name}: en and es have exactly the same keys and placeholders`, () => {
      expect(Object.keys(locales).sort()).toEqual(["en", "es"]);
      const en = locales.en!, es = locales.es!;
      expect(Object.keys(en).filter((k) => !(k in es)), "missing in es").toEqual([]);
      expect(Object.keys(es).filter((k) => !(k in en)), "missing in en").toEqual([]);
      for (const k of Object.keys(en)) expect(placeholders(es[k]!), k).toEqual(placeholders(en[k]!));
    });
  }

  it("no key is defined by two sources (one would silently shadow the other)", () => {
    const seen = new Map<string, string>();
    for (const [name, locales] of Object.entries(sources))
      for (const k of Object.keys(locales.en!)) {
        expect(seen.get(k), `${k} in ${name}`).toBeUndefined();
        seen.set(k, name);
      }
  });
});

describe("no untranslated literal text in es", () => {
  const items = all();

  it("no generator shows a word without a displayMessage", () => {
    const offenders = items.flatMap((it) => untranslatedDisplays(it).map((d) => `${it.id}: "${d}"`));
    expect(offenders.slice(0, 10)).toEqual([]);
  });

  it("the slope 'undefined' answer and option read in Spanish", () => {
    const lines = formatText(items.filter((it) => it.distractors.some((d) => d.displayMessage) || it.answer.kind === "keyword"), catalog, "es").join("\n");
    expect(lines).toContain("indefinida");
    expect(lines).not.toMatch(/\bundefined\b/);
  });

  it("the exam and its answer key are fully Spanish", () => {
    const sample = items.filter((it) => it.answer.kind === "keyword").slice(0, 2).concat(items.slice(0, 3));
    const html = renderExamHtml(sample, { title: catalog.t({ key: "cli.examTitle" }, "es"), locale: "es", catalog, answerKey: true });
    expect(html).toContain("Clave de respuestas");
    expect(html).toContain("Examen de muestra de ExamMaker");
    expect(html).toContain('<html lang="es">');
    expect(html).not.toMatch(/Answer key|\bundefined\b|sample exam/);
  });

  it("--text labels follow the locale", () => {
    const [, en] = formatText(items.slice(0, 1), catalog, "en");
    const [, es] = formatText(items.slice(0, 1), catalog, "es");
    expect(en).toMatch(/^\s+answer: .+ distractors: /);
    expect(es).toMatch(/^\s+respuesta: .+ distractores: /);
  });
});

describe("decimal comma in es", () => {
  // No generator on this branch emits decimals yet, so build one instance by hand on top of a real one.
  const base = generate(pack.generators[0]!, { seed: "dec", level: 0 });
  const inst = {
    ...base,
    math: "\bar{x}=\frac{7}{2}=3.5",
    answer: { kind: "rational" as const, value: { num: 7, den: 2 }, display: "3.5", math: "3.5", equivalence: "decimal" as const, tolerance: 0.001 },
    distractors: [{ display: "2.25", math: "2.25", errorType: "arithmetic" }, { display: "x = 4.5", errorType: "arithmetic" }, { display: "7", errorType: "arithmetic" }],
    solution: [{ message: base.solution[0]!.message, math: "7\div 2=3.5" }],
  };

  it("--text shows 3,5 in es and 3.5 in en", () => {
    const es = formatText([inst], catalog, "es").join("\n");
    expect(es).toContain("respuesta: 3,5");
    expect(es).toContain("2,25 | x = 4,5 | 7");
    expect(es).toContain("[\bar{x}=\frac{7}{2}=3{,}5]");
    expect(formatText([inst], catalog, "en").join("\n")).toContain("answer: 3.5");
  });

  it("the HTML exam localises options, answer key and formulas", () => {
    const html = renderExamHtml([inst], { title: "t", locale: "es", catalog, answerKey: true });
    expect(html).toContain("<li data-letter=");
    // Options with LaTeX are typeset like in practice mode (TeX-safe comma); plain-text options read 4,5.
    expect(html).toContain(String.raw`<span class="math">\(2{,}25\)</span>`);
    expect(html).toMatch(/>x = 4,5</);
    expect(html).toMatch(/\) 3,5<\/b>/);
    expect(html).toContain("7\div 2=3{,}5");
    const body = html.slice(html.indexOf("<body>"), html.indexOf("<script"));
    expect(body).not.toMatch(/\d\.\d/);
  });
});

describe("decimals inside prompt parameters", () => {
  it("localises string and numeric params in es and leaves en alone", () => {
    const c = buildCatalog();
    c.register("en", { "test.decimals": "Data: {data}; mean {m}." }).register("es", { "test.decimals": "Datos: {data}; media {m}." });
    const ref = { key: "test.decimals", params: { data: "41.4; 45.8; 7", m: 31.25 } };
    expect(c.t(ref, "es")).toBe("Datos: 41,4; 45,8; 7; media 31,25.");
    expect(c.t(ref, "en")).toBe("Data: 41.4; 45.8; 7; mean 31.25.");
  });
});
