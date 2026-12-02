import { localizeLatexDecimals } from "@exammaker/core";
import type { ExerciseInstance, MessageRef } from "@exammaker/core";
import { renderSvg } from "@exammaker/figures";
import type { Catalog } from "@exammaker/i18n";
import { answerText, choicesFor, choiceText, itemChoice, trueFalseClaim, type Choice } from "./choices.js";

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
 * The short answer for the key grid: the letter for choice, T/F for true-false, the letters of the ticked options,
 * the letters in order, "1c 2a" for matching, and the value itself for typed answers.
 */
export function keyEntry(it: ExerciseInstance, catalog: Catalog, locale: string): string {
  const t = (key: string) => catalog.t({ key }, locale);
  const a = it.answer;
  switch (it.format) {
    case "choice":
      return optionLetter(choicesFor(it).findIndex((c) => c.correct));
    case "true-false":
      return t(trueFalseClaim(it).correct ? "exam.trueShort" : "exam.falseShort");
    case "multi-select":
      return a.kind === "select" ? a.options.flatMap((o, k) => (o.correct ? [optionLetter(k)] : [])).join(", ") : "";
    case "order":
      return a.kind === "order" ? a.order.map(optionLetter).join(", ") : "";
    case "match":
      return a.kind === "match" ? a.pairs.map((p, i) => `${i + 1}${optionLetter(p)}`).join(" ") : "";
    case "open":
      return answerText(a, catalog, locale);
  }
}

/**
 * The printable exam as an HTML fragment (`<article class="exam-sheet">`): header with name/date lines, numbered
 * questions with figures and the space to answer in each one's format (lettered options, a line to write on,
 * true/false, items to order or match), then optionally an answer key with a quick-grading grid and the worked
 * solutions. Every text is escaped; only generated SVG and `renderMath` output are inserted as HTML.
 * Used both by the web app (preview and print) and by the standalone page from renderExamHtml.
 */
