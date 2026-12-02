import { defineExercise, pickRationalDistractors, rat, STANDARD_FORMATS } from "@exammaker/core";
import type { InstanceBody, RationalCandidate, SolutionStep } from "@exammaker/core";

type Kind = "basic" | "temps" | "greater" | "smaller";

const KINDS_BY_LEVEL: Record<number, Kind[]> = {
  0: ["basic"],
  1: ["temps"],
  2: ["greater", "smaller", "temps"],
};
const VARIANTS: Record<Kind, number> = { basic: 3, temps: 3, greater: 2, smaller: 2 };

const cand = (value: number, errorType: string): RationalCandidate => ({ value: rat(value), errorType });
/** Integer with a typographic minus, as elsewhere in the pack. */
const num = (n: number) => (n < 0 ? `−${-n}` : String(n));
const tex = (n: number) => (n < 0 ? `(${n})` : String(n));
const list = (xs: readonly number[]) => xs.map(num).join(", ");

export const range = defineExercise({
  id: "statistics.range",
  topic: "statistics.descriptive",
  tags: ["range", "spread", "statistics"],
  curriculum: ["US.CCSS.6.SP.B.5"],
  description:
    "Range (largest minus smallest value) of a data set. Level 0: five or six positive values; level 1: temperatures with negative values; level 2: also find an unknown extreme value from the range.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const kind = rng.pick(KINDS_BY_LEVEL[level] as Kind[]);
    const n = level === 0 ? rng.int(5, 6) : rng.int(6, 7);
    const [lo, hi] = kind === "basic" ? [1, 30] : kind === "temps" ? (level === 1 ? [-12, 20] : [-25, 35]) : [5, 90];
    const data = Array.from({ length: n }, () => rng.int(lo, hi));
    const max = Math.max(...data), min = Math.min(...data);
    if (max - min < 3) return null;
    if (kind === "temps" && min >= 0) return null; // the point of this kind is a negative minimum

    let result: number;
    let wrong: RationalCandidate[];
    let steps: SolutionStep[];
    let params: Record<string, string | number>;
    let extra: Record<string, number> = {};

    if (kind === "basic" || kind === "temps") {
      result = max - min;
      wrong = [cand(max, "only-max"), cand(data[n - 1]! - data[0]!, "unsorted-range"), cand(data[0]! - data[n - 1]!, "unsorted-range"), cand(max + min, "range-sign-error")];
      steps = [
        { message: { key: "range.step.extremes", params: { max: num(max), min: num(min) } } },
        { message: { key: "range.step.subtract" }, math: `${max}-${tex(min)}=${result}` },
      ];
      params = { data: list(data) };
    } else {
      // An extra value beyond one end, chosen so that it really is the new maximum (or minimum).
      const spread = rng.int(max - min + 5, max - min + 40);
      const target = kind === "greater" ? min + spread : max - spread;
      if (kind === "smaller" && target < 1) return null;
      result = target;
      const r = spread;
      wrong =
        kind === "greater"
          ? [cand(r, "used-range"), cand(max + r, "wrong-end"), cand(r - min, "range-sign-error"), cand(min - r, "added-range")]
          : [cand(r, "used-range"), cand(min - r, "wrong-end"), cand(r - max, "range-sign-error"), cand(max + r, "added-range")];
      steps =
        kind === "greater"
          ? [{ message: { key: "range.step.greater", params: { min } }, math: `x-${min}=${r}\\Rightarrow x=${min}+${r}=${result}` }]
          : [{ message: { key: "range.step.smaller", params: { max } }, math: `${max}-x=${r}\\Rightarrow x=${max}-${r}=${result}` }];
      params = { data: list(data), r };
      extra = { range: r };
    }

    const fallbacks = [result + 1, result - 1, result + 2, result - 2, result + 10].map((v) => cand(v, "arithmetic"));
    const keep = (c: RationalCandidate) => c.value.num !== 0 && (kind === "temps" || c.value.num > 0);
    const distractors = pickRationalDistractors(rng, rat(result), wrong.filter(keep), fallbacks.filter(keep));
    if (!distractors) return null;

    const hints: InstanceBody["hints"] = { general: { key: `hint.range.${kind === "temps" ? "basic" : kind}` } };
    for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };

    return {
      prompt: { key: `range.prompt.${kind}.${rng.int(1, VARIANTS[kind])}`, params },
      params: { kind, data, ...extra },
      answer: { kind: "rational", value: rat(result), display: num(result), math: String(result), equivalence: "value" },
      distractors,
      hints,
      solution: steps,
    };
  },
});
