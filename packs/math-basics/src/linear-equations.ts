import { defineExercise, pickRationalDistractors, rat, ratLatex, ratText, STANDARD_FORMATS } from "@exammaker/core";
import type { GeneratorContext, InstanceBody, RationalCandidate, Rational, Rng } from "@exammaker/core";
import { type Expr, add, div, linear, mul, num, sub, term, toAscii, toLatex, variable } from "./expr.js";

const VARIABLES = ["x", "y", "z", "m", "n"];
const PROMPT_VARIANTS = 6;

interface Built {
  lhs: Expr;
  rhs: Expr;
  /** Intermediate equation shown in the worked solution. */
  mid: [Expr, Expr];
  s: number;
  mistakes: RationalCandidate[];
}

const R = (n: number, d = 1) => rat(n, d);
const mistake = (num_: number, den: number, errorType: string): RationalCandidate => ({ value: R(num_, den), errorType });

type Builder = (rng: Rng, v: string) => Built | null;

// ---- Level 0: two steps, natural numbers ---------------------------------------------------
// Every builder picks the SOLUTION first and derives the constant that makes the equation true.

const L0_AX_PLUS_B: Builder = (rng, v) => {
  const a = rng.int(2, 11), s = rng.int(1, 14), b = rng.int(1, 36);
  const c = a * s + b;
  return {
    lhs: linear(a, v, b), rhs: num(c), mid: [term(a, v), num(c - b)], s,
    mistakes: [mistake(c + b, a, "wrong-inverse-operation"), mistake(c - b, 1, "forgot-to-divide")],
  };
};

const L0_AX_MINUS_B: Builder = (rng, v) => {
  const a = rng.int(2, 11), s = rng.int(1, 14), b = rng.int(1, 36);
  const c = a * s - b;
  if (c < 1) return null;
  return {
    lhs: linear(a, v, -b), rhs: num(c), mid: [term(a, v), num(c + b)], s,
    mistakes: [mistake(c - b, a, "wrong-inverse-operation"), mistake(c + b, 1, "forgot-to-divide")],
  };
};

const L0_X_OVER_A_PLUS_B: Builder = (rng, v) => {
  const a = rng.int(2, 7), k = rng.int(1, 12), b = rng.int(1, 24);
  const s = a * k, c = k + b;
  return {
    lhs: add(div(variable(v), num(a)), num(b)), rhs: num(c), mid: [div(variable(v), num(a)), num(k)], s,
    mistakes: [mistake(k, 1, "forgot-to-multiply"), mistake((c + b) * a, 1, "wrong-inverse-operation")],
  };
};

// ---- Level 1: integers, negatives, variable on both sides, parentheses ----------------------

const L1_NEG_AX: Builder = (rng, v) => {
  const a = rng.int(2, 9), s = rng.int(-10, 10), b = rng.int(1, 20);
  if (s === 0) return null;
  const c = -a * s + b;
  return {
    lhs: add(term(-a, v), num(b)), rhs: num(c), mid: [term(-a, v), num(c - b)], s,
    mistakes: [mistake(-s, 1, "sign-error"), mistake(c + b, -a, "wrong-inverse-operation"), mistake(c - b, 1, "forgot-to-divide")],
  };
};

const L1_BOTH_SIDES: Builder = (rng, v) => {
  const a = rng.int(1, 9), c = rng.int(1, 9), s = rng.int(-9, 9), b = rng.int(-15, 15);
  if (a === c || s === 0) return null;
  const d = (a - c) * s + b;
  return {
    lhs: linear(a, v, b), rhs: linear(c, v, d), mid: [term(a - c, v), num(d - b)], s,
    mistakes: [mistake(d - b, a + c, "added-coefficients"), mistake(-s, 1, "sign-error"), mistake(d + b, a - c, "wrong-inverse-operation")],
  };
};

const L1_PARENS: Builder = (rng, v) => {
  const a = rng.int(2, 6), s = rng.int(-9, 9), b = rng.int(-9, 9);
  if (b === 0 || s === 0) return null;
  const c = a * (s + b);
  return {
    lhs: mul(num(a), linear(1, v, b)), rhs: num(c), mid: [linear(1, v, b), num(c / a)], s,
    mistakes: [mistake(c / a + b, 1, "wrong-inverse-operation"), mistake(c - b, a, "forgot-to-distribute"), mistake(c - a * b, 1, "forgot-to-divide")],
  };
};

const L1_X_OVER_A_MINUS_B: Builder = (rng, v) => {
  const a = rng.int(2, 6), k = rng.int(-8, 8), b = rng.int(1, 12);
  if (k === 0) return null;
  const s = a * k, c = k - b;
  return {
    lhs: sub(div(variable(v), num(a)), num(b)), rhs: num(c), mid: [div(variable(v), num(a)), num(k)], s,
    mistakes: [mistake(k, 1, "forgot-to-multiply"), mistake(a * (c - b), 1, "wrong-inverse-operation")],
  };
};

// ---- Level 2: distribution on one side and unknowns on both; fractions ----------------------