export function examSheetHtml(items: readonly ExerciseInstance[], o: ExamOptions): string {
  const t = (key: string, params?: MessageRef["params"]) => esc(o.catalog.t(params ? { key, params } : { key }, o.locale));
  const math = (latex: string) => {
    const tex = localizeLatexDecimals(latex, o.locale);
    return `<span class="math">${o.renderMath ? o.renderMath(tex) : `\\(${esc(tex)}\\)`}</span>`;
  };
  const show = (c: Choice) => (c.math !== undefined ? math(c.math) : esc(choiceText(c, o.catalog, o.locale)));
  const meta = [t("exam.questionCount", { n: items.length }), ...(o.seed !== undefined ? [`${t("exam.seed")}: ${esc(o.seed)}`] : [])].join(" · ");
  const allChoice = items.every((it) => it.format === "choice");
  /** Short options (numbers, small fractions) sit on one row; anything longer gets two columns. */
  const isShort = (cs: Choice[]) => cs.length <= 4 && cs.every((c) => (c.math ?? choiceText(c, o.catalog, o.locale)).length <= 16);
  const letters = (cs: Choice[], cls: string) => `<ol class="choices ${cls}${isShort(cs) ? " short" : ""}" type="a">${cs.map((c, k) => `<li data-letter="${optionLetter(k)}">${show(c)}</li>`).join("")}</ol>`;

  function answerSpace(it: ExerciseInstance): string {
    const a = it.answer;
    switch (it.format) {
      case "choice":
        return letters(choicesFor(it), "");
      case "open":
        return a.kind === "multi"
          ? `<div class="write">${a.parts.map((p) => `<p>${esc(o.catalog.t(p.label, o.locale))}: <span class="blank"></span></p>`).join("")}</div>`
          : `<div class="write"><p>${t("exam.answer")}: <span class="blank"></span></p></div>`;
      case "true-false":
        return `<p class="claim">${t("exam.claim")}: <b>${show(trueFalseClaim(it))}</b></p><p class="tf"><span class="box"></span> ${t("exam.true")} <span class="box"></span> ${t("exam.false")}</p>`;
      case "multi-select":
        return a.kind === "select" ? letters(a.options.map((x) => itemChoice(x)), "ticks") : "";
      case "order":
        return a.kind === "order" ? `${letters(a.items.map((x) => itemChoice(x)), "")}<p class="write order">${a.items.map(() => `<span class="box wide"></span>`).join(" ")}</p>` : "";
      case "match":
        return a.kind === "match"
          ? `<div class="match"><ol class="left">${a.left.map((x) => `<li>${show(itemChoice(x))} <span class="box"></span></li>`).join("")}</ol><ol class="right" type="a">${a.right.map((x, k) => `<li data-letter="${optionLetter(k)}">${show(itemChoice(x))}</li>`).join("")}</ol></div>`
          : "";
    }
  }

  const questions = items
    .map((it, i) => {
      const fig = it.figure ? `<div class="figure">${renderSvg(it.figure, { title: o.catalog.t(it.figure.alt, o.locale), id: `q${i + 1}`, t: (m) => o.catalog.t(m, o.locale) })}</div>` : "";
      // In an exam of only multiple-choice questions the general instructions say it all; otherwise each
      // question says how to answer it.
      const directive = allChoice ? "" : `<p class="directive">${t(`exam.directive.${it.format}`)}</p>`;
      return `<li class="q" value="${i + 1}"><p class="prompt">${t(it.prompt.key, it.prompt.params)}</p>${it.math ? `<p class="eq">${math(it.math)}</p>` : ""}${fig}${directive}${answerSpace(it)}</li>`;
    })
    .join("\n");

  const entries = items.map((it) => keyEntry(it, o.catalog, o.locale));
  const key = o.answerKey
    ? `<section class="key"><h2>${t("exam.answerKey")}</h2><p class="sheet-meta">${esc(o.title)} · ${meta}</p>
<ol class="key-grid" aria-label="${t("exam.answerKey")}">${entries.map((e, i) => `<li value="${i + 1}"${e.length > 6 ? ' class="wide"' : ""}><b>${i + 1}.</b> ${esc(e)}</li>`).join("")}</ol>
<h3>${t("exam.solutions")}</h3>${items
        .map((it, i) => {
          const steps = it.solution.map((s) => `<li>${t(s.message.key, s.message.params)}${s.math ? ` ${math(s.math)}` : ""}</li>`).join("");
          const full = answerText(it.answer, o.catalog, o.locale);
          const entry = entries[i]!;
          const head = it.format === "choice" ? `${entry}) ${full}` : entry === full ? full : `${entry} · ${full}`;
          return `<div class="k"><b>${i + 1}. ${esc(head)}</b><ul>${steps}</ul></div>`;
        })
        .join("\n")}</section>`
    : "";

  return `<article class="exam-sheet" lang="${esc(o.locale)}">
<header class="sheet-head"><h1>${esc(o.title)}</h1>
<div class="sheet-fields"><span>${t("exam.name")}: <span class="blank"></span></span><span>${t("exam.date")}: <span class="blank short"></span></span></div>
<p class="sheet-meta">${meta}</p><p class="instructions">${t(allChoice ? "exam.instructions" : "exam.instructionsMixed")}</p></header>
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
.q .directive{margin:.1rem 0 .3rem;font-size:.85rem;font-style:italic;color:#444}
.q .write p{display:flex;align-items:flex-end;gap:.4rem;margin:.6rem 0 0;max-width:24rem}.q .write.order{display:flex;flex-wrap:wrap;gap:.5rem;margin:.6rem 0 0 1.5rem}
.q .claim{margin:.25rem 0}.q .tf{display:flex;align-items:center;gap:.4rem;margin:.25rem 0}.q .tf .box+*{margin-right:1rem}
.box{display:inline-block;width:1.1em;height:1.1em;border:1px solid #111;border-radius:2px;vertical-align:-.2em}.box.wide{width:2.6em;height:1.6em}
.q .choices.ticks>li{list-style:none;position:relative}.q .choices.ticks>li::before{content:attr(data-letter) ") ";font-variant-numeric:tabular-nums}
.q .choices.ticks>li::after{content:"";position:absolute;left:-1.5rem;top:.2em;width:.9em;height:.9em;border:1px solid #111;border-radius:2px}
.q .match{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.25rem 2rem;margin:.25rem 0 0}.q .match ol{margin:0;padding-left:1.5rem}
.q .match .left li{display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin:.15rem 0}.q .match .right li{margin:.15rem 0}
.key{break-before:page;margin-top:2.5rem;padding-top:1rem;border-top:2px solid #111}
.key-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(4.5rem,1fr));gap:.2rem .75rem;list-style:none;padding:0;margin:.75rem 0}.key-grid li.wide{grid-column:span 2}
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
