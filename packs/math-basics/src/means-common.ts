import { rat } from "@exammaker/core";
import type { Distractor, InstanceBody, Level, Rational, Rng, SolutionStep } from "@exammaker/core";

/**
 * Shared helpers for the mean generators (geometric, harmonic, quadratic).
 *
 * Level 0 is built answer-first, so the answer is an exact integer.
 * Levels 1 and 2 draw more data and ask for the answer rounded to two decimal places; the answer is stored
 * as the rounded value with `decimal` equivalence, so any response within 0.01 is accepted.
 * Levels 3 and 4 draw data with hundredths and ask for thousandths (tolerance 0.001) and ten-thousandths (0.0001).
 */

/** Tolerance for rounded answers; distractors must sit well outside it. */
export const TOLERANCE = 0.01;
const MIN_GAP = 0.05;

export interface MeanCandidate {
  value: number;
  errorType: string;
}

/** Round to `places` decimals as an exact rational, or null when the draw sits too close to a rounding boundary. */
export function roundTo(x: number, places = 2): Rational | null {
  const scaled = x * 10 ** places;
  const frac = scaled - Math.floor(scaled);
  if (Math.abs(frac - 0.5) < 1e-6) return null;
  return rat(Math.round(scaled), 10 ** places);
}
export const round2 = (x: number) => roundTo(x, 2);

/** "12.5" -> "12.50" style text for a value already rounded to `places`; integers stay plain at level 0. */
export function fmt(x: number, decimals: boolean, places = 2): string {
  if (!decimals && Number.isInteger(x)) return String(x);
  return x.toFixed(places);
}

/** Data values as LaTeX and as plain text. Both use ";" so neither clashes with a decimal comma (3{,}5 in es). */
export const dataLatex = (values: number[]) => values.map(String).join(";\\ ");
export const dataText = (values: number[]) => values.map(String).join("; ");

/**
 * Pick three distinct distractors, each at least MIN_GAP from the answer and from each other,
 * displayed with the same rounding as the answer.
 */
export function pickMeanDistractors(rng: Rng, answer: number, candidates: MeanCandidate[], fallbacks: MeanCandidate[], decimals: boolean, places = 2): Distractor[] | null {
  const taken: number[] = [answer];
  const out: Distractor[] = [];
  const consider = (c: MeanCandidate) => {
    if (out.length >= 3 || !Number.isFinite(c.value) || c.value <= 0) return;
    const r = decimals || !Number.isInteger(c.value) ? roundTo(c.value, places) : rat(c.value);
    if (!r) return;
    const v = r.num / r.den;
    if (taken.some((t) => Math.abs(t - v) < MIN_GAP)) return;
    taken.push(v);
    const display = fmt(v, decimals || !Number.isInteger(v), places);
    out.push({ display, math: display, errorType: c.errorType });
  };
  rng.shuffle(candidates).forEach(consider);
  rng.shuffle(fallbacks).forEach(consider);
  return out.length === 3 ? out : null;
}

export const arithmeticMean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Draw `count` positive values for levels 1 and 2. Level 2 mixes in values with one decimal place. */
export function drawValues(rng: Rng, level: Level, count: number, min: number, max: number): number[] {
  const values: number[] = [];
  for (let i = 0; i < count; i++) {
    if (level === 2 && rng.chance(0.4)) values.push(rng.int(min * 10, max * 10) / 10);
    else values.push(rng.int(min, max));
  }
  return values;
}

/**
 * Draw `count` values for levels 3 and 4, in [min, max): level 3 mixes tenths and hundredths (at least one value
 * with hundredths), level 4 gives every value hundredths.
 */
export function drawFineValues(rng: Rng, level: Level, count: number, min: number, max: number): number[] {
  const values: number[] = [];
  for (let i = 0; i < count; i++) {
    const places = level === 4 || i === 0 || rng.chance(0.5) ? 2 : 1;
    let v: number;
    do v = rng.int(min * 10 ** places, max * 10 ** places - 1); while (v % 10 === 0);
    values.push(v / 10 ** places);
  }
  return rng.shuffle(values);
}

/** Decimal places the answer (and the distractors) are rounded to at each level. Level 0 answers are exact, but non-integer distractors still use two. */
export const ROUND_PLACES = [2, 2, 2, 3, 4] as const;

export const allEqual = (xs: number[]) => xs.every((x) => x === xs[0]);

export interface MeanBodyInput {
  rng: Rng;
  level: Level;
  name: "geometric" | "harmonic" | "quadratic";
  promptVariants: number;
  values: number[];
  /** The exact (unrounded) mean as a float. */
  exact: number;
  /** Exact integer answer at level 0; null at levels 1 and 2. */
  exactInteger: number | null;
  mistakes: MeanCandidate[];
  steps: SolutionStep[];
}

export function meanBody(i: MeanBodyInput): InstanceBody | null {
  const rounded = i.exactInteger === null;
  const places = ROUND_PLACES[i.level] ?? 2;
  const value = rounded ? roundTo(i.exact, places) : rat(i.exactInteger as number);
  if (!value) return null;
  const v = value.num / value.den;
  if (v <= 0) return null;
  const display = fmt(v, rounded, places);

  const fallbacks: MeanCandidate[] = [
    { value: v + 1, errorType: "arithmetic" },
    { value: v - 1, errorType: "arithmetic" },
    { value: v * 2, errorType: "arithmetic" },
    { value: v + 2, errorType: "arithmetic" },
  ];
  const distractors = pickMeanDistractors(i.rng, v, i.mistakes, fallbacks, rounded, places);
  if (!distractors) return null;

  const hints: InstanceBody["hints"] = { general: { key: `hint.means.${i.name}` } };
  for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };

  const steps = [...i.steps];
  if (rounded)
    steps.push(
      places === 2
        ? { message: { key: "means.step.round", params: { value: display } }, math: `\\approx ${display}` }
        : { message: { key: "means.step.round-to", params: { places, value: display } }, math: `\\approx ${display}` },
    );

  return {
    prompt: {
      key: `means.${i.name}.prompt.${i.rng.int(1, i.promptVariants)}`,
      params: { data: dataText(i.values), count: i.values.length, rounding: !rounded ? "exact" : places === 2 ? "round" : `round${places}` },
    },
    math: dataLatex(i.values),
    params: { values: i.values, rounded, ...(places > 2 && { places }) },
    answer: rounded
      ? { kind: "rational", value, display, math: display, equivalence: "decimal", tolerance: places === 2 ? TOLERANCE : 10 ** -places }
      : { kind: "rational", value, display, math: display, equivalence: "value" },
    distractors,
    hints,
    solution: steps,
  };
}
