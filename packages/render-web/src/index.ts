import { localizeLatexDecimals } from "@exammaker/core";
import type { ExerciseInstance } from "@exammaker/core";
import { renderSvg } from "@exammaker/figures";
import type { Catalog } from "@exammaker/i18n";
import { answerText, choicesFor, choiceText } from "./choices.js";

export { answerText, choicesFor, choiceText, type Choice } from "./choices.js";
export { webLocales } from "./locales.js";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface ExamOptions {
  title: string;
  locale: string;
  catalog: Catalog;
  /** Show the answer key and worked solutions after the questions. */
  answerKey?: boolean;
}

function math(latex: string, locale: string): string {
  return `<span class="math">\\(${esc(localizeLatexDecimals(latex, locale))}\\)</span>`;
}

/** Render one standalone HTML page: questions, figures inline as SVG, optional answer key. KaTeX is loaded from a CDN. */
export function renderExamHtml(items: ExerciseInstance[], o: ExamOptions): string {
  const t = (ref: Parameters<Catalog["t"]>[0]) => esc(o.catalog.t(ref, o.locale));
  const questions = items
    .map((it, i) => {
      const fig = it.figure ? `<div class="figure">${renderSvg(it.figure, { title: o.catalog.t(it.figure.alt, o.locale) })}</div>` : "";
      const choices = choicesFor(it)
        .map((c, k) => `<li>${esc(choiceText(c, o.catalog, o.locale))}</li>`.replace("<li>", `<li data-letter="${String.fromCharCode(97 + k)}">`))
        .join("");
      return `<section class="q"><h2>${i + 1}.</h2><p>${t(it.prompt)}</p>${it.math ? `<p class="eq">${math(it.math, o.locale)}</p>` : ""}${fig}<ol class="choices" type="a">${choices}</ol></section>`;
    })
    .join("\n");

  const key = o.answerKey
    ? `<section class="key"><h1>${t({ key: "exam.answerKey" })}</h1>${items
        .map((it, i) => {
          const letter = String.fromCharCode(97 + choicesFor(it).findIndex((c) => c.correct));
          const steps = it.solution.map((s) => `<li>${t(s.message)}${s.math ? ` ${math(s.math, o.locale)}` : ""}</li>`).join("");
          return `<div class="k"><b>${i + 1}. ${letter}) ${esc(answerText(it.answer, o.catalog, o.locale))}</b><ul>${steps}</ul></div>`;
        })
        .join("")}</section>`
    : "";

  return `<!doctype html>
<html lang="${esc(o.locale)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(o.title)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<style>
body{font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#111}
.q{break-inside:avoid;margin:0 0 1.6rem}.q h2{font-size:1rem;margin:0;float:left;width:2rem}.q>*{margin-left:2rem}
.eq{font-size:1.25rem}.figure svg{max-width:100%;height:auto}.choices{padding-left:1.2rem}
.key{margin-top:3rem;border-top:2px solid #111;page-break-before:always}.k ul{margin:.2rem 0 .8rem}
@media print{body{margin:0}}
</style></head><body>
<h1>${esc(o.title)}</h1>
${questions}
${key}
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js" onload="renderMathInElement(document.body,{delimiters:[{left:'\\\\(',right:'\\\\)',display:false}]})"></script>
</body></html>
`;
}

export * from "./practice.js";
export * from "./taxonomy.js";
