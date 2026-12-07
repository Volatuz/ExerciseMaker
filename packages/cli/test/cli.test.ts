import { describe, expect, it } from "vitest";
import { generate, levelsOf } from "@exammaker/core";
import { translationProblems } from "@exammaker/i18n";
import { registry } from "@exammaker/registry";
import { renderExamHtml, webLocales } from "@exammaker/render-web";
import { untranslatedDisplays } from "@exammaker/verify";
import { buildCatalog, cliLocales, formatText } from "../src/text.js";

const catalog = buildCatalog();
const sources = { packs: registry.locales, web: webLocales, cli: cliLocales };
const all = () =>
  registry.generators.flatMap((def) => def.formats.flatMap((format) => levelsOf(def).flatMap((level) => Array.from({ length: 60 }, (_, i) => generate(def, { seed: `i18n-${i}`, level, format })))));

describe("catalog parity", () => {
  for (const [name, locales] of Object.entries(sources)) {
    it(`${name}: has English, and translations only use English keys with the same placeholders`, () => {
      expect(Object.keys(locales)).toContain("en");
      for (const [l, msgs] of Object.entries(locales)) if (l !== "en") expect(translationProblems(locales.en!, msgs), l).toEqual([]);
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
    const lines = formatText(items.filter((it) => it.format === "choice" && (it.distractors.some((d) => d.displayMessage) || it.answer.kind === "keyword")), catalog, "es").join("\n");
    expect(lines).toContain("indefinida");
    expect(lines).not.toMatch(/\bundefined\b/);
  });

  it("the exam and its answer key are fully Spanish", () => {
    // Keyword answers, plus one exercise of every answer type.
    const sample = items.filter((it) => it.answer.kind === "keyword").slice(0, 2).concat(items.slice(0, 3));
    for (const f of ["open", "true-false", "multi-select", "order", "match"]) sample.push(items.find((it) => it.format === f)!);
    const html = renderExamHtml(sample, { title: catalog.t({ key: "cli.examTitle" }, "es"), locale: "es", catalog, answerKey: true });
    expect(html).toContain("Clave de respuestas");
    expect(html).toContain("Examen de muestra de ExamMaker");
    expect(html).toContain('<html lang="es">');
    expect(html).not.toMatch(/Answer key|\bundefined\b|sample exam|Proposed answer|True|False|Answer:|Write the|Tick every/);
    expect(html).toContain("Respuesta propuesta");
  });

  it("--text labels follow the locale", () => {
    const choice = items.filter((it) => it.format === "choice").slice(0, 1);
    const [, en] = formatText(choice, catalog, "en");
    const [, es] = formatText(choice, catalog, "es");
    expect(en).toMatch(/^\s+answer: .+ distractors: /);
    expect(es).toMatch(/^\s+respuesta: .+ distractores: /);
  });
});

describe("decimal comma in es", () => {
  // No generator on this branch emits decimals yet, so build one instance by hand on top of a real one.
  const base = generate(registry.generators[0]!, { seed: "dec", level: 0, format: "choice" });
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
