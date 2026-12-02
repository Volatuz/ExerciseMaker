import { defineExercise, pickRationalDistractors, rat, STANDARD_FORMATS } from "@exammaker/core";
import type { InstanceBody, RationalCandidate, SolutionStep } from "@exammaker/core";

/** C(n, r) with an exact multiplicative loop (every intermediate product is divisible). */
function C(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  r = Math.min(r, n - r);
  let v = 1;
  for (let i = 1; i <= r; i++) v = (v * (n - r + i)) / i;
  return v;
}

/** Permutations P(n, r) = n!/(n-r)! */
function P(n: number, r: number): number {
  let v = 1;
  for (let i = 0; i < r; i++) v *= n - i;
  return v;
}

type Kind = "notation" | "context" | "pairs" | "groups" | "atleast" | "diagonals" | "unknown";

/** How many English prompt variants exist per kind (keys combinations.prompt.<kind>.1..N). */
const VARIANTS: Record<Kind, number> = { notation: 4, context: 5, pairs: 4, groups: 3, atleast: 3, diagonals: 3, unknown: 3 };

const KINDS_BY_LEVEL: Record<number, Kind[]> = {
  0: ["notation", "context"],
  1: ["context", "pairs"],
  2: ["groups", "atleast", "diagonals", "unknown"],
};

const cand = (value: number, errorType: string): RationalCandidate => ({ value: rat(value), errorType });
const binom = (n: number, r: number) => `\\binom{${n}}{${r}}`;
const formulaStep = (n: number, r: number, v: number): SolutionStep => ({
  message: { key: "combinations.step.formula" },
  math: `${binom(n, r)}=\\frac{${n}!}{${r}!\\,${n - r}!}=${v}`,
});

export const combinations = defineExercise({
  id: "combinatorics.combinations",
  topic: "statistics.combinatorics",
  tags: ["combinations", "counting", "binomial-coefficient"],
  curriculum: ["US.CCSS.HSS-CP.B.9"],
  description:
    "Count unordered selections C(n, r). Level 0: direct notation and simple selections; level 1: larger r (symmetry) and pairs; level 2: two groups, 'at least one', polygon diagonals, and solving C(n, 2) = k for n.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const kind = rng.pick(KINDS_BY_LEVEL[level] as Kind[]);
    const variant = rng.int(1, VARIANTS[kind]);
    const key = `combinations.prompt.${kind}.${variant}`;

    let params: Record<string, number>;
    let result: number; // the numeric answer
    let math: string | undefined;
    let steps: SolutionStep[];
    let wrong: RationalCandidate[];

    switch (kind) {
      case "notation":
      case "context": {
        const n = kind === "notation" ? rng.int(4, 9) : rng.int(4, 8);
        const r = rng.int(2, 3);
        params = { n, r };
        result = C(n, r);
        if (kind === "notation" && variant === 3) math = `${binom(n, r)}`;
        steps = [formulaStep(n, r, result)];
        wrong = [cand(P(n, r), "order-matters"), cand(n * r, "multiplied-instead"), cand(C(n + 1, r), "off-by-one"), cand(C(n, r - 1), "off-by-one")];
        break;
      }
      case "pairs": {
        const n = rng.int(5, 16);
        params = { n };
        result = C(n, 2);
        steps = [{ message: { key: "combinations.step.pairs" } }, formulaStep(n, 2, result)];
        wrong = [cand(n * (n - 1), "order-matters"), cand(n * n, "multiplied-instead"), cand(C(n + 1, 2), "off-by-one"), cand(2 * n, "multiplied-instead")];
        break;
      }
      case "groups": {
        const a = rng.int(4, 8), b = rng.int(3, 7), x = rng.int(2, 3), y = rng.int(2, 3);
        params = { a, b, x, y };
        result = C(a, x) * C(b, y);
        steps = [{ message: { key: "combinations.step.groups" }, math: `${binom(a, x)}\\cdot${binom(b, y)}=${C(a, x)}\\cdot ${C(b, y)}=${result}` }];
        wrong = [
          cand(C(a, x) + C(b, y), "added-instead-of-multiplied"),
          cand(C(a + b, x + y), "ignored-groups"),
          cand(P(a, x) * P(b, y), "order-matters"),
          cand(C(a, x) * C(b, x), "wrong-group-size"),
        ];
        break;
      }
      case "atleast": {
        const a = rng.int(4, 7), b = rng.int(3, 6), r = rng.int(3, 4);
        params = { a, b, r };
        result = C(a + b, r) - C(a, r);
        steps = [{ message: { key: "combinations.step.atleast" }, math: `${binom(a + b, r)}-${binom(a, r)}=${C(a + b, r)}-${C(a, r)}=${result}` }];
        wrong = [
          cand(C(a + b, r), "forgot-to-subtract"),
          cand(b * C(a + b - 1, r - 1), "double-counted"),
          cand(C(b, r), "only-one-case"),
          cand(C(a + b, r) + C(a, r), "added-instead-of-subtracted"),
        ];
        break;
      }
      case "diagonals": {
        const n = rng.int(6, 14);
        params = { n };
        result = C(n, 2) - n;
        steps = [{ message: { key: "combinations.step.diagonals" }, math: `${binom(n, 2)}-${n}=${C(n, 2)}-${n}=${result}` }];
        wrong = [cand(C(n, 2), "counted-sides"), cand(n * (n - 3), "double-counted"), cand(C(n, 2) - 1, "arithmetic"), cand(n - 3, "arithmetic")];
        break;
      }
      case "unknown": {
        const n = rng.int(5, 16);
        const v = C(n, 2);
        params = { v };
        result = n;
        steps = [{ message: { key: "combinations.step.unknown" }, math: `\\frac{n(n-1)}{2}=${v}\\Rightarrow n(n-1)=${2 * v}\\Rightarrow n=${n}` }];
        wrong = [cand(n + 1, "off-by-one"), cand(n - 1, "off-by-one"), cand(v / 2 === Math.floor(v / 2) ? v / 2 : v, "halved-instead"), cand(2 * v, "forgot-to-solve")];
        break;
      }
    }

    const fallbacks = [cand(result + 1, "arithmetic"), cand(result - 1, "arithmetic"), cand(result + 2, "arithmetic"), cand(result * 2, "arithmetic"), cand(result + 10, "arithmetic")].filter((c) => c.value.num > 0);
    const distractors = pickRationalDistractors(rng, rat(result), wrong.filter((c) => c.value.num > 0), fallbacks);
    if (!distractors) return null;

    const hints: InstanceBody["hints"] = { general: { key: `hint.combinations.${kind}` } };
    for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };

    return {
      prompt: { key, params },
      math,
      params: { kind, ...params },
      answer: { kind: "rational", value: rat(result), display: String(result), math: String(result), equivalence: "value" },
      distractors,
      hints,
      solution: steps,
    };
  },
});
