import type { ExerciseInstance } from "@exammaker/core";

export interface Choice {
  text: string;
  /** LaTeX form of the option, when the generator provides one. */
  math?: string;
  correct: boolean;
  /** The mistake this option models; absent on the correct option. */
  errorType?: string;
}

/** Deterministic option order: answer plus distractors, ordered by a hash of the instance id. */
export function choicesFor(inst: ExerciseInstance): Choice[] {
  const ans = inst.answer;
  const answerMath = ans.kind === "rational" || ans.kind === "expression" ? ans.math : undefined;
  const all: Choice[] = [
    { text: ans.kind === "multi" ? "" : ans.display, ...(answerMath !== undefined && { math: answerMath }), correct: true },
    ...inst.distractors.map((d) => ({ text: d.display, ...(d.math !== undefined && { math: d.math }), correct: false, errorType: d.errorType })),
  ];
  const h = (s: string) => [...(s + inst.id)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);
  return all.sort((x, y) => h(x.text) - h(y.text));
}
