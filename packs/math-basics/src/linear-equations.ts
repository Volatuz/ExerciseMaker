import { defineExercise, OPEN_FIRST, pickRationalDistractors, rat, ratLatex, ratText } from "@exammaker/core";
import type { GeneratorContext, InstanceBody, RationalCandidate, Rational, Rng } from "@exammaker/core";
import { type Expr, add, div, linear, mul, num, sub, term, toAscii, toLatex, variable } from "@exammaker/kit-math/expr";

const VARIABLES = ["x", "y", "z", "m", "n"];
const PROMPT_VARIANTS = 6;

interface Built {
  lhs: Expr;
  rhs: Expr;
  /** Intermediate equation shown in the worked solution. */
  mid: [Expr, Expr];
  /** The solution: an integer up to level 2, possibly a fraction from level 3 on. */
  s: number | Rational;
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

// ---- Levels 3 and 4: fractional solutions, fractions on both sides, nested parentheses -------------------------
// The solution is chosen first, as p/q, and the coefficient of the unknown is made a multiple of q so every
// constant stays an integer.

const gcdN = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcdN(b, a % b));
/** A fraction p/q in lowest terms with q ≥ 2 dividing `k` (or null if k has no such divisor). */
function fractionalSolution(rng: Rng, k: number, pMax: number): Rational | null {
  const qs = [2, 3, 4, 5, 6, 7, 8, 9].filter((q) => k % q === 0);
  if (!qs.length) return null;
  const q = rng.pick(qs), p = rng.int(-pMax, pMax);
  if (p === 0 || gcdN(p, q) !== 1) return null;
  return R(p, q);
}
/** A mistake whose formula divides by `den`, left out when that is 0. */
const maybe = (n: number, den: number, errorType: string): RationalCandidate[] => (den === 0 ? [] : [mistake(n, den, errorType)]);
const times = (k: number, r: Rational) => (k * r.num) / r.den; // an integer when r.den divides k

const L3_DISTRIBUTE_FRACTION: Builder = (rng, v) => {
  const a = rng.int(2, 9), d = rng.int(-9, 9), b = rng.int(-12, 12), c = rng.int(-20, 20);
  const k = a - d;
  if (k === 0 || b === 0 || c === 0) return null;
  const sol = fractionalSolution(rng, k, 3 * Math.abs(k));
  if (!sol) return null;
  const e = times(k, sol) - c + a * b;
  return {
    lhs: sub(mul(num(a), linear(1, v, b)), num(c)), rhs: linear(d, v, e),
    mid: [term(k, v), num(e + c - a * b)], s: sol,
    mistakes: [
      mistake(e + c - b, k, "forgot-to-distribute"),
      ...maybe(e + c - a * b, a + d, "added-coefficients"),
      mistake(e - c - a * b, k, "sign-error-on-term"),
      mistake(-sol.num, sol.den, "sign-error"),
    ],
  };
};

const L3_TWO_FRACTIONS: Builder = (rng, v) => {
  const a = rng.int(2, 9), b = rng.int(2, 9), c = rng.int(-12, 12);
  if (a === b || c === 0) return null;
  const sol = R(a * b * c, a + b);
  if (sol.den === 1) return null;
  return {
    lhs: add(div(variable(v), num(a)), div(variable(v), num(b))), rhs: num(c),
    mid: [term(a + b, v), num(a * b * c)], s: sol,
    mistakes: [mistake(a * b * c, 1, "forgot-to-divide"), mistake(c * (a + b), 1, "forgot-to-multiply"), mistake(-sol.num, sol.den, "sign-error")],
  };
};

const L4_FRACTIONS_BOTH: Builder = (rng, v) => {
  const b = rng.int(2, 8), d = rng.int(2, 8), a = rng.int(-12, 12), c = rng.int(-12, 12), e = rng.int(-9, 9);
  if (b === d || a === 0 || c === 0 || e === 0) return null;
  // d(x + a) − b(x − c) = b·d·e  →  (d − b)x = bde − ad − bc
  const k = d - b, rhs = b * d * e - a * d - b * c;
  const sol = R(rhs, k);
  if (sol.num === 0) return null;
  return {
    lhs: sub(div(linear(1, v, a), num(b)), div(linear(1, v, -c), num(d))), rhs: num(e),
    mid: [term(k, v), num(rhs)], s: sol,
    mistakes: [
      mistake(b * d * e - a * d + b * c, k, "sign-error-on-term"),
      mistake(e - a * d - b * c, k, "forgot-to-multiply"),
      mistake(rhs, d + b, "added-coefficients"),
      mistake(-sol.num, sol.den, "sign-error"),
    ],
  };
};

const L4_NESTED: Builder = (rng, v) => {
  const a = rng.int(2, 5), b = rng.int(2, 5), c = rng.int(-9, 9), d = rng.int(-9, 9);
  // a[x − b(x + c)] = dx + e  →  (a(1 − b) − d)x = e + abc
  const k = a * (1 - b) - d;
  if (k === 0 || c === 0 || d === 0) return null;
  const sol = rng.chance(0.75) ? fractionalSolution(rng, k, 2 * Math.abs(k)) : R(rng.int(-9, 9));
  if (!sol || sol.num === 0) return null;
  const e = times(k, sol) - a * b * c;
  if (Math.abs(e) > 200) return null;
  return {
    lhs: mul(num(a), sub(variable(v), mul(num(b), linear(1, v, c)))), rhs: linear(d, v, e),
    mid: [term(k, v), num(e + a * b * c)], s: sol,
    mistakes: [
      mistake(e - a * c, k, "forgot-to-distribute"),
      mistake(e - a * b * c, k, "sign-error-on-term"),
      ...maybe(e + a * b * c, a * (1 + b) - d, "sign-error"),
    ],
  };
};

const BUILDERS: Record<number, Builder[]> = {
  3: [L3_DISTRIBUTE_FRACTION, L3_TWO_FRACTIONS],
  4: [L4_FRACTIONS_BOTH, L4_NESTED],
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

  const answer: Rational = typeof s === "number" ? R(s) : s;
  const shifted = (k: number, m = 1) => R(m * answer.num + k * answer.den, answer.den);
  const fallbacks: RationalCandidate[] = [
    { value: shifted(0, -1), errorType: "sign-error" },
    { value: shifted(1), errorType: "arithmetic" },
    { value: shifted(-1), errorType: "arithmetic" },
    { value: shifted(0, 2), errorType: "arithmetic" },
    { value: shifted(2), errorType: "arithmetic" },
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
      { message: { key: "linear.step.check", params: { v, value: answer.den === 1 ? answer.num : ratText(answer) } } },
    ],
  };
}

export const linearEquations = defineExercise({
  id: "algebra.linear-equations",
  topic: "algebra.linear-equations",
  tags: ["equations", "linear", "one-variable"],
  curriculum: ["US.CCSS.HSA-REI.B.3", "US.CCSS.8.EE.C.7"],
  description:
    "Solve a linear equation in one unknown. Level 0: two-step with natural numbers; level 1: negatives, parentheses, unknown on both sides; level 2: distribution plus unknowns on both sides, and fractions (solutions up to level 2 are integers); level 3: fractional solutions, distribution with unknowns on both sides, and x/a + x/b = c; level 4: fractions on both sides, (x + a)/b − (x − c)/d = e, and nested parentheses a[x − b(x + c)] = dx + e.",
  levels: 5,
  formats: OPEN_FIRST,
  generate: build,
});

