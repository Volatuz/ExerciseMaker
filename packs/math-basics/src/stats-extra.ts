/**
 * Statistics and probability for grades 6-7: frequency tables (absolute, relative, percentage, cumulative), the
 * mean, median and mode of a frequency table, population and sample, the multiplication principle, and
 * experimental against theoretical probability.
 */
import { defineExercise, OPEN_FIRST, rational } from "@exammaker/core";
import type { MessageRef, Rational, Rng, SolutionStep, ValueAnswer } from "@exammaker/core";
import { type Cand, R, cand, decAscii, decLatex, decText, finish, placesOf, variant } from "@exammaker/kit-math/kit";

const { add, sub, mul, div, eq } = rational;
const dl = (r: Rational) => decLatex(r) as string;
const dt = (r: Rational) => decText(r) as string;
const num = (r: Rational) => r.num / r.den;
const tidy = (max: number) => (r: Rational) => r.num > 0 && decText(r) !== null && placesOf(r) <= max;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** n split into k whole parts, each at least `min`. */
function composition(rng: Rng, n: number, k: number, min = 1): number[] | null {
  if (n < k * min) return null;
  const parts = Array.from({ length: k }, () => min);
  for (let i = 0; i < n - k * min; i++) parts[rng.int(0, k - 1)]!++;
  return parts;
}

/** Data contexts: the values a variable takes (all at least 10, so that a count is never mistaken for a value). */
const CONTEXTS: Record<string, { lo: number; hi: number; step: number }> = {
  ages: { lo: 11, hi: 16, step: 1 },
  shoes: { lo: 33, hi: 40, step: 1 },
  heights: { lo: 140, hi: 175, step: 5 },
  scores: { lo: 10, hi: 20, step: 1 },
};
/** k consecutive values of a context (by its step), in order. */
function valuesOf(rng: Rng, ctx: string, k: number): number[] {
  const c = CONTEXTS[ctx]!;
  const slots = Math.floor((c.hi - c.lo) / c.step) + 1;
  const first = rng.int(0, slots - k);
  return Array.from({ length: k }, (_, i) => c.lo + (first + i) * c.step);
}
const tableTex = (xs: (number | string)[], fs: (number | string)[], fName = "f_i") =>
  `\\begin{array}{c|${"c".repeat(xs.length)}}x_i&${xs.join("&")}\\\\\\hline ${fName}&${fs.join("&")}\\end{array}`;

// ---------------------------------------------------------------------------------------------
// statistics.frequency-table

const FTAB_KINDS: string[][] = [["absolute"], ["cumulative", "missing"], ["relative"], ["percent", "cumulative-percent"], ["from-relative", "missing-relative"]];
/** Kinds that start from the raw data rather than from a table. */
const RAW = ["absolute", "relative", "percent"];

