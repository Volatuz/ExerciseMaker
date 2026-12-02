/**
 * statistics.mean-median-mode: the three measures of one small data set, typed as three answers.
 */
import { defineExercise, rat } from "@exammaker/core";
import type { Rational, Rng, SolutionStep, ValueAnswer } from "@exammaker/core";
import { decLatex, decText, variant } from "./kit.js";

/** Data size and value range per level. Level 0: odd sizes and an integer mean; level 1: even sizes, mean and median may end in .5. */
const SHAPE = [
  { sizes: [5, 7], min: 1, max: 20 },
  { sizes: [6, 8], min: 1, max: 50 },
];

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

const value = (r: Rational): ValueAnswer => ({ kind: "rational", value: r, display: decText(r)!, math: decLatex(r)!, equivalence: "value" });

/**
 * n values with a unique mode (one value 2 or 3 times, the others distinct) whose sum is a multiple of `step`, so
 * the mean is sum/n with denominator n/step. Null (redraw) if the last value cannot be fixed up within the range.
 */
function draw(rng: Rng, n: number, min: number, max: number, step: number): { data: number[]; mode: number; count: number } | null {
  const mode = rng.int(min, max);
  const count = rng.int(2, n >= 7 ? 3 : 2);
  const others: number[] = [];
  for (let t = 0; t < 200 && others.length < n - count - 1; t++) {
    const v = rng.int(min, max);
    if (v !== mode && !others.includes(v)) others.push(v);
  }
  if (others.length < n - count - 1) return null;
  const partial = sum(others) + count * mode;
  let last = rng.int(min, max);
  last += (step - ((partial + last) % step)) % step;
  if (last > max || last === mode || others.includes(last)) return null;
  return { data: rng.shuffle([...Array<number>(count).fill(mode), ...others, last]), mode, count };
}

export const meanMedianMode = defineExercise({
  id: "statistics.mean-median-mode",
  topic: "statistics.descriptive",
  tags: ["mean", "median", "mode", "statistics"],
  curriculum: ["US.CCSS.6.SP.B.5"],
  description:
    "Mean, median and mode of the same data set, typed as three answers. Level 0: five or seven values up to 20, integer mean; level 1: six or eight values up to 50, where the mean and the median may end in .5. The mode is always unique.",
  levels: 2,
  formats: ["open"],
  generate({ rng, level }) {
    const { sizes, min, max } = SHAPE[level]!;
    const n = rng.pick(sizes);
    // Level 0: the mean is a whole number. Level 1: sum a multiple of n/2, so the mean is a whole number or ends in .5.
    const made = draw(rng, n, min, max, level === 0 ? n : n / 2);
    if (!made) return null;
    const { data, mode, count } = made;
    const s = [...data].sort((a, b) => a - b), m = n >> 1;
    const mean = rat(sum(data), n);
    const median = n % 2 ? rat(s[m]!) : rat(s[m - 1]! + s[m]!, 2);
    const tex = (r: Rational) => decLatex(r)!;
    return {
      prompt: variant(rng, "mmm.prompt", 3, { data: data.join(", ") }),
      params: { kind: n % 2 ? "odd" : "even", data },
      answer: {
        kind: "multi",
        parts: [
          { label: { key: "mmm.part.mean" }, answer: value(mean) },
          { label: { key: "mmm.part.median" }, answer: value(median) },
          { label: { key: "mmm.part.mode" }, answer: value(rat(mode)) },
        ],
      },
      distractors: [],
      hints: { general: { key: "hint.mmm" } },
      solution: <SolutionStep[]>[
        { message: { key: "central.step.mean", params: { n } }, math: `\\bar{x}=\\frac{${data.join("+")}}{${n}}=\\frac{${sum(data)}}{${n}}=${tex(mean)}` },
        { message: { key: "central.step.sort" }, math: s.join(",\\ ") },
        n % 2
          ? { message: { key: "central.step.median.odd", params: { position: m + 1 } }, math: `\\tilde{x}=${tex(median)}` }
          : { message: { key: "central.step.median.even", params: { a: m, b: m + 1 } }, math: `\\tilde{x}=\\frac{${s[m - 1]}+${s[m]}}{2}=${tex(median)}` },
        { message: { key: "central.step.mode", params: { value: mode, count } } },
      ],
    };
  },
});
