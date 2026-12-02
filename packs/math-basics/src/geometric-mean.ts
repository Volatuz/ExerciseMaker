import { defineExercise, OPEN_FIRST } from "@exammaker/core";
import type { Level, Rng } from "@exammaker/core";
import { allEqual, arithmeticMean, drawFineValues, drawValues, meanBody } from "./means-common.js";
import type { MeanCandidate } from "./means-common.js";

const PROMPT_VARIANTS = 4;

/** Level 0, answer first: x = m·a², y = m·b² gives G = m·a·b exactly. */
function exactPair(rng: Rng): { values: number[]; g: number } | null {
  const m = rng.int(1, 5), a = rng.int(1, 6), b = rng.int(1, 6);
  if (a === b) return null;
  const values = rng.shuffle([m * a * a, m * b * b]);
  return { values, g: m * a * b };
}

/** Level 0, answer first with three values: x = k·p, y = k·q, z = k·r where p·q·r is a perfect cube. */
function exactTriple(rng: Rng): { values: number[]; g: number } | null {
  const k = rng.int(1, 4);
  const [p, q, r] = rng.pick([
    [1, 2, 4], [1, 3, 9], [2, 4, 8], [1, 4, 16], [2, 3, 36], [3, 6, 12], [1, 8, 27], [2, 9, 12], [4, 6, 9], [1, 5, 25],
  ] as const);
  const values = rng.shuffle([k * p, k * q, k * r]);
  const g = Math.round(Math.cbrt(p * q * r)) * k;
  return { values, g };
}

function generate({ rng, level }: { rng: Rng; level: Level }) {
  let values: number[];
  let exactInteger: number | null = null;
  if (level === 0) {
    const drawn = rng.chance(0.7) ? exactPair(rng) : exactTriple(rng);
    if (!drawn) return null;
    values = drawn.values;
    exactInteger = drawn.g;
  } else if (level >= 3) {
    values = drawFineValues(rng, level, level === 3 ? rng.int(5, 6) : rng.int(6, 8), 2, 50);
  } else {
    const count = level === 1 ? rng.int(3, 4) : rng.int(5, 6);
    values = drawValues(rng, level, count, 2, level === 1 ? 30 : 50);
  }
  if (allEqual(values)) return null;

  const n = values.length;
  const product = values.reduce((a, b) => a * b, 1);
  const exact = product ** (1 / n);
  if (exactInteger !== null && Math.abs(exact - exactInteger) > 1e-9) return null;

  const mistakes: MeanCandidate[] = [
    { value: arithmeticMean(values), errorType: "used-arithmetic-mean" },
    // Only plausible while the product is small; for large products the value is absurd and is skipped.
    ...(product / n <= 10 * Math.max(...values) ? [{ value: product / n, errorType: "divided-instead-of-root" }] : []),
    { value: Math.sqrt(values.reduce((a, b) => a + b, 0)), errorType: "root-of-sum" },
    { value: n === 2 ? Math.cbrt(product) : Math.sqrt(product), errorType: "wrong-root-index" },
  ];

  return meanBody({
    rng, level, name: "geometric", promptVariants: PROMPT_VARIANTS, values, exact, exactInteger, mistakes,
    steps: [
      { message: { key: "means.geometric.step.formula" }, math: "G=\\sqrt[n]{x_1\\cdot x_2\\cdots x_n}" },
      { message: { key: "means.step.substitute", params: { count: n } }, math: `G=\\sqrt[${n}]{${values.map(String).join("\\cdot ")}}${level >= 3 ? `\\approx\\sqrt[${n}]{${+product.toPrecision(10)}}` : `=\\sqrt[${n}]{${+product.toPrecision(12)}}`}` },
    ],
  });
}

export const geometricMean = defineExercise({
  id: "statistics.geometric-mean",
  topic: "statistics.means",
  tags: ["mean", "geometric-mean", "descriptive-statistics"],
  curriculum: [],
  description:
    "Geometric mean of a data set. Level 0: two or three whole numbers built so the mean is an exact integer; level 1: three or four values, rounded to two decimals; level 2: five or six values, some with one decimal place, rounded to two decimals; level 3: five or six values with tenths and hundredths, rounded to thousandths; level 4: six to eight values with hundredths, rounded to ten-thousandths.",
  levels: 5,
  formats: OPEN_FIRST,
  generate,
});
