import { describe, expect, it } from "vitest";
import { assembleExam } from "@exammaker/core";
import { choicesFor, examSheetHtml, renderExamHtml } from "../src/index.js";
import { buildCatalog, generators } from "../src/app/setup.js";

const catalog = buildCatalog();
const rows = [
  { generator: "geometry.slope-two-points", level: 2 as const, count: 4 },
  { generator: "algebra.linear-equations", level: 1 as const, count: 3 },
  { generator: "statistics.central-tendency", level: 0 as const, count: 3 },
];
const items = assembleExam(generators, rows, "sheet");

describe("exam sheet", () => {
  it("numbers every question and gives the right letter for each in the key", () => {
    const html = examSheetHtml(items, { title: "T", locale: "en", catalog, answerKey: true, seed: "sheet" });
    expect(html.match(/<li class="q"/g)).toHaveLength(items.length);
    const grid = [...html.matchAll(/<li value="(\d+)"><b>\d+\.<\/b> ([a-z])<\/li>/g)].map((m) => [Number(m[1]), m[2]]);
    expect(grid).toEqual(items.map((it, i) => [i + 1, String.fromCharCode(97 + choicesFor(it).findIndex((c) => c.correct))]));
    for (let i = 0; i < items.length; i++) expect(html).toContain(`<b>${i + 1}. ${grid[i]![1]}) `);
    expect(html).toContain("10 questions · Seed: sheet");
  });

  it("leaves out the key when asked", () => {
    const html = examSheetHtml(items, { title: "T", locale: "en", catalog, answerKey: false });
    expect(html).not.toContain('class="key"');
    expect(html).not.toContain("Answer key");
    expect(html).not.toContain("Seed");
  });

  it("gives every inlined figure its own clip-path id", () => {
    const html = examSheetHtml(items, { title: "T", locale: "en", catalog });
    const clipIds = [...html.matchAll(/<clipPath id="([^"]+)"/g)].map((m) => m[1]);
    expect(clipIds.length).toBeGreaterThan(0);
    expect(new Set(clipIds).size).toBe(clipIds.length);
    for (const id of clipIds) expect(html).toContain(`url(#${id})`);
  });

  it("is fully Spanish and prints the seed verbatim (no decimal comma)", () => {
    const html = examSheetHtml(items, { title: "Examen", locale: "es", catalog, answerKey: true, seed: "1.5" });
    for (const s of ["Nombre", "Fecha", "10 preguntas", "Semilla: 1.5", "Clave de respuestas", "Soluciones paso a paso", "Elige una respuesta"]) expect(html).toContain(s);
    const text = html.replace(/<[^>]*>/g, " ");
    expect(text).not.toMatch(/\b(Name|Date|questions|Answer key|Worked solutions|Choose|undefined)\b/);
  });

  it("escapes the title and uses the math renderer when given one", () => {
    const html = examSheetHtml(items, { title: '<b>"x"</b>', locale: "en", catalog, renderMath: (l) => `<m>${l.length}</m>` });
    expect(html).toContain("&lt;b&gt;&quot;x&quot;&lt;/b&gt;");
    expect(html).toContain('<span class="math"><m>');
    expect(html).not.toContain("\\(");
  });

  it("standalone page: auto-render scripts only without a math renderer", () => {
    expect(renderExamHtml(items, { title: "T", locale: "en", catalog })).toContain("auto-render.min.js");
    const pre = renderExamHtml(items, { title: "T", locale: "en", catalog, renderMath: () => "<m></m>" });
    expect(pre).not.toContain("<script");
    expect(pre).toContain("katex.min.css");
  });
});
