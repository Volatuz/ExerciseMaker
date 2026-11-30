import { defineExercise, pickRationalDistractors, rat } from "@exammaker/core";
import type { InstanceBody, RationalCandidate, SolutionStep } from "@exammaker/core";

type Kind = "arrange" | "podium" | "codes" | "repeated" | "together" | "unknown";

const KINDS_BY_LEVEL: Record<number, Kind[]> = {
  0: ["arrange", "podium"],
  1: ["podium", "codes", "arrange"],
  2: ["repeated", "together", "unknown"],
};
const VARIANTS: Record<Kind, number> = { arrange: 3, podium: 3, codes: 2, repeated: 2, together: 2, unknown: 2 };

const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));
/** Ordered selections without repetition: n (n−1) … (n−r+1). */
const P = (n: number, r: number) => fact(n) / fact(n - r);
const C = (n: number, r: number) => P(n, r) / fact(r);
const cand = (value: number, errorType: string): RationalCandidate => ({ value: rat(value), errorType });

/** Letters used for the repeated-letters kind; language-neutral capitals. */
const LETTERS = ["A", "B", "C", "D", "E"];

export const permutations = defineExercise({
  id: "combinatorics.permutations",
  topic: "statistics.combinatorics",
  tags: ["permutations", "variations", "counting", "factorial"],
  curriculum: ["US.CCSS.HSS-CP.B.9"],
  description:
    "Count ordered arrangements. Level 0: arranging n objects (n!) and podiums P(n, r); level 1: larger podiums and codes with repetition (k^r); level 2: arrangements with repeated letters, two people who must stay together, and solving P(n, 2) = k for n.",
  generate({ rng, level }) {
    const kind = rng.pick(KINDS_BY_LEVEL[level] as Kind[]);
    let result: number;
    let wrong: RationalCandidate[];
    let steps: SolutionStep[];
    let params: Record<string, number | string>;
    let math: string | undefined;

    switch (kind) {
      case "arrange": {
        const n = level === 0 ? rng.int(3, 5) : rng.int(5, 7);
        result = fact(n);
        wrong = [cand(n ** n, "repetition-allowed"), cand(n * (n - 1), "stopped-early"), cand(fact(n - 1), "off-by-one"), cand((n * (n + 1)) / 2, "added-instead-of-multiplied")];
        steps = [{ message: { key: "perm.step.arrange", params: { n } }, math: `${n}!=${Array.from({ length: n }, (_, i) => n - i).join("\\cdot ")}=${result}` }];
        params = { n };
        break;
      }
      case "podium": {
        const n = level === 0 ? rng.int(4, 8) : rng.int(8, 15);
        const r = level === 0 ? 2 : rng.int(3, 4);
        result = P(n, r);
        wrong = [cand(C(n, r), "order-ignored"), cand(n ** r, "repetition-allowed"), cand(n * r, "n-times-r"), cand(P(n, r - 1), "off-by-one"), cand(P(n - 1, r), "off-by-one")];
        steps = [{ message: { key: "perm.step.podium", params: { n, r } }, math: `${Array.from({ length: r }, (_, i) => n - i).join("\\cdot ")}=${result}` }];
        params = { n, r };
        break;
      }
      case "codes": {
        const k = rng.pick([2, 3, 4, 5, 10]);
        const r = k === 10 ? rng.int(2, 4) : rng.int(3, 5);
        result = k ** r;
        wrong = [cand(r ** k, "swapped-base-exponent"), cand(k * r, "n-times-r"), ...(r <= k ? [cand(P(k, r), "no-repetition")] : []), cand(k ** (r - 1), "off-by-one")];
        steps = [{ message: { key: "perm.step.codes", params: { k, r } }, math: `${Array(r).fill(k).join("\\cdot ")}=${k}^{${r}}=${result}` }];
        params = { k, r };
        break;
      }
      case "repeated": {
        // A multiset of letters with at least one letter repeated, 5 to 7 letters in all.
        const distinct = rng.int(2, 4);
        const counts = Array.from({ length: distinct }, () => rng.int(1, 3));
        const n = counts.reduce((a, b) => a + b, 0);
        if (n < 5 || n > 7 || counts.every((c) => c === 1)) return null;
        const denom = counts.reduce((a, c) => a * fact(c), 1);
        result = fact(n) / denom;
        const biggest = Math.max(...counts);
        wrong = [cand(fact(n), "ignored-repeats"), cand(fact(n) / fact(biggest), "partial-repeats"), cand(fact(distinct), "distinct-letters-only"), cand(result * 2, "arithmetic")];
        const letters = counts.flatMap((c, i) => Array(c).fill(LETTERS[i]!) as string[]);
        const word = rng.shuffle(letters).join(", ");
        steps = [
          {
            message: { key: "perm.step.repeated", params: { n } },
            math: `\\frac{${n}!}{${counts.map((c) => `${c}!`).join("\\,")}}=\\frac{${fact(n)}}{${denom}}=${result}`,
          },
        ];
        params = { letters: word, n };
        break;
      }
      case "together": {
        const n = rng.int(4, 7);
        result = 2 * fact(n - 1);
        wrong = [cand(fact(n - 1), "forgot-block-order"), cand(fact(n), "ignored-constraint"), cand(fact(n) - 2 * fact(n - 1), "counted-apart"), cand(2 * fact(n - 2), "off-by-one")];
        steps = [
          { message: { key: "perm.step.together.block", params: { blocks: n - 1 } }, math: `${n - 1}!=${fact(n - 1)}` },
          { message: { key: "perm.step.together.inside" }, math: `2\\cdot ${fact(n - 1)}=${result}` },
        ];
        params = { n };
        break;
      }
      case "unknown": {
        const n = rng.int(5, 15);
        const v = P(n, 2);
        result = n;
        math = `P(n,2)=${v}`;
        wrong = [cand(n + 1, "off-by-one"), cand(n - 1, "off-by-one"), cand(v / 2, "perm-halved"), cand(Math.round(Math.sqrt(2 * v)), "used-combinations")];
        steps = [{ message: { key: "perm.step.unknown" }, math: `n(n-1)=${v}\\Rightarrow ${n}\\cdot ${n - 1}=${v}\\Rightarrow n=${n}` }];
        params = { v };
        break;
      }
    }

    const fallbacks = [result + 1, result - 1, result * 2, result + 10].map((v) => cand(v, "arithmetic"));
    const distractors = pickRationalDistractors(rng, rat(result), wrong.filter((c) => c.value.num > 0 && c.value.den === 1), fallbacks.filter((c) => c.value.num > 0));
    if (!distractors) return null;

    const hints: InstanceBody["hints"] = { general: { key: `hint.perm.${kind}` } };
    for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };

    return {
      prompt: { key: `perm.prompt.${kind}.${rng.int(1, VARIANTS[kind])}`, params },
      math,
      params: { kind, ...params },
      answer: { kind: "rational", value: rat(result), display: String(result), math: String(result), equivalence: "value" },
      distractors,
      hints,
      solution: steps,
    };
  },
});
