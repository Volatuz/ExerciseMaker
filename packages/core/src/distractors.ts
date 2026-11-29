import type { Rng } from "./rng.js";
import type { Distractor, Rational } from "./types.js";
import { eq, ratLatex, ratText } from "./rational.js";

export interface RationalCandidate {
  value: Rational;
  errorType: string;
}

/**
 * Choose `count` distinct distractors that never equal the answer.
 * Candidates are tagged with the mistake that yields them; `fallbacks` pad the list if too few survive.
 */
export function pickRationalDistractors(
  rng: Rng,
  answer: Rational,
  candidates: RationalCandidate[],
  fallbacks: RationalCandidate[],
  count = 3,
): Distractor[] | null {
  const taken: Rational[] = [answer];
  const out: Distractor[] = [];
  const consider = (c: RationalCandidate) => {
    if (out.length >= count) return;
    if (!Number.isFinite(c.value.num) || taken.some((t) => eq(t, c.value))) return;
    taken.push(c.value);
    out.push({ display: ratText(c.value), math: ratLatex(c.value), errorType: c.errorType });
  };
  rng.shuffle(candidates).forEach(consider);
  rng.shuffle(fallbacks).forEach(consider);
  return out.length === count ? out : null;
}
