import type { Answer, ExerciseInstance, MessageRef } from "@exammaker/core";
import type { Catalog } from "@exammaker/i18n";

export interface Choice {
  text: string;
  /** LaTeX form of the option, when the generator provides one. */
  math?: string;
  /** Localised form of a word-valued option; see Distractor.displayMessage. */
  displayMessage?: MessageRef;
  correct: boolean;
  /** The mistake this option models; absent on the correct option. */
  errorType?: string;
}

/** Deterministic option order: answer plus distractors, ordered by a hash of the instance id. */
export function choicesFor(inst: ExerciseInstance): Choice[] {
  const ans = inst.answer;
  const answerMath = ans.kind === "rational" || ans.kind === "expression" ? ans.math : undefined;
  const all: Choice[] = [
    {
      text: ans.kind === "multi" ? "" : ans.display,
      ...(answerMath !== undefined && { math: answerMath }),
      ...(ans.kind === "keyword" && ans.displayMessage && { displayMessage: ans.displayMessage }),
      correct: true,
    },
    ...inst.distractors.map((d) => ({
      text: d.display,
      ...(d.math !== undefined && { math: d.math }),
      ...(d.displayMessage && { displayMessage: d.displayMessage }),
      correct: false,
      errorType: d.errorType,
    })),
  ];
  const h = (s: string) => [...(s + inst.id)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);
  return all.sort((x, y) => h(x.text) - h(y.text));
}

/** Text of an option in `locale` (ordering always uses the language-neutral `text`). */
export function choiceText(c: Choice, catalog: Catalog, locale: string): string {
  return catalog.display({ display: c.text, ...(c.displayMessage && { displayMessage: c.displayMessage }) }, locale);
}

/** Text of an answer in `locale`; multi-part answers read "label: value; label: value". */
export function answerText(a: Answer, catalog: Catalog, locale: string): string {
  switch (a.kind) {
    case "multi":
      return a.parts.map((p) => `${p.label}: ${answerText(p.answer, catalog, locale)}`).join("; ");
    case "keyword":
      return catalog.display(a, locale);
    default:
      return catalog.display({ display: a.display }, locale);
  }
}
