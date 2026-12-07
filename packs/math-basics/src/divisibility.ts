/**
 * Divisibility: which numbers a divisor divides (tick every one, or pick the one), and division with a remainder
 * (quotient and remainder as two typed answers). Every number is a whole number.
 */
import { defineExercise, rat } from "@exammaker/core";
import type { Distractor, InstanceBody, Rng, SelectOption, SolutionStep, ValueAnswer } from "@exammaker/core";
import { variant } from "@exammaker/kit-math/kit";

// ---------------------------------------------------------------------------------------------
// integers.divisibility

/** Divisors and number range per level: last-digit rules, digit-sum rules, last two digits, then 8 and 11, then composites. */
const DIV_LEVELS: { divisors: number[]; lo: number; hi: number; options: number }[] = [
  { divisors: [2, 5, 10], lo: 10, hi: 999, options: 5 },
  { divisors: [3, 9], lo: 100, hi: 999, options: 5 },
  { divisors: [4, 6], lo: 100, hi: 9999, options: 6 },
  { divisors: [8, 11], lo: 100, hi: 9999, options: 6 },
  { divisors: [12, 15, 18], lo: 100, hi: 9999, options: 6 },
];

const digits = (n: number) => String(n).split("").map(Number);
const digitSum = (n: number) => digits(n).reduce((a, b) => a + b, 0);
const divides = (d: number, n: number) => n % d === 0;

/**
 * The typical mistake that would make `n` (not a multiple of d) look divisible by d, or null if it does not look
 * divisible by any rule a student is likely to misapply.
 */
export function divisibilityTrap(d: number, n: number): string | null {
  if (divides(d, n)) return null;
  const ds = digits(n), last = ds[ds.length - 1]!, rest = ds.slice(0, -1);
  switch (d) {
    case 2:
      return rest.some((x) => x % 2 === 0) ? "div-wrong-digit" : null;
    case 5:
      return rest.some((x) => x === 0 || x === 5) ? "div-wrong-digit" : null;
    case 10:
      return last === 5 || rest.includes(0) ? "div-wrong-digit" : null;
    case 3:
      return last % 3 === 0 && last !== 0 ? "div-last-digit-3" : null;
    case 9:
      return divides(3, digitSum(n)) ? "div-sum-3-not-9" : null;
    case 4:
      return divides(2, n) ? "div-even-not-4" : null;
    case 8:
      return divides(4, n) ? "div-4-not-8" : null;
    case 11:
      return divides(11, digitSum(n)) ? "div-11-sum" : null;
    case 6:
      return divides(2, n) || divides(3, n) ? "div-one-factor" : null;
    case 12:
      return divides(6, n) || divides(4, n) ? "div-one-factor" : null;
    case 15:
      return divides(3, n) || divides(5, n) ? "div-one-factor" : null;
    case 18:
      return divides(6, n) || divides(9, n) ? "div-one-factor" : null;
    default:
      return null;
  }
}

/** A number in [lo, hi] that passes `ok`, or null after a fixed number of tries (redraw). */
function drawWhere(rng: Rng, lo: number, hi: number, ok: (n: number) => boolean): number | null {
  for (let t = 0; t < 400; t++) {
    const n = rng.int(lo, hi);
    if (ok(n)) return n;
  }
  return null;
}

const multipleOf = (rng: Rng, d: number, lo: number, hi: number) => d * rng.int(Math.ceil(lo / d), Math.floor(hi / d));

/** One check per number: n = d·q (+ r). */
const checkStep = (d: number, n: number): SolutionStep => {
  const q = Math.floor(n / d), r = n % d;
  return r === 0
    ? { message: { key: "div.step.yes", params: { n: String(n), d } }, math: `${n}=${d}\\cdot ${q}` }
    : { message: { key: "div.step.no", params: { n: String(n), d, r } }, math: `${n}=${d}\\cdot ${q}+${r}` };
};

/** Hints for the rule of d and for each mistake that appears. */
function divisibilityHints(d: number, errorTypes: (string | undefined)[]): InstanceBody["hints"] {
  const hints: InstanceBody["hints"] = { general: { key: `div.rule.${d}` } };
  for (const e of errorTypes) if (e) hints[e] = { key: `hint.${e}`, params: { d } };
  return hints;
}

/** Wrong numbers: at least `traps` that look divisible by a misapplied rule, the rest any non-multiple. */
function wrongNumbers(rng: Rng, d: number, lo: number, hi: number, count: number, traps: number, taken: number[]): number[] | null {
  const out: number[] = [];
  for (let k = 0; k < count; k++) {
    const n = drawWhere(rng, lo, hi, (n) => !divides(d, n) && !taken.includes(n) && !out.includes(n) && (k >= traps || divisibilityTrap(d, n) !== null));
    if (n === null) return null;
    out.push(n);
  }
  return out;
}

