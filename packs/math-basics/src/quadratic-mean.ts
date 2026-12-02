import { defineExercise, OPEN_FIRST } from "@exammaker/core";
import type { Level, Rng } from "@exammaker/core";
import { allEqual, arithmeticMean, drawFineValues, drawValues, meanBody } from "./means-common.js";
import type { MeanCandidate } from "./means-common.js";

const PROMPT_VARIANTS = 4;

/**
 * Level 0, answer first: pairs up to 80 and triples up to 30 whose mean of squares is a perfect square,
 * so the quadratic (root mean square) mean is an exact integer.
 */
const EXACT: { values: number[]; q: number }[] = (() => {
  const out: { values: number[]; q: number }[] = [];
  const sqrtInt = (m: number) => {
    const r = Math.round(Math.sqrt(m));
    return r * r === m ? r : null;
  };
  for (let x = 1; x <= 80; x++)
    for (let y = x + 1; y <= 80; y++) {
      const s = x * x + y * y;
      const r = s % 2 === 0 ? sqrtInt(s / 2) : null;
      if (r) out.push({ values: [x, y], q: r });
    }
  for (let x = 1; x <= 30; x++)
    for (let y = x + 1; y <= 30; y++)
      for (let z = y + 1; z <= 30; z++) {
        const s = x * x + y * y + z * z;
        const r = s % 3 === 0 ? sqrtInt(s / 3) : null;
        if (r) out.push({ values: [x, y, z], q: r });
      }
  return out;
})();

function generate({ rng, level }: { rng: Rng; level: Level }) {
  let values: number[];
  let exactInteger: number | null = null;
  if (level === 0) {
    const e = rng.pick(EXACT);
    values = rng.shuffle(e.values);
    exactInteger = e.q;
  } else if (level >= 3) {
    values = drawFineValues(rng, level, level === 3 ? rng.int(5, 6) : rng.int(6, 8), 1, 40);
  } else {
    const count = level === 1 ? rng.int(3, 4) : rng.int(5, 6);
    values = drawValues(rng, level, count, 1, level === 1 ? 20 : 40);
  }
  if (allEqual(values)) return null;

  const n = values.length;
  const sumSquares = values.reduce((a, x) => a + x * x, 0);
  const exact = Math.sqrt(sumSquares / n);

  const mistakes: MeanCandidate[] = [
    { value: arithmeticMean(values), errorType: "used-arithmetic-mean" },
    { value: sumSquares / n, errorType: "forgot-square-root" },
    { value: Math.sqrt(sumSquares), errorType: "forgot-to-divide-by-n" },
    { value: Math.sqrt(sumSquares) / n, errorType: "divided-after-root" },
  ];

  return meanBody({
    rng, level, name: "quadratic", promptVariants: PROMPT_VARIANTS, values, exact, exactInteger, mistakes,
    steps: [
      { message: { key: "means.quadratic.step.formula" }, math: "Q=\\sqrt{\\frac{x_1^2+x_2^2+\\cdots+x_n^2}{n}}" },
      { message: { key: "means.step.substitute", params: { count: n } }, math: `Q=\\sqrt{\\frac{${values.map((x) => `${x}^2`).join("+")}}{${n}}}=\\sqrt{\\frac{${+sumSquares.toPrecision(12)}}{${n}}}` },
    ],
  });
}

export const quadraticMean = defineExercise({
  id: "statistics.quadratic-mean",
  topic: "statistics.means",
  tags: ["mean", "quadratic-mean", "root-mean-square", "descriptive-statistics"],
  curriculum: [],
  description:
    "Quadratic (root mean square) mean of a data set. Level 0: two or three whole numbers whose mean of squares is a perfect square, so the answer is an exact integer; level 1: three or four values, rounded to two decimals; level 2: five or six values, some with one decimal place, rounded to two decimals; level 3: five or six values with tenths and hundredths, rounded to thousandths; level 4: six to eight values with hundredths, rounded to ten-thousandths.",
  levels: 5,
  formats: OPEN_FIRST,
  generate,
});
