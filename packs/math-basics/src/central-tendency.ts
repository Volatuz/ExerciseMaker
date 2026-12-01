import { defineExercise, pickRationalDistractors, rat, STANDARD_FORMATS } from "@exammaker/core";
import type { InstanceBody, RationalCandidate, Rng, SolutionStep } from "@exammaker/core";

type Kind = "mean" | "median" | "mode" | "missing";

const KINDS_BY_LEVEL: Record<number, Kind[]> = {
  0: ["mean", "median", "mode"],
  1: ["mean", "median", "mode"],
  2: ["mean", "median", "missing"],
};
/** Prompt phrasings per kind (keys central.prompt.<kind>.1..N). */
const VARIANTS: Record<Kind, number> = { mean: 3, median: 3, mode: 3, missing: 3 };

/** Data size and value range per level. Every answer is an integer by construction. */
const SHAPE: Record<number, { sizes: number[]; min: number; max: number }> = {
  0: { sizes: [5], min: 1, max: 20 },
  1: { sizes: [6, 7], min: 1, max: 50 },
  2: { sizes: [8, 9], min: 10, max: 99 },
};

const cand = (value: number, errorType: string): RationalCandidate => ({ value: rat(value), errorType });
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const sorted = (xs: readonly number[]) => [...xs].sort((a, b) => a - b);
const list = (xs: readonly number[]) => xs.join(", ");

/** n values whose sum is a multiple of n, so the mean is an integer. Null if the fix-up leaves the range. */
function withIntegerMean(rng: Rng, n: number, min: number, max: number): number[] | null {
  const xs = Array.from({ length: n - 1 }, () => rng.int(min, max));
  let last = rng.int(min, max);
  last += (n - ((sum(xs) + last) % n)) % n;
  return last > max ? null : [...xs, last];
}

/** Integer median: odd size, or the two middle values have the same parity. */
function median(xs: readonly number[]): number | null {
  const s = sorted(xs), m = s.length >> 1;
  if (s.length % 2) return s[m]!;
  const t = s[m - 1]! + s[m]!;
  return t % 2 === 0 ? t / 2 : null;
}

/** One value repeated 2 or 3 times, every other value distinct, shuffled: the mode is unique. */
function withUniqueMode(rng: Rng, n: number, min: number, max: number): { data: number[]; mode: number; count: number } | null {
  const mode = rng.int(min, max);
  const count = rng.int(2, 3);
  const others = new Set<number>();
  for (let tries = 0; others.size < n - count && tries < 200; tries++) {
    const v = rng.int(min, max);
    if (v !== mode) others.add(v);
  }
  if (others.size < n - count) return null;
  // Iterate the Set in insertion order (deterministic), then shuffle with the seeded rng.
  return { data: rng.shuffle([...Array(count).fill(mode), ...others]), mode, count };
}

