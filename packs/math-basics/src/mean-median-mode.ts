/**
 * statistics.mean-median-mode: the three measures of one small data set, typed as three answers.
 */
import { defineExercise, rat } from "@exammaker/core";
import type { Rational, Rng, SolutionStep, ValueAnswer } from "@exammaker/core";
import { atLevel, decLatex, decText, variant } from "@exammaker/kit-math/kit";

/**
 * Data size and value range per level, in whole units of 1/unit. Level 0: odd sizes and an integer mean; level 1:
 * even sizes, mean and median may end in .5; level 2: measurements with tenths; level 3: with hundredths. From
 * level 2 the mean is any terminating decimal, so it can reach thousandths and ten-thousandths.
 */
const SHAPE = [
  { sizes: [5, 7], min: 1, max: 20, unit: 1 },
  { sizes: [6, 8], min: 1, max: 50, unit: 1 },
  { sizes: [8, 10], min: 10, max: 999, unit: 10 },
  { sizes: [8, 9, 10, 12], min: 100, max: 9999, unit: 100 },
];

/** The smallest step that makes sum/n terminate: n without its factors 2 and 5. */
function terminatingStep(n: number) {
  while (n % 2 === 0) n /= 2;
  while (n % 5 === 0) n /= 5;
  return n;
}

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
    "Mean, median and mode of the same data set, typed as three answers. Level 0: five or seven values up to 20, integer mean; level 1: six or eight values up to 50, where the mean and the median may end in .5; level 2: eight or ten measurements with tenths; level 3: eight to twelve measurements with hundredths, means to ten-thousandths. The mode is always unique.",
  levels: 4,
  formats: ["open"],
  generate({ rng, level }) {
    const { sizes, min, max, unit } = atLevel(SHAPE, level);
    const n = rng.pick(sizes);
    // Level 0: the mean is a whole number. Level 1: sum a multiple of n/2, so the mean is a whole number or ends in .5.
    const made = draw(rng, n, min, max, level === 0 ? n : level === 1 ? n / 2 : terminatingStep(n));
    if (!made) return null;
    const { data: units, mode: modeUnits, count } = made;
    // Values as numbers (3.25) and as exact rationals; at levels 0 and 1 unit is 1 and nothing changes.
    const data = unit === 1 ? units : units.map((x) => x / unit);
    const D = (x: number, per = 1) => rat(x, unit * per);
    const sorted = [...units].sort((a, b) => a - b), m = n >> 1;
    const mean = D(sum(units), n);
    const median = n % 2 ? D(sorted[m]!) : D(sorted[m - 1]! + sorted[m]!, 2);
    const mode = unit === 1 ? modeUnits : modeUnits / unit;
    if (unit > 1 && (data.includes(Number(decText(mean))) || (mean.num === median.num && mean.den === median.den))) return null; // keep the three answers apart
    const tex = (r: Rational) => decLatex(r)!;
    const s = unit === 1 ? sorted : sorted.map((x) => tex(D(x)));
    const terms = unit === 1 ? data : units.map((x) => tex(D(x)));
    const total = unit === 1 ? String(sum(data)) : tex(D(sum(units)));
    return {
      // Prompt 2 counts books, a whole number: measurements use prompts 1, 3 and 4. Decimals are listed with "; ".
      prompt: unit === 1 ? variant(rng, "mmm.prompt", 3, { data: data.join(", ") }) : { key: `mmm.prompt.${rng.pick([1, 3, 4])}`, params: { data: data.join("; ") } },
      params: { kind: n % 2 ? "odd" : "even", data },
      answer: {
        kind: "multi",
        parts: [
          { label: { key: "mmm.part.mean" }, answer: value(mean) },
          { label: { key: "mmm.part.median" }, answer: value(median) },
          { label: { key: "mmm.part.mode" }, answer: value(D(modeUnits)) },
        ],
      },
      distractors: [],
      hints: { general: { key: "hint.mmm" } },
      solution: <SolutionStep[]>[
        { message: { key: "central.step.mean", params: { n } }, math: `\\bar{x}=\\frac{${terms.join("+")}}{${n}}=\\frac{${total}}{${n}}=${tex(mean)}` },
        { message: { key: "central.step.sort" }, math: s.join(unit === 1 ? ",\\ " : ";\\ ") },
        n % 2
          ? { message: { key: "central.step.median.odd", params: { position: m + 1 } }, math: `\\tilde{x}=${tex(median)}` }
          : { message: { key: "central.step.median.even", params: { a: m, b: m + 1 } }, math: `\\tilde{x}=\\frac{${s[m - 1]}+${s[m]}}{2}=${tex(median)}` },
        { message: { key: "central.step.mode", params: { value: unit === 1 ? mode : (decText(D(modeUnits)) as string), count } } },
      ],
    };
  },
});