const L2_DISTRIBUTE_BOTH: Builder = (rng, v) => {
  const a = rng.int(2, 6), d = rng.int(1, 5), b = rng.int(-6, 6), c = rng.int(1, 12), s = rng.int(-8, 8);
  if (a === d || b === 0 || s === 0) return null;
  const e = a * (s + b) - c - d * s;
  if (Math.abs(e) > 60) return null;
  return {
    lhs: sub(mul(num(a), linear(1, v, b)), num(c)), rhs: linear(d, v, e),
    mid: [term(a - d, v), num(e + c - a * b)], s,
    mistakes: [
      mistake(e + c - b, a - d, "forgot-to-distribute"),
      mistake(e - a * b - c, a - d, "sign-error-on-term"),
      mistake(-s, 1, "sign-error"),
    ],
  };
};

const L2_FRACTION_PLUS_C: Builder = (rng, v) => {
  const b = rng.int(2, 6), k = rng.int(-5, 6), s = rng.int(-10, 10), c = rng.int(1, 9);
  const a = b * k - s;
  if (a === 0 || Math.abs(a) > 20 || s === 0) return null;
  const d = k + c;
  return {
    lhs: add(div(linear(1, v, a), num(b)), num(c)), rhs: num(d),
    mid: [linear(1, v, a), num((d - c) * b)], s,
    mistakes: [
      mistake(d - c - a, 1, "forgot-to-multiply"),
      mistake((d - c) * b + a, 1, "sign-error-on-term"),
      mistake((d + c) * b - a, 1, "wrong-inverse-operation"),
    ],
  };
};

const L2_FRACTION_EQUALS_D: Builder = (rng, v) => {
  const a = rng.int(2, 6), c = rng.int(2, 5), d = rng.int(-6, 8), s = rng.int(-8, 8);
  const b = c * d - a * s;
  if (Math.abs(b) > 30 || b === 0 || s === 0) return null;
  return {
    lhs: div(linear(a, v, b), num(c)), rhs: num(d), mid: [linear(a, v, b), num(c * d)], s,
    mistakes: [mistake(d - b, a, "forgot-to-multiply"), mistake(c * d + b, a, "sign-error-on-term"), mistake(c * d - b, 1, "forgot-to-divide")],
  };
};

const BUILDERS: Record<number, Builder[]> = {
  0: [L0_AX_PLUS_B, L0_AX_MINUS_B, L0_X_OVER_A_PLUS_B],
  1: [L1_NEG_AX, L1_BOTH_SIDES, L1_PARENS, L1_X_OVER_A_MINUS_B],
  2: [L2_DISTRIBUTE_BOTH, L2_FRACTION_PLUS_C, L2_FRACTION_EQUALS_D],
};

const eqLatex = (l: Expr, r: Expr) => `${toLatex(l)}=${toLatex(r)}`;

function build({ rng, level }: GeneratorContext): InstanceBody | null {
  const v = rng.pick(VARIABLES);
  const built = rng.pick(BUILDERS[level] as Builder[])(rng, v);
  if (!built) return null;
  const { lhs, rhs, mid, s, mistakes } = built;

  const answer: Rational = R(s);
  const fallbacks: RationalCandidate[] = [
    { value: R(-s), errorType: "sign-error" },
    { value: R(s + 1), errorType: "arithmetic" },
    { value: R(s - 1), errorType: "arithmetic" },
    { value: R(2 * s), errorType: "arithmetic" },
    { value: R(s + 2), errorType: "arithmetic" },
  ];
  const distractors = pickRationalDistractors(rng, answer, [...mistakes], fallbacks);
  if (!distractors) return null;

  const swapped = rng.chance(level === 0 ? 0.25 : 0.3);
  const [L, Rr] = swapped ? [rhs, lhs] : [lhs, rhs];

  const hints: InstanceBody["hints"] = { general: { key: "hint.linear.general" } };
  for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };

  return {
    prompt: { key: `linear.prompt.${rng.int(1, PROMPT_VARIANTS)}`, params: { v } },
    math: eqLatex(L, Rr),
    params: { variable: v, left: toAscii(L), right: toAscii(Rr) },
    answer: {
      kind: "rational", value: answer, display: `${v} = ${ratText(answer)}`, math: `${v}=${ratLatex(answer)}`, equivalence: "value",
    },
    distractors: distractors.map((d) => ({ ...d, display: `${v} = ${d.display}`, math: `${v}=${d.math}` })),
    hints,
    solution: [
      { message: { key: "linear.step.simplify", params: { v } }, math: eqLatex(mid[0], mid[1]) },
      { message: { key: "linear.step.solve", params: { v } }, math: `${v}=${ratLatex(answer)}` },
      { message: { key: "linear.step.check", params: { v, value: s } } },
    ],
  };
}

export const linearEquations = defineExercise({
  id: "algebra.linear-equations",
  topic: "algebra.linear-equations",
  tags: ["equations", "linear", "one-variable"],
  curriculum: ["US.CCSS.HSA-REI.B.3", "US.CCSS.8.EE.C.7"],
  description:
    "Solve a linear equation in one unknown. Level 0: two-step with natural numbers; level 1: negatives, parentheses, unknown on both sides; level 2: distribution plus unknowns on both sides, and fractions. Solutions are always integers.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate: build,
});