export const integerDivisibility = defineExercise({
  id: "integers.divisibility",
  topic: "arithmetic.integers",
  tags: ["integers", "divisibility", "divisors", "multiples"],
  curriculum: ["US.CCSS.4.OA.B.4", "US.CCSS.6.NS.B.4"],
  description:
    "Divisibility rules. Level 0: by 2, 5 and 10; level 1: by 3 and 9; level 2: by 4 and 6; level 3: by 8 and 11; level 4: by 12, 15 and 18. Tick every number the divisor divides (multi-select), or pick the one it divides; the wrong options are numbers that pass a misapplied rule.",
  levels: 5,
  formats: ["multi-select", "choice", "true-false"],
  generate({ rng, level, format }) {
    const { divisors, lo, hi, options } = DIV_LEVELS[level]!;
    const d = rng.pick(divisors);

    if (format === "multi-select") {
      const right = rng.int(2, 3);
      const rights: number[] = [];
      for (let t = 0; t < 50 && rights.length < right; t++) {
        const n = multipleOf(rng, d, lo, hi);
        if (!rights.includes(n)) rights.push(n);
      }
      if (rights.length < right) return null;
      const wrongs = wrongNumbers(rng, d, lo, hi, options - right, rng.int(1, 2), rights);
      if (!wrongs) return null;
      const numbers = rng.shuffle([...rights, ...wrongs]);
      const opts: SelectOption[] = numbers.map((n) => {
        if (divides(d, n)) return { display: String(n), correct: true };
        return { display: String(n), correct: false, errorType: divisibilityTrap(d, n) ?? "div-remainder" };
      });
      return {
        prompt: variant(rng, "div.select.prompt", 3, { d }),
        params: { kind: "select", d, numbers },
        answer: { kind: "select", options: opts },
        distractors: [],
        hints: divisibilityHints(d, opts.map((o) => o.errorType)),
        solution: [{ message: { key: `div.rule.${d}` } }, ...numbers.map((n) => checkStep(d, n))],
      };
    }

    // choice and true-false: the one multiple among three numbers that only look divisible.
    const answer = multipleOf(rng, d, lo, hi);
    const wrongs = wrongNumbers(rng, d, lo, hi, 3, 2, [answer]);
    if (!wrongs) return null;
    const distractors: Distractor[] = wrongs.map((n) => ({ display: String(n), math: String(n), errorType: divisibilityTrap(d, n) ?? "div-remainder" }));
    return {
      prompt: variant(rng, "div.choice.prompt", 3, { d }),
      params: { kind: "choice", d, numbers: [answer, ...wrongs] },
      answer: { kind: "rational", value: rat(answer), display: String(answer), math: String(answer), equivalence: "value" },
      distractors,
      hints: divisibilityHints(d, distractors.map((x) => x.errorType)),
      solution: [{ message: { key: `div.rule.${d}` } }, checkStep(d, answer), ...wrongs.map((n) => checkStep(d, n))],
    };
  },
});

// ---------------------------------------------------------------------------------------------
// integers.division-remainder

/** Word problems: what is shared, the size of each group, and what is left over. */
const CONTEXTS = ["teams", "boxes", "pages"] as const;

/** Dividend range and divisor range per level. */
const DIVREM_RANGES: [number, number, number, number][] = [
  [10, 99, 2, 9],
  [100, 999, 2, 9],
  [20, 500, 3, 15],
  [1000, 9999, 11, 99],
];

const whole = (n: number): ValueAnswer => ({ kind: "rational", value: rat(n), display: String(n), math: String(n), equivalence: "value" });

export const integerDivisionRemainder = defineExercise({
  id: "integers.division-remainder",
  topic: "arithmetic.integers",
  tags: ["integers", "division", "remainder", "quotient"],
  curriculum: ["US.CCSS.4.NBT.B.6", "US.CCSS.6.NS.B.2"],
  description:
    "Whole-number division with a remainder: type the quotient and the remainder. Level 0: two digits by one digit; level 1: three digits by one digit; level 2: word problems (teams, boxes, pages); level 3: four digits by two digits. The remainder is never 0.",
  levels: 4,
  formats: ["open"],
  generate({ rng, level }) {
    const [lo, hi, dlo, dhi] = DIVREM_RANGES[level]!;
    const d = rng.int(dlo, dhi);
    const n = rng.int(lo, hi);
    const q = Math.floor(n / d), r = n % d;
    if (r === 0 || q < 2) return null;

    const context = level === 2 ? rng.pick(CONTEXTS) : null;
    const prompt = context ? { key: `divrem.word.${context}.prompt`, params: { n: String(n), d } } : variant(rng, "divrem.prompt", 3, { n: String(n), d });
    const label = (part: "q" | "r") => ({ key: context ? `divrem.word.${context}.${part}` : `divrem.part.${part}` });
    return {
      prompt,
      ...(context ? {} : { math: `${n}\\div ${d}` }),
      params: { kind: context ? "word" : "plain", n, d, ...(context && { context }) },
      answer: { kind: "multi", parts: [{ label: label("q"), answer: whole(q) }, { label: label("r"), answer: whole(r) }] },
      distractors: [],
      hints: { general: { key: "hint.divrem" } },
      solution: <SolutionStep[]>[
        { message: { key: "divrem.step.multiple", params: { d, m: String(d * q), n: String(n) } }, math: `${d}\\cdot ${q}=${d * q}\\le ${n}<${d * (q + 1)}=${d}\\cdot ${q + 1}` },
        { message: { key: "divrem.step.remainder" }, math: `${n}-${d * q}=${r}` },
        { message: { key: "divrem.step.check", params: { q: String(q), r } }, math: `${n}=${d}\\cdot ${q}+${r},\\quad 0<${r}<${d}` },
      ],
    };
  },
});

export const divisibility = [integerDivisibility, integerDivisionRemainder];