export const frequencyTable = defineExercise({
  id: "statistics.frequency-table",
  topic: "statistics.data",
  tags: ["statistics", "frequency-table", "relative-frequency", "cumulative-frequency", "percent"],
  curriculum: ["CO.MEN.6.PAD", "CO.MEN.7.PAD", "US.CCSS.6.SP.B.4"],
  description:
    "Frequency tables of ages, shoe sizes, heights or quiz scores. Level 0: the absolute frequency of one value, counted in the raw data (12 to 20 data); level 1: from the table, the cumulative frequency up to a value, or a missing frequency from the total; level 2: the relative frequency of a value as a decimal, from the raw data (10 to 40 data); level 3: the percentage of a value from the raw data (8 to 40 data), or the cumulative percentage up to a value from the table; level 4: from a table of relative frequencies, an absolute frequency given the total, or the missing relative frequency (they add up to 1). Wrong options give the count instead of the fraction, forget to multiply by 100, invert the fraction, stop one value early or late, forget to accumulate, or add instead of subtracting.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = rng.pick(FTAB_KINDS[level]!);
    const ctx = rng.pick(Object.keys(CONTEXTS));
    const k = rng.int(4, 5);
    const n =
      kind === "absolute" ? rng.int(12, 20)
      : kind === "cumulative" || kind === "missing" ? rng.int(18, 40)
      : kind === "relative" ? rng.pick([10, 20, 25, 40])
      : kind === "percent" ? rng.pick([8, 16, 20, 25, 40])
      : kind === "cumulative-percent" ? rng.pick([16, 20, 25, 40, 50, 80])
      : rng.pick([20, 25, 40, 50]);
    const xs = valuesOf(rng, ctx, k);
    const fs = composition(rng, n, k, RAW.includes(kind) ? 1 : 2);
    if (!fs) return null;
    const i = kind.startsWith("cumulative") ? rng.int(1, k - 2) : rng.int(0, k - 1);
    const v = xs[i]!, f = fs[i]!;
    // A value seen once is too easy to count.
    if (kind === "absolute" && f < 2) return null;
    const F = sum(fs.slice(0, i + 1));
    const raw = rng.shuffle(xs.flatMap((x, j) => Array.from({ length: fs[j]! }, () => x)));
    const nR = R(n);
    let x: Rational;
    let prompt: MessageRef;
    let math: string | undefined;
    let params: Record<string, unknown>;
    let wrong: Cand[];
    let steps: SolutionStep[];
    let given: number[] = [n];
    switch (kind) {
      case "absolute":
      case "relative":
      case "percent": {
        x = kind === "absolute" ? R(f) : kind === "relative" ? div(R(f), nR) : div(R(100 * f), nR);
        prompt = variant(rng, `ftab.${kind}`, 3, { ctx, data: raw.join(", "), v });
        params = { kind, ctx, data: raw, v };
        given = raw;
        const neighbour = fs[i === 0 ? 1 : i - 1]!;
        wrong =
          kind === "absolute"
            ? [cand(neighbour, "ftab-other-value"), cand(n - f, "ftab-complement"), cand(F === f ? f + 1 : F, "ftab-cumulative")]
            : kind === "relative"
              ? [cand(f, "ftab-absolute"), cand(div(R(100 * f), nR), "ftab-percent"), cand(div(nR, R(f)), "ftab-inverted"), cand(div(R(f), R(100)), "ftab-over-100"), cand(div(R(n - f), nR), "ftab-complement")]
              : [cand(div(R(f), nR), "ftab-relative-not-percent"), cand(f, "ftab-absolute"), cand(div(R(100 * (n - f)), nR), "ftab-complement"), cand(div(R(100 * F), nR), "ftab-cumulative")];
        steps = [
          { message: { key: "ftab.step.count", params: { v, f } } },
          ...(kind === "absolute" ? [] : [{ message: { key: `ftab.step.${kind}`, params: { n } }, math: kind === "relative" ? `\\frac{${f}}{${n}}=${dl(x)}` : `\\frac{${f}}{${n}}\\cdot 100=${dl(x)}` }]),
        ];
        break;
      }
      case "cumulative":
        x = R(F);
        math = tableTex(xs, fs);
        prompt = variant(rng, "ftab.cumulative", 3, { ctx, v });
        params = { kind, ctx, xs, fs, v };
        given = [...xs, ...fs];
        wrong = [cand(f, "ftab-not-cumulative"), cand(F - f, "ftab-stopped-early"), cand(F + fs[i + 1]!, "ftab-one-more"), cand(n - F, "ftab-from-other-end"), cand(n - F + f, "ftab-from-other-end")];
        steps = [{ message: { key: "ftab.step.cumulative", params: { v } }, math: `${fs.slice(0, i + 1).join("+")}=${F}` }];
        break;
      case "missing": {
        x = R(f);
        math = tableTex(xs, fs.map((g, j) => (j === i ? "?" : g)));
        prompt = variant(rng, "ftab.missing", 3, { ctx, n });
        params = { kind, ctx, xs, fs: fs.map((g, j) => (j === i ? "?" : g)), n };
        given = [...xs, ...fs.filter((_, j) => j !== i), n];
        const rest = n - f;
        wrong = [cand(rest, "ftab-sum-not-missing"), cand(n + rest, "ftab-added-total"), cand(Math.round(n / k), "ftab-shared-equally"), cand(f + 1, "arithmetic"), cand(f - 1, "arithmetic")];
        steps = [{ message: { key: "ftab.step.missing", params: { n } }, math: `${n}-(${fs.filter((_, j) => j !== i).join("+")})=${n}-${rest}=${f}` }];
        break;
      }
      case "cumulative-percent":
        x = div(R(100 * F), nR);
        math = tableTex(xs, fs);
        prompt = variant(rng, "ftab.cumulative-percent", 3, { ctx, v });
        params = { kind, ctx, xs, fs, v };
        given = [...xs, ...fs];
        wrong = [cand(div(R(F), nR), "ftab-relative-not-percent"), cand(div(R(100 * f), nR), "ftab-not-cumulative"), cand(F, "ftab-absolute"), cand(div(R(100 * (F - f)), nR), "ftab-stopped-early"), cand(div(R(100 * (F + fs[i + 1]!)), nR), "ftab-one-more")];
        steps = [
          { message: { key: "ftab.step.cumulative", params: { v } }, math: `${fs.slice(0, i + 1).join("+")}=${F}` },
          { message: { key: "ftab.step.percent", params: { n } }, math: `\\frac{${F}}{${n}}\\cdot 100=${dl(x)}` },
        ];
        break;
      case "missing-relative": {
        // The table gives the relative frequencies with one missing: they add up to 1.
        const hs = fs.map((g) => div(R(g), nR));
        const others = hs.filter((_, j) => j !== i);
        const known = others.reduce((a, h) => add(a, h), R(0));
        x = hs[i]!;
        const shown = hs.map((h, j) => (j === i ? "?" : dl(h)));
        math = tableTex(xs, shown, "h_i");
        prompt = variant(rng, "ftab.missing-relative", 3, { ctx });
        params = { kind, ctx, xs, hs: hs.map((h, j) => (j === i ? "?" : decAscii(h))) };
        given = [...xs, ...others.map(num)];
        wrong = [cand(known, "ftab-sum-not-missing"), cand(add(R(1), known), "ftab-added-total"), cand(R(1, k), "ftab-shared-equally"), cand(mul(x, R(100)), "ftab-percent")];
        steps = [{ message: { key: "ftab.step.missing-relative" }, math: `1-(${others.map(dl).join("+")})=1-${dl(known)}=${dl(x)}` }];
        break;
      }
      default: {
        // from-relative: the table gives the relative frequencies; the total is in the question.
        const hs = fs.map((g) => div(R(g), nR));
        x = R(f);
        math = tableTex(xs, hs.map(dl), "h_i");
        prompt = variant(rng, "ftab.from-relative", 3, { ctx, n, v });
        params = { kind, ctx, xs, hs: hs.map(decAscii), n, v };
        given = [...xs, n];
        wrong = [cand(mul(hs[i]!, R(100)), "ftab-percent-not-count"), cand(div(nR, R(f)), "ftab-inverted"), cand(n - f, "ftab-complement"), cand(mul(hs[i]!, R(10)), "ftab-times-10")];
        steps = [{ message: { key: "ftab.step.from-relative", params: { n } }, math: `${dl(hs[i]!)}\\cdot ${n}=${f}` }];
      }
    }
    if (!tidy(3)(x) || given.includes(num(x))) return null;
    return finish(rng, {
      prompt,
      math,
      params,
      answer: x,
      fmt: "dec",
      candidates: wrong,
      fallbacks: [1, -1, 2, -2].map((d) => cand(add(x, R(d, x.den === 1 ? 1 : 100)), "arithmetic")),
      pick: { keep: tidy(4) },
      solution: steps,
      hint: `hint.ftab.${kind}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// statistics.frequency-mean

const value = (r: Rational): ValueAnswer => ({ kind: "rational", value: r, display: dt(r), math: dl(r), equivalence: "value" });

/** Per level: number of values, total count, places of the mean, decimal values (x.5), grouped classes. */
const FMEAN = [
  { k: [3, 4], n: [8, 14], places: 0, half: false, grouped: false },
  { k: [4, 5], n: [10, 20], places: 1, half: false, grouped: false },
  { k: [5, 6], n: [16, 40], places: 2, half: false, grouped: false },
  { k: [4, 5], n: [12, 30], places: 2, half: true, grouped: false },
  { k: [4, 6], n: [20, 40], places: 2, half: false, grouped: true },
] as const;

export const frequencyMean = defineExercise({
  id: "statistics.frequency-mean",
  topic: "statistics.descriptive",
  tags: ["statistics", "mean", "median", "mode", "frequency-table", "weighted-mean"],
  curriculum: ["CO.MEN.7.PAD", "US.CCSS.6.SP.B.5"],
  description:
    "Mean, median and mode from a frequency table, typed as separate answers (the mean is a weighted mean: Σ x·f ÷ n). Level 0: 3 or 4 values, up to 14 data, whole mean; level 1: 4 or 5 values, up to 20 data, mean with tenths; level 2: 5 or 6 values, up to 40 data, mean with hundredths; level 3: values with halves (shoe sizes 35.5, weights 2.5 kg); level 4: data grouped in classes, the mean from the class marks and the mark of the modal class. The mode is always unique, and the median may fall between two values.",
  levels: 5,
  formats: ["open"],
  generate({ rng, level }) {
    const cfg = FMEAN[level]!;
    const k = rng.int(cfg.k[0], cfg.k[1]);
    const n = rng.int(cfg.n[0], cfg.n[1]);
    let xs: Rational[];
    let labels: string[];
    let ctx: string;
    if (cfg.grouped) {
      const w = rng.pick([2, 5, 10]);
      const start = w * rng.int(1, 6);
      xs = Array.from({ length: k }, (_, i) => R(2 * (start + i * w) + w, 2));
      labels = xs.map((_, i) => `[${start + i * w},${start + (i + 1) * w})`);
      ctx = "classes";
    } else if (cfg.half) {
      ctx = rng.pick(["shoes", "weights"]);
      const base = ctx === "shoes" ? rng.int(34, 38) : rng.int(1, 4);
      xs = Array.from({ length: k }, (_, i) => R(2 * base + i, 2));
      labels = xs.map(dl);
    } else {
      ctx = rng.pick(["siblings", "goals", "books", "pets"]);
      const base = rng.int(0, 2);
      xs = Array.from({ length: k }, (_, i) => R(base + i));
      labels = xs.map(dl);
    }
    // A few tries at the frequencies for these values: a whole mean (level 0) is rare otherwise.
    let fs: number[] = [];
    let total = R(0);
    let mean = R(0);
    let found = false;
    for (let t = 0; t < 12 && !found; t++) {
      fs = composition(rng, n, k, 1)!;
      total = xs.reduce((a, x, i) => add(a, mul(x, R(fs[i]!))), R(0));
      mean = div(total, R(n));
      // Unique mode, and a mean with the places of the level.
      const big = Math.max(...fs);
      found = fs.filter((f) => f === big).length === 1 && decText(mean) !== null && placesOf(mean) <= cfg.places;
    }
    if (!found || (level > 0 && placesOf(mean) === 0 && rng.chance(0.7))) return null;
    const top = Math.max(...fs);
    // Median: the middle datum (or the two middle ones) in order.
    const at = (pos: number) => {
      let c = 0;
      for (let i = 0; i < k; i++) {
        c += fs[i]!;
        if (pos <= c) return xs[i]!;
      }
      return xs[k - 1]!;
    };
    const median = n % 2 ? at((n + 1) / 2) : div(add(at(n / 2), at(n / 2 + 1)), R(2));
    const mode = xs[fs.indexOf(top)]!;
    // The three answers differ, so that one cannot be copied for another.
    if (eq(mean, median) || eq(mean, mode)) return null;
    const products = xs.map((x, i) => `${dl(x)}\\cdot ${fs[i]}`);
    const steps: SolutionStep[] = [
      { message: { key: cfg.grouped ? "fmean.step.marks" : "fmean.step.products" }, math: `\\sum x_i f_i=${products.join("+")}=${dl(total)}` },
      { message: { key: "fmean.step.mean", params: { n } }, math: `\\bar{x}=\\frac{${dl(total)}}{${n}}=${dl(mean)}` },
    ];
    const parts: { label: MessageRef; answer: ValueAnswer }[] = [{ label: { key: "mmm.part.mean" }, answer: value(mean) }];
    if (cfg.grouped) {
      parts.push({ label: { key: "fmean.part.modal-mark" }, answer: value(mode) });
      steps.push({ message: { key: "fmean.step.modal-class", params: { f: top } }, math: `${labels[fs.indexOf(top)]!.replace(/,/g, ",\\ ")}\\ \\Rightarrow\\ ${dl(mode)}` });
    } else {
      parts.push({ label: { key: "mmm.part.median" }, answer: value(median) }, { label: { key: "mmm.part.mode" }, answer: value(mode) });
      steps.push(
        n % 2 ? { message: { key: "fmean.step.median-odd", params: { n, p: (n + 1) / 2 } }, math: `\\tilde{x}=${dl(median)}` } : { message: { key: "fmean.step.median-even", params: { n, a: n / 2, b: n / 2 + 1 } }, math: `\\tilde{x}=${dl(median)}` },
        { message: { key: "fmean.step.mode", params: { f: top } }, math: `Mo=${dl(mode)}` },
      );
    }
    const table = cfg.grouped
      ? `\\begin{array}{c|${"c".repeat(k)}}\\text{}&${labels.join("&")}\\\\\\hline f_i&${fs.join("&")}\\end{array}`
      : tableTex(labels, fs);
    return {
      prompt: variant(rng, cfg.grouped ? "fmean.grouped" : "fmean.table", 3, { ctx }),
      math: table,
      params: { kind: cfg.grouped ? "grouped" : cfg.half ? "halves" : "table", ctx, xs: xs.map(decAscii), fs },
      answer: { kind: "multi", parts },
      distractors: [],
      hints: { general: { key: cfg.grouped ? "hint.fmean.grouped" : "hint.fmean" } },
      solution: steps,
    };
  },
});

// ---------------------------------------------------------------------------------------------
// statistics.population-sample

/** Studies: a population of N, a sample of n; each has phrases for the population, sample, individual, variable, datum. */
const STUDIES = ["sleep", "transport", "fruit", "phones", "voters", "bulbs", "fish", "trees", "readers", "sport", "shoes", "water"];
const CONCEPTS = ["population", "sample", "variable", "individual", "datum"] as const;
const POP_SIZES: Record<string, [number, number, number, number]> = {
  // [N min, N max, n min, n max]
  sleep: [400, 900, 30, 80],
  transport: [600, 1500, 40, 120],
  fruit: [200, 600, 20, 60],
  phones: [800, 2000, 50, 150],
  voters: [5000, 20000, 300, 900],
  bulbs: [2000, 8000, 50, 200],
  fish: [1000, 5000, 40, 100],
  trees: [300, 1200, 25, 80],
  readers: [500, 1500, 40, 100],
  sport: [300, 800, 30, 70],
  shoes: [400, 1000, 30, 90],
  water: [100, 400, 15, 50],
};

export const populationSample = defineExercise({
  id: "statistics.population-sample",
  topic: "statistics.data",
  tags: ["statistics", "population", "sample", "variable", "individual"],
  curriculum: ["CO.MEN.6.PAD", "CO.MEN.7.PAD", "US.CCSS.7.SP.A.1"],
  description:
    "In the description of a study, match each phrase with what it is: the population, the sample, the variable, an individual and (level 2) a datum. Twelve everyday studies (students' sleep, bulbs from a factory, fish in a lake, voters in a town...), with the sizes of the population and the sample drawn at random. Level 0: population, sample and variable; level 1: adds the individual; level 2: adds a datum (one value of the variable).",
  levels: 3,
  formats: ["match"],
  generate({ rng, level }) {
    const id = rng.pick(STUDIES);
    const [a, b, c, d] = POP_SIZES[id]!;
    const N = rng.int(a / 10, b / 10) * 10, n = rng.int(c, d);
    const concepts = CONCEPTS.slice(0, level + 3);
    let order = rng.shuffle(concepts.map((_, i) => i));
    if (order.every((o, i) => o === i)) order = [...order.slice(1), order[0]!];
    const left = order.map((o) => ({ display: `${id}.${concepts[o]}`, displayMessage: { key: `pop.${id}.${concepts[o]}`, params: { N, n } } }));
    const right = concepts.map((cpt) => ({ display: cpt, displayMessage: { key: `pop.concept.${cpt}` } }));
    return {
      prompt: { key: `pop.${id}.study`, params: { N, n } },
      params: { kind: id, N, n, phrases: order.map((o) => concepts[o]) },
      answer: { kind: "match", left, right, pairs: order },
      distractors: [],
      hints: { general: { key: "hint.pop" } },
      solution: [{ message: { key: "pop.step.rule" } }, { message: { key: `pop.${id}.answer`, params: { N, n } } }],
    };
  },
});

// ---------------------------------------------------------------------------------------------
// combinatorics.multiplication-principle

const MULT_KINDS: string[][] = [["two-stages"], ["three-stages"], ["coins", "coin-die", "quiz", "spinner"], ["missing", "codes"], ["or-and", "restricted"]];

export const multiplicationPrinciple = defineExercise({
  id: "combinatorics.multiplication-principle",
  topic: "combinatorics.counting",
  tags: ["combinatorics", "counting", "multiplication-principle", "tree-diagram"],
  curriculum: ["CO.MEN.7.PAD", "US.CCSS.7.SP.C.8"],
  description:
    "Counting with the multiplication principle (what a tree diagram shows). Level 0: two choices (menus, outfits, routes through a town); level 1: three choices; level 2: repeated experiments (a coin tossed 3 to 7 times, coins and dice together, a quiz of true-or-false or multiple-choice questions, a spinner spun 2 or 3 times); level 3: a missing number of options from the total, or codes with digits or letters from a small set, with or without repetition; level 4: choices joined by 'or' (add first, then multiply), and codes with a restriction (the first digit cannot be 0, the last must be even). Wrong options add instead of multiply, leave out one choice, use n·2 instead of 2ⁿ, or ignore the restriction.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = rng.pick(MULT_KINDS[level]!);
    let x: number;
    let given: number[];
    let prompt: MessageRef;
    let params: Record<string, unknown>;
    let wrong: Cand[];
    let steps: SolutionStep[];
    switch (kind) {
      case "two-stages":
      case "three-stages": {
        const ctx = rng.pick(["menu", "outfit", "route", "pizza"]);
        const m = kind === "two-stages" ? 2 : 3;
        const ns = Array.from({ length: m }, () => rng.int(2, kind === "two-stages" ? 8 : 6));
        x = ns.reduce((a, b) => a * b, 1);
        given = ns;
        prompt = variant(rng, `mprin.${ctx}${m}`, 3, { a: ns[0]!, b: ns[1]!, c: ns[2] ?? 0 });
        params = { kind, ctx, ns };
        wrong = [cand(sum(ns), "mprin-added"), ...ns.map((v) => cand(x / v, "mprin-forgot-stage")), cand(2 * x, "mprin-doubled")];
        steps = [{ message: { key: "mprin.step.product" }, math: `${ns.join("\\cdot ")}=${x}` }];
        break;
      }
      case "coins":
      case "quiz":
      case "spinner": {
        // k outcomes per stage, t stages: a coin (2), a quiz whose questions have 2 to 4 options, a spinner of 3 to 8 parts.
        const k = kind === "coins" ? 2 : kind === "quiz" ? rng.pick([2, 2, 3, 4]) : rng.int(3, 8);
        const t = kind === "coins" ? rng.int(3, 7) : kind === "quiz" ? (k === 2 ? rng.int(4, 8) : rng.int(3, 5)) : rng.int(2, 3);
        x = k ** t;
        given = [k, t];
        prompt = variant(rng, `mprin.${kind}`, 3, { t, k });
        params = { kind, k, t };
        wrong = [cand(k * t, "mprin-times-not-power"), cand(t ** k, "mprin-power-swapped"), cand(k ** (t - 1), "mprin-forgot-stage"), k === 2 ? cand(t + 1, "mprin-counted-heads") : cand(k + t, "mprin-added")];
        steps = [{ message: { key: "mprin.step.repeated", params: { t, k } }, math: `${Array.from({ length: t }, () => String(k)).join("\\cdot ")}=${k}^{${t}}=${x}` }];
        break;
      }
      case "coin-die": {
        const coins = rng.int(1, 2), dice = rng.int(1, 2);
        if (coins === 1 && dice === 1 && rng.chance(0.5)) return null;
        x = 2 ** coins * 6 ** dice;
        given = [coins, dice];
        prompt = variant(rng, "mprin.coin-die", 3, { c: coins, d: dice });
        params = { kind, coins, dice };
        wrong = [cand(2 * coins + 6 * dice, "mprin-added"), cand(2 * coins * 6 * dice, "mprin-times-not-power"), cand(6 ** dice, "mprin-forgot-stage"), cand(2 ** coins * 6, "mprin-forgot-stage")];
        steps = [{ message: { key: "mprin.step.coin-die" }, math: `${[...Array(coins).fill(2), ...Array(dice).fill(6)].join("\\cdot ")}=${x}` }];
        break;
      }
      case "missing": {
        const ctx = rng.pick(["outfit", "menu"]);
        const a = rng.int(2, 7), b = rng.int(2, 7), c = rng.int(2, 7);
        const total = a * b * c;
        x = c;
        given = [a, b, total];
        prompt = variant(rng, `mprin.missing-${ctx}`, 3, { a, b, total });
        params = { kind, ctx, a, b, total };
        wrong = [cand(total - a - b, "mprin-subtracted"), cand(total / a, "mprin-divided-once"), cand(total / b, "mprin-divided-once"), cand(a * b, "mprin-product-not-quotient")];
        steps = [{ message: { key: "mprin.step.missing" }, math: `${a}\\cdot ${b}\\cdot x=${total}\\ \\Rightarrow\\ x=\\frac{${total}}{${a * b}}=${x}` }];
        break;
      }
      case "codes": {
        const set = rng.int(4, 9), len = rng.int(2, 4);
        const rep = rng.chance(0.5);
        x = rep ? set ** len : Array.from({ length: len }, (_, i) => set - i).reduce((p, q) => p * q, 1);
        given = [set, len];
        prompt = variant(rng, rep ? "mprin.codes-rep" : "mprin.codes-norep", 3, { s: set, l: len });
        params = { kind, set, len, rep };
        const other = rep ? Array.from({ length: len }, (_, i) => set - i).reduce((p, q) => p * q, 1) : set ** len;
        wrong = [cand(other, rep ? "mprin-no-repeat-assumed" : "mprin-repeat-assumed"), cand(set * len, "mprin-times-not-power"), cand(set + len, "mprin-added"), cand(len ** set, "mprin-power-swapped")];
        steps = [{ message: { key: rep ? "mprin.step.codes-rep" : "mprin.step.codes-norep", params: { s: set, l: len } }, math: `${rep ? Array(len).fill(set).join("\\cdot ") : Array.from({ length: len }, (_, i) => set - i).join("\\cdot ")}=${x}` }];
        break;
      }
      case "or-and": {
        const a = rng.int(2, 6), b = rng.int(2, 6), c = rng.int(2, 6);
        x = (a + b) * c;
        given = [a, b, c];
        prompt = variant(rng, "mprin.or-and", 3, { a, b, c });
        params = { kind, a, b, c };
        wrong = [cand(a * b * c, "mprin-multiplied-or"), cand(a + b + c, "mprin-added"), cand(a + b * c, "mprin-order"), cand(a * c + b, "mprin-order")];
        steps = [
          { message: { key: "mprin.step.or" }, math: `${a}+${b}=${a + b}` },
          { message: { key: "mprin.step.and" }, math: `${a + b}\\cdot ${c}=${x}` },
        ];
        break;
      }
      default: {
        // restricted: whole numbers of `len` digits (first digit not 0), or even numbers of `len` digits.
        const len = rng.int(2, 4);
        const even = rng.chance(0.5);
        x = even ? 9 * 10 ** (len - 2) * 5 : 9 * 10 ** (len - 1);
        given = [len];
        prompt = variant(rng, even ? "mprin.even-numbers" : "mprin.no-leading-zero", 3, { l: len });
        params = { kind, len, even };
        wrong = even
          ? [cand(9 * 10 ** (len - 1), "mprin-ignored-restriction"), cand(10 ** len / 2, "mprin-leading-zero"), cand(10 ** len, "mprin-ignored-restriction"), cand(9 ** (len - 1) * 5, "mprin-restricted-all")]
          : [cand(10 ** len, "mprin-leading-zero"), cand(9 ** len, "mprin-restricted-all"), cand(10 ** len - 1, "mprin-subtracted-one"), cand(9 * len, "mprin-times-not-power")];
        steps = [{ message: { key: even ? "mprin.step.even" : "mprin.step.no-leading-zero", params: { l: len } }, math: even ? `9\\cdot ${Array(len - 2).fill(10).join("\\cdot ")}${len > 2 ? "\\cdot " : ""}5=${x}` : `9\\cdot ${Array(len - 1).fill(10).join("\\cdot ")}=${x}` }];
      }
    }
    if (x <= 1 || given.includes(x)) return null;
    return finish(rng, {
      prompt,
      params,
      answer: R(x),
      fmt: "dec",
      candidates: wrong,
      fallbacks: [1, -1, 2, -2, 10].map((d) => cand(x + d, "arithmetic")),
      pick: { keep: (r) => r.den === 1 && r.num > 1 },
      solution: steps,
      hint: `hint.mprin.${kind}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// probability.experimental

const EVENTS: Record<string, { faces: number[] }> = {
  even: { faces: [2, 4, 6] },
  odd: { faces: [1, 3, 5] },
  "more-than-4": { faces: [5, 6] },
  "less-than-3": { faces: [1, 2] },
  "at-least-3": { faces: [3, 4, 5, 6] },
  multiple3: { faces: [3, 6] },
};
const EXP_KINDS: string[][] = [["face"], ["event"], ["expected", "event"], ["compare", "event"], ["estimate", "compare"]];

export const experimentalProbability = defineExercise({
  id: "probability.experimental",
  topic: "probability.experimental",
  tags: ["probability", "experimental-probability", "relative-frequency", "expected-value"],
  curriculum: ["CO.MEN.7.PAD", "US.CCSS.7.SP.C.6", "US.CCSS.7.SP.C.7"],
  description:
    "Experimental and theoretical probability, as decimals. A die is rolled 20 to 200 times and the results are given in a table. Level 0: the experimental probability (relative frequency) of one face; level 1: of an event (an even number, more than 4...), adding several counts; level 2: how many times an outcome is expected in N throws of a fair die or a spinner with equal parts (N × theoretical probability), or the experimental probability of an event over 100 to 250 rolls; level 3: the difference between the experimental and the theoretical probability of an event, or the experimental probability of an event; level 4: estimating how many marbles of one colour are in a bag from draws with replacement, or the difference again with more throws. Wrong options use the count instead of the fraction, the theoretical probability instead of the experimental one, the wrong total, or divide the wrong way.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = rng.pick(EXP_KINDS[level]!);
    let x: Rational;
    let prompt: MessageRef;
    let math: string | undefined;
    let params: Record<string, unknown>;
    let wrong: Cand[];
    let steps: SolutionStep[];
    let given: number[] = [];
    const throws = (): { n: number; fs: number[] } | null => {
      const n = rng.pick(level <= 1 ? [20, 25, 40, 50] : level === 3 ? [40, 50, 100] : [100, 200, 250]);
      // Near-fair counts: each face about n/6, off by a little.
      const fs = composition(rng, n, 6, Math.max(1, Math.floor(n / 6) - Math.ceil(n / 15)));
      return fs && { n, fs };
    };
    if (kind === "face" || kind === "event" || kind === "compare") {
      const t = throws();
      if (!t) return null;
      const { n, fs } = t;
      math = tableTex([1, 2, 3, 4, 5, 6], fs);
      given = [...fs, n, 1, 2, 3, 4, 5, 6];
      if (kind === "face") {
        const v = rng.int(1, 6);
        const f = fs[v - 1]!;
        x = div(R(f), R(n));
        prompt = variant(rng, "exp.face", 3, { n, v });
        params = { kind, n, fs, v };
        wrong = [cand(R(1, 6), "exp-theoretical"), cand(div(R(n), R(f)), "exp-inverted"), cand(div(R(f), R(100)), "exp-over-100"), cand(div(R(f), R(n - f)), "exp-odds")];
        steps = [{ message: { key: "exp.step.relative", params: { f, n } }, math: `\\frac{${f}}{${n}}=${dl(x)}` }];
      } else {
        const ev = rng.pick(Object.keys(EVENTS));
        const faces = EVENTS[ev]!.faces;
        const f = sum(faces.map((v) => fs[v - 1]!));
        const exp = div(R(f), R(n));
        const theo = R(faces.length, 6);
        if (kind === "event") {
          x = exp;
          prompt = variant(rng, "exp.event", 3, { n, ev: ev.replace(/-/g, "") });
          params = { kind, n, fs, ev };
          wrong = [cand(theo, "exp-theoretical"), cand(div(R(fs[faces[0]! - 1]!), R(n)), "exp-one-face"), cand(div(R(n - f), R(n)), "exp-complement"), cand(div(R(f), R(n - f)), "exp-odds")];
          steps = [
            { message: { key: "exp.step.event-count", params: { ev: ev.replace(/-/g, "") } }, math: `${faces.map((v) => fs[v - 1]).join("+")}=${f}` },
            { message: { key: "exp.step.relative", params: { f, n } }, math: `\\frac{${f}}{${n}}=${dl(x)}` },
          ];
        } else {
          // Only events whose theoretical probability is a terminating decimal (1/2): the difference is exact.
          if (faces.length !== 3) return null;
          const d = sub(exp, theo);
          x = d.num < 0 ? rational.neg(d) : d;
          prompt = variant(rng, "exp.compare", 3, { n, ev: ev.replace(/-/g, "") });
          params = { kind, n, fs, ev };
          wrong = [cand(exp, "exp-only-experimental"), cand(theo, "exp-theoretical"), cand(add(exp, theo), "exp-added"), cand(sub(R(1), x), "exp-complement")];
          steps = [
            { message: { key: "exp.step.event-count", params: { ev: ev.replace(/-/g, "") } }, math: `\\frac{${faces.map((v) => fs[v - 1]).join("+")}}{${n}}=\\frac{${f}}{${n}}=${dl(exp)}` },
            { message: { key: "exp.step.theoretical", params: { k: faces.length } }, math: `\\frac{${faces.length}}{6}=${dl(theo)}` },
            { message: { key: "exp.step.difference" }, math: `|${dl(exp)}-${dl(theo)}|=${dl(x)}` },
          ];
        }
      }
    } else if (kind === "expected") {
      const what = rng.pick(["face", "even", "spinner"] as const);
      const parts = what === "spinner" ? rng.pick([3, 4, 5, 8]) : 6;
      const N = parts * rng.int(5, 60);
      const p = what === "even" ? R(1, 2) : R(1, parts);
      x = mul(R(N), p);
      given = [N, parts];
      prompt = variant(rng, `exp.expected-${what}`, 3, { N, k: parts, v: rng.int(1, 6) });
      params = { kind, what, N, parts };
      wrong = [cand(div(R(N), R(2 * parts)), "exp-halved"), cand(R(N - num(x)), "exp-complement"), cand(div(R(N), R(10)), "exp-tenth"), cand(mul(R(N), R(parts)), "exp-multiplied")];
      steps = [
        { message: { key: `exp.step.p-${what}`, params: { k: parts } }, math: `P=${what === "even" ? "\\frac{3}{6}=\\frac{1}{2}" : `\\frac{1}{${parts}}`}` },
        { message: { key: "exp.step.expected", params: { N } }, math: `${N}\\cdot ${what === "even" ? "\\frac{1}{2}" : `\\frac{1}{${parts}}`}=${dl(x)}` },
      ];
    } else {
      // estimate: a bag of T marbles, n draws with replacement, f red ones.
      const n = rng.pick([20, 25, 40, 50, 100]);
      const T = rng.pick([30, 40, 50, 60, 80, 100, 120, 200]);
      const f = rng.int(Math.ceil(n * 0.1), Math.floor(n * 0.7));
      x = div(R(T * f), R(n));
      if (x.den !== 1) return null;
      given = [n, T, f];
      prompt = variant(rng, "exp.estimate", 3, { n, T, f });
      params = { kind, n, T, f };
      wrong = [cand(R(f), "exp-count-copied"), cand(div(R(T * n), R(f)), "exp-inverted"), cand(R(T - num(x)), "exp-complement"), cand(div(R(f), R(n)), "exp-probability-not-count")];
      steps = [
        { message: { key: "exp.step.relative", params: { f, n } }, math: `\\frac{${f}}{${n}}=${dl(div(R(f), R(n)))}` },
        { message: { key: "exp.step.estimate", params: { T } }, math: `${T}\\cdot ${dl(div(R(f), R(n)))}=${dl(x)}` },
      ];
    }
    if (!tidy(4)(x) || given.includes(num(x))) return null;
    return finish(rng, {
      prompt,
      math,
      params,
      answer: x,
      fmt: "dec",
      candidates: wrong,
      fallbacks: [1, -1, 2, -2].map((d) => cand(add(x, R(d, x.den === 1 ? 1 : 100)), "arithmetic")),
      pick: { keep: tidy(4) },
      solution: steps,
      hint: `hint.exp.${kind}`,
      minModelled: 2,
    });
  },
});

export const statsExtra = [frequencyTable, frequencyMean, populationSample, multiplicationPrinciple, experimentalProbability];
