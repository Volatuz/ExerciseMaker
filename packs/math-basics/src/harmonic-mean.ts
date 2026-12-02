import { defineExercise, OPEN_FIRST } from "@exammaker/core";
import type { Level, Rng } from "@exammaker/core";
import { allEqual, arithmeticMean, drawFineValues, drawValues, meanBody } from "./means-common.js";
import type { MeanCandidate } from "./means-common.js";

const PROMPT_VARIANTS = 4;

/**
 * Level 0, answer first: every pair (x, y) of whole numbers up to 60 whose harmonic mean 2xy/(x+y) is an
 * integer, plus every triple up to 30 with an integer harmonic mean. A fixed table, so draws stay deterministic.
 */
const EXACT: { values: number[]; h: number }[] = (() => {
  const out: { values: number[]; h: number }[] = [];
  for (let x = 1; x <= 60; x++)
    for (let y = x + 1; y <= 60; y++) if ((2 * x * y) % (x + y) === 0) out.push({ values: [x, y], h: (2 * x * y) / (x + y) });
  for (let x = 1; x <= 30; x++)
    for (let y = x + 1; y <= 30; y++)
      for (let z = y + 1; z <= 30; z++) {
        const num = 3 * x * y * z, den = x * y + y * z + x * z;
        if (num % den === 0) out.push({ values: [x, y, z], h: num / den });
      }
  return out;
})();

function generate({ rng, level }: { rng: Rng; level: Level }) {
  let values: number[];
  let exactInteger: number | null = null;
  if (level === 0) {
    const e = rng.pick(EXACT);
    values = rng.shuffle(e.values);
    exactInteger = e.h;
  } else if (level >= 3) {
    values = drawFineValues(rng, level, level === 3 ? rng.int(5, 6) : rng.int(6, 8), 2, 60);
  } else {
    const count = level === 1 ? rng.int(3, 4) : rng.int(5, 6);
    values = drawValues(rng, level, count, 2, level === 1 ? 30 : 60);
  }
  if (allEqual(values)) return null;

  const n = values.length;
  const reciprocalSum = values.reduce((a, x) => a + 1 / x, 0);
  const exact = n / reciprocalSum;

  const mistakes: MeanCandidate[] = [
    { value: arithmeticMean(values), errorType: "used-arithmetic-mean" },
    { value: reciprocalSum / n, errorType: "forgot-reciprocal" },
    { value: 1 / reciprocalSum, errorType: "forgot-to-multiply-by-n" },
    { value: n / values.reduce((a, b) => a + b, 0), errorType: "reciprocal-of-sum" },
  ];

  return meanBody({
    rng, level, name: "harmonic", promptVariants: PROMPT_VARIANTS, values, exact, exactInteger, mistakes,
    steps: [
      { message: { key: "means.harmonic.step.formula" }, math: "H=\\frac{n}{\\frac{1}{x_1}+\\frac{1}{x_2}+\\cdots+\\frac{1}{x_n}}" },
      { message: { key: "means.step.substitute", params: { count: n } }, math: `H=\\frac{${n}}{${values.map((x) => `\\frac{1}{${x}}`).join("+")}}` },
    ],
  });
}

export const harmonicMean = defineExercise({
  id: "statistics.harmonic-mean",
  topic: "statistics.means",
  tags: ["mean", "harmonic-mean", "descriptive-statistics"],
  curriculum: [],
  description:
    "Harmonic mean of a data set (for example average speed over equal distances). Level 0: two or three whole numbers whose harmonic mean is an exact integer; level 1: three or four values, rounded to two decimals; level 2: five or six values, some with one decimal place, rounded to two decimals; level 3: five or six values with tenths and hundredths, rounded to thousandths; level 4: six to eight values with hundredths, rounded to ten-thousandths.",
  levels: 5,
  formats: OPEN_FIRST,
  generate,
});
