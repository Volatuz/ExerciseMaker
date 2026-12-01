import { localizeLatexDecimals } from "@exammaker/core";
import type { ExerciseInstance, MessageRef } from "@exammaker/core";
import { renderSvg } from "@exammaker/figures";
import type { Catalog } from "@exammaker/i18n";
import { answerText, choicesFor, choiceText } from "./choices.js";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface ExamOptions {
  title: string;
  locale: string;
  catalog: Catalog;
  /** Show the answer key and worked solutions after the questions, starting on a new page. */
  answerKey?: boolean;
  /** Printed on the exam and the key so a teacher can match them and regenerate the exam. */
  seed?: string;
  /**
   * LaTeX to trusted HTML (e.g. KaTeX's renderToString). Without it, formulas are left as `\(...\)` for KaTeX
   * auto-render, which renderExamHtml loads from a CDN.
   */
  renderMath?: (latex: string) => string;
}

/** Letter of the k-th option: a, b, c, ... */
export const optionLetter = (k: number) => String.fromCharCode(97 + k);

/**
 * The printable exam as an HTML fragment (`<article class="exam-sheet">`): header with name/date lines, numbered
 * questions with figures and lettered options, then optionally an answer key with a quick-grading grid and the
 * worked solutions. Every text is escaped; only generated SVG and `renderMath` output are inserted as HTML.
 * Used both by the web app (preview and print) and by the standalone page from renderExamHtml.
 */
export function examSheetHtml(items: readonly ExerciseInstance[], o: ExamOptions): string {
  const t = (key: string, params?: MessageRef["params"]) => esc(o.catalog.t(params ? { key, params } : { key }, o.locale));
  const math = (latex: string) => {
    const tex = localizeLatexDecimals(latex, o.locale);
    return `<span class="math">${o.renderMath ? o.renderMath(tex) : `\\(${esc(tex)}\\)`}</span>`;
  };
  const meta = [t("exam.questionCount", { n: items.length }), ...(o.seed !== undefined ? [`${t("exam.seed")}: ${esc(o.seed)}`] : [])].join(" · ");

  const questions = items
    .map((it, i) => {
      const fig = it.figure ? `<div class="figure">${renderSvg(it.figure, { title: o.catalog.t(it.figure.alt, o.locale), id: `q${i + 1}` })}</div>` : "";
      const cs = choicesFor(it);
      // Short options (numbers, small fractions) sit on one row; anything longer gets two columns.
      const short = cs.length <= 4 && cs.every((c) => (c.math ?? choiceText(c, o.catalog, o.locale)).length <= 16);
      const choices = cs
        .map((c, k) => `<li data-letter="${optionLetter(k)}">${c.math !== undefined ? math(c.math) : esc(choiceText(c, o.catalog, o.locale))}</li>`)
        .join("");
      return `<li class="q" value="${i + 1}"><p class="prompt">${t(it.prompt.key, it.prompt.params)}</p>${it.math ? `<p class="eq">${math(it.math)}</p>` : ""}${fig}<ol class="choices${short ? " short" : ""}" type="a">${choices}</ol></li>`;
    })
    .join("\n");

  const letters = items.map((it) => optionLetter(choicesFor(it).findIndex((c) => c.correct)));
  const key = o.answerKey
    ? `<section class="key"><h2>${t("exam.answerKey")}</h2><p class="sheet-meta">${esc(o.title)} · ${meta}</p>
<ol class="key-grid" aria-label="${t("exam.answerKey")}">${letters.map((l, i) => `<li value="${i + 1}"><b>${i + 1}.</b> ${l}</li>`).join("")}</ol>
<h3>${t("exam.solutions")}</h3>${items
        .map((it, i) => {
          const steps = it.solution.map((s) => `<li>${t(s.message.key, s.message.params)}${s.math ? ` ${math(s.math)}` : ""}</li>`).join("");
          return `<div class="k"><b>${i + 1}. ${letters[i]}) ${esc(answerText(it.answer, o.catalog, o.locale))}</b><ul>${steps}</ul></div>`;
        })
        .join("\n")}</section>`
    : "";

  return `<article class="exam-sheet" lang="${esc(o.locale)}">
<header class="sheet-head"><h1>${esc(o.title)}</h1>
<div class="sheet-fields"><span>${t("exam.name")}: <span class="blank"></span></span><span>${t("exam.date")}: <span class="blank short"></span></span></div>
<p class="sheet-meta">${meta}</p><p class="instructions">${t("exam.instructions")}</p></header>
<ol class="questions">
${questions}
</ol>
${key}
</article>`;
}

/** Screen and print styles for the sheet. Used by the standalone page and injected by the web app (one source). */
export const SHEET_CSS = `.exam-sheet{color:#111;background:#fff;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.exam-sheet h1{font-size:1.5rem;margin:0 0 .5rem}.exam-sheet h2{font-size:1.25rem;margin:0 0 .25rem}.exam-sheet h3{font-size:1.05rem;margin:1.25rem 0 .5rem}
.sheet-fields{display:flex;flex-wrap:wrap;gap:.5rem 2rem;margin:.25rem 0}.sheet-fields>span{display:flex;align-items:flex-end;gap:.4rem;flex:1 1 14rem}
.blank{flex:1;border-bottom:1px solid #111;min-width:8rem;height:1.2em}.blank.short{flex:0 1 10rem}
.sheet-meta{color:#555;font-size:.85rem;margin:.25rem 0}.instructions{margin:.5rem 0 1rem;font-style:italic}
.questions{padding-left:1.75rem;margin:0}.q{break-inside:avoid;margin:0 0 1.25rem;padding-left:.25rem}.q::marker{font-weight:700}
.q .prompt{margin:0 0 .4rem;font-size:1rem}.q .eq{font-size:1.2rem;margin:.25rem 0 .5rem}.q .figure{margin:.25rem 0;text-align:center}.q .figure svg{max-width:14rem;height:auto}
.q .choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.2rem 1.5rem;padding-left:1.5rem;margin:.25rem 0 0}
.q .choices.short{grid-template-columns:repeat(4,minmax(0,1fr))}
.key{break-before:page;margin-top:2.5rem;padding-top:1rem;border-top:2px solid #111}
.key-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(4.5rem,1fr));gap:.2rem .75rem;list-style:none;padding:0;margin:.75rem 0}
.k{break-inside:avoid}.k ul{margin:.2rem 0 .8rem}`;

/** One standalone HTML page: the exam sheet plus its styles. KaTeX CSS (and, without renderMath, KaTeX) load from a CDN. */
export function renderExamHtml(items: readonly ExerciseInstance[], o: ExamOptions): string {
  const autoRender = o.renderMath
    ? ""
    : `<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js" onload="renderMathInElement(document.body,{delimiters:[{left:'\\\\(',right:'\\\\)',display:false}]})"></script>
`;
  return `<!doctype html>
<html lang="${esc(o.locale)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(o.title)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<style>
body{margin:2rem auto;max-width:46rem;padding:0 1rem;background:#fff}
${SHEET_CSS}
@page{margin:16mm}@media print{body{margin:0;max-width:none;padding:0}}
</style></head><body>
${examSheetHtml(items, o)}
${autoRender}</body></html>
`;
}
