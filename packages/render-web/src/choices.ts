import type { Answer, ExerciseInstance, Item, MessageRef } from "@exammaker/core";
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

/** Deterministic hash of a string plus the instance id: orders options and picks the true/false claim. */
const hashWith = (inst: ExerciseInstance, s: string) => [...(s + inst.id)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);

/** The single value of choice, open and true-false answers, or null for other kinds. */
const singleValue = (a: Answer) => (a.kind === "rational" || a.kind === "keyword" || a.kind === "expression" ? a : null);

/** Deterministic option order: answer plus distractors, ordered by a hash of the instance id. Empty if the answer is not a single value. */
export function choicesFor(inst: ExerciseInstance): Choice[] {
  const ans = singleValue(inst.answer);
  if (!ans) return [];
  const all: Choice[] = [
    {
      text: ans.display,
      ...(ans.kind !== "keyword" && ans.math !== undefined && { math: ans.math }),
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
  return all.sort((x, y) => hashWith(inst, x.text) - hashWith(inst, y.text));
}

/**
 * The proposed answer of a true-false question: the real answer about half of the time, else one of the
 * distractors (so a "true" reply then shows that distractor's hint). Fixed per instance id.
 */
export function trueFalseClaim(inst: ExerciseInstance): Choice {
  const options = choicesFor(inst);
  const wrong = options.filter((c) => !c.correct);
  const h = Math.abs(hashWith(inst, "true-false"));
  if (h % 2 === 0 || wrong.length === 0) return options.find((c) => c.correct)!;
  return wrong[(h >> 1) % wrong.length]!;
}

/** Text of an option or item in `locale` (ordering always uses the language-neutral `text`). */
export function choiceText(c: Choice, catalog: Catalog, locale: string): string {
  return catalog.display({ display: c.text, ...(c.displayMessage && { displayMessage: c.displayMessage }) }, locale);
}

/** An answer item as a Choice-shaped value, for rendering with the same helpers. */
export const itemChoice = (x: Item, correct = false): Choice => ({ text: x.display, ...(x.math !== undefined && { math: x.math }), ...(x.displayMessage && { displayMessage: x.displayMessage }), correct });

/** Text of an answer in `locale`. Several values are separated by "; " (a comma is a decimal sign in some languages). */
export function answerText(a: Answer, catalog: Catalog, locale: string): string {
  const show = (x: Item) => catalog.display(x, locale);
  switch (a.kind) {
    case "multi":
      return a.parts.map((p) => `${catalog.t(p.label, locale)}: ${show(p.answer)}`).join("; ");
    case "select":
      return a.options.filter((o) => o.correct).map(show).join("; ");
    case "order":
      return a.order.map((i) => show(a.items[i]!)).join(" → ");
    case "match":
      return a.left.map((l, i) => `${show(l)} → ${show(a.right[a.pairs[i]!]!)}`).join("; ");
    default:
      return show(a);
  }
}