export const centralTendency = defineExercise({
  id: "statistics.central-tendency",
  topic: "statistics.descriptive",
  tags: ["mean", "median", "mode", "statistics"],
  curriculum: ["US.CCSS.6.SP.B.5", "US.CCSS.6.SP.A.3"],
  description:
    "Mean, median and mode of a small data set. Level 0: five values up to 20; level 1: six or seven values up to 50 (even-sized medians); level 2: eight or nine two-digit values, and finding a missing value from the mean. All answers are integers.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const kind = rng.pick(KINDS_BY_LEVEL[level] as Kind[]);
    const { sizes, min, max } = SHAPE[level]!;
    const n = rng.pick(sizes);

    let data: number[];
    let result: number;
    let wrong: RationalCandidate[];
    let steps: SolutionStep[];
    let params: Record<string, number | string>;
    let extra: Record<string, unknown> = {};

    switch (kind) {
      case "mean": {
        const d = withIntegerMean(rng, n, min, max);
        if (!d) return null;
        data = d;
        result = sum(d) / n;
        const med = median(d);
        wrong = [cand(sum(d), "sum-not-mean"), cand(d[n >> 1]!, "confused-median")];
        if (med !== null) wrong.push(cand(med, "confused-median"));
        if (sum(d) % (n - 1) === 0) wrong.push(cand(sum(d) / (n - 1), "wrong-count"));
        if (sum(d) % (n + 1) === 0) wrong.push(cand(sum(d) / (n + 1), "wrong-count"));
        steps = [{ message: { key: "central.step.mean", params: { n } }, math: `\\bar{x}=\\frac{${d.join("+")}}{${n}}=\\frac{${sum(d)}}{${n}}=${result}` }];
        params = { data: list(d) };
        break;
      }
      case "median": {
        const d = Array.from({ length: n }, () => rng.int(min, max));
        const med = median(d);
        if (med === null) return null;
        data = d;
        result = med;
        const s = sorted(d), m = n >> 1;
        wrong = [cand(d[m]!, "unsorted-median")];
        if (n % 2 === 0) wrong.push(cand(d[m - 1]!, "unsorted-median"), cand(s[m - 1]!, "one-middle"), cand(s[m]!, "one-middle"));
        if (sum(d) % n === 0) wrong.push(cand(sum(d) / n, "confused-mean"));
        if ((s[0]! + s[n - 1]!) % 2 === 0) wrong.push(cand((s[0]! + s[n - 1]!) / 2, "midrange"));
        steps = [
          { message: { key: "central.step.sort" }, math: s.join(",\\ ") },
          n % 2
            ? { message: { key: "central.step.median.odd", params: { position: m + 1 } }, math: `\\tilde{x}=${result}` }
            : { message: { key: "central.step.median.even", params: { a: m, b: m + 1 } }, math: `\\tilde{x}=\\frac{${s[m - 1]}+${s[m]}}{2}=${result}` },
        ];
        params = { data: list(d) };
        break;
      }
      case "mode": {
        const made = withUniqueMode(rng, n, min, max);
        if (!made) return null;
        data = made.data;
        result = made.mode;
        const s = sorted(data);
        wrong = [cand(made.count, "frequency-not-value"), cand(s[n - 1]!, "largest-value"), cand(s[n >> 1]!, "confused-median")];
        if (sum(data) % n === 0) wrong.push(cand(sum(data) / n, "confused-mean"));
        steps = [{ message: { key: "central.step.mode", params: { value: result, count: made.count } }, math: s.join(",\\ ") }];
        params = { data: list(data) };
        break;
      }
      case "missing": {
        // Choose the full data set first (integer mean), then hide one value.
        const d = withIntegerMean(rng, n, min, max);
        if (!d) return null;
        const hide = rng.int(0, n - 1);
        const mean = sum(d) / n;
        result = d[hide]!;
        data = d.filter((_, i) => i !== hide);
        const known = sum(data);
        wrong = [cand(mean, "used-mean"), cand(n * mean, "total-not-missing"), cand((n - 1) * mean - known, "wrong-count")];
        if (known % (n - 1) === 0) wrong.push(cand(known / (n - 1), "confused-mean"));
        steps = [
          { message: { key: "central.step.missing.total", params: { n, mean } }, math: `${n}\\cdot ${mean}=${n * mean}` },
          { message: { key: "central.step.missing.subtract" }, math: `${n * mean}-${known}=${result}` },
        ];
        params = { data: list(data), n, mean };
        extra = { mean };
        break;
      }
    }

    const fallbacks = [result + 1, result - 1, result + 2, result - 2, result + 3].map((v) => cand(v, "arithmetic"));
    const distractors = pickRationalDistractors(rng, rat(result), wrong.filter((c) => c.value.num > 0), fallbacks.filter((c) => c.value.num > 0));
    if (!distractors) return null;

    const hints: InstanceBody["hints"] = { general: { key: `hint.central.${kind}` } };
    for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };

    return {
      prompt: { key: `central.prompt.${kind}.${rng.int(1, VARIANTS[kind])}`, params },
      params: { kind, data, ...extra },
      answer: { kind: "rational", value: rat(result), display: String(result), math: String(result), equivalence: "value" },
      distractors,
      hints,
      solution: steps,
    };
  },
});
