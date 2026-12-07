/**
 * Reading pictures and charts (grades 6-7): the fraction of a figure that is shaded, decimals on hundred grids and
 * on number lines, and bar charts, line charts, pie charts and histograms.
 *
 * Category names, days and numbers with decimals in the figures are translatable texts, so a chart reads the
 * same in every language. The oracles read the values back from the figure (areas, positions, axis labels).
 */
import { defineExercise, OPEN_FIRST } from "@exammaker/core";
import type { FigureElement, FigureSpec, MessageRef, Rational, Rng, SolutionStep } from "@exammaker/core";
import { type Cand, R, cand, decLatex, decText, finish, gcd } from "@exammaker/kit-math/kit";
import { barWhole, chartFigure, circleWhole, gridWhole, numberLineFigure, pieFigure } from "@exammaker/kit-math/charts";

const plain = (xMin: number, xMax: number, yMin: number, yMax: number, alt: MessageRef, elements: FigureElement[]): FigureSpec => ({ kind: "plain", viewport: { xMin, xMax, yMin, yMax }, gridStep: 1, alt, elements });

// ---------------------------------------------------------------------------------------------
// fractions.from-picture

export const fractionFromPicture = defineExercise({
  id: "fractions.from-picture",
  topic: "fractions.concepts",
  tags: ["fractions", "part-whole", "picture", "figure"],
  curriculum: ["CO.MEN.6.PNS", "US.CCSS.3.NF.A.1"],
  description:
    "Write the fraction of a figure that is shaded. Level 0: a bar in 2 to 8 equal parts, fraction already in lowest terms; level 1: a circle in 3 to 12 equal sectors; level 2: a rectangle of up to 4 × 6 cells with the shaded cells scattered; level 3: two or three bars, each one whole, so the fraction is greater than 1; level 4: a grid or a circle whose fraction must be written in lowest terms. Wrong options count the white parts, compare shaded with white, turn the fraction over, or ignore the whole parts.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let n: number, k: number, wholes = 1, shape: string;
    let elements: FigureElement[];
    let fig: FigureSpec;
    if (level === 0) {
      n = rng.int(2, 8);
      k = rng.int(1, n - 1);
      if (gcd(k, n) !== 1) return null;
      shape = "bar";
      const shaded = new Set(pickSet(rng, n, k, rng.chance(0.5)));
      elements = barWhole(0, 0, 10, 2, n, (i) => shaded.has(i));
      fig = plain(-0.4, 10.4, -0.4, 2.4, { key: "pic.alt.bar", params: { n } }, elements);
    } else if (level === 1 || (level === 4 && rng.chance(0.5))) {
      n = level === 1 ? rng.int(3, 12) : rng.pick([4, 6, 8, 9, 10, 12]);
      k = rng.int(1, n - 1);
      if (level === 4 && gcd(k, n) === 1) return null;
      shape = "circle";
      const shaded = new Set(pickSet(rng, n, k, rng.chance(0.6)));
      elements = circleWhole({ x: 0, y: 0 }, 3.2, n, rng.pick([0, 90, 360 / n / 2 + 90]), (i) => shaded.has(i));
      fig = plain(-3.6, 3.6, -3.6, 3.6, { key: "pic.alt.circle", params: { n } }, elements);
    } else if (level === 2 || level === 4) {
      const rows = rng.int(2, 4), cols = rng.int(3, 6);
      n = rows * cols;
      k = rng.int(2, n - 2);
      if (level === 4 && gcd(k, n) === 1) return null;
      shape = "grid";
      const shaded = new Set(pickSet(rng, n, k, false));
      elements = gridWhole(0, 0, cols, rows, 1.5, (c, r) => shaded.has(r * cols + c));
      fig = plain(-0.3, cols * 1.5 + 0.3, -0.3, rows * 1.5 + 0.3, { key: "pic.alt.grid", params: { rows, cols } }, elements);
    } else {
      n = rng.int(2, 6);
      wholes = rng.int(2, 3);
      const last = rng.int(1, n - 1);
      k = (wholes - 1) * n + last;
      shape = "bars";
      elements = [];
      for (let w = 0; w < wholes; w++) elements.push(...barWhole(0, (wholes - 1 - w) * 2.6, 10, 1.8, n, (i) => w < wholes - 1 || i < last));
      fig = plain(-0.4, 10.4, -0.4, (wholes - 1) * 2.6 + 2.2, { key: "pic.alt.bars", params: { wholes, n } }, elements);
    }
    const answer = R(k, n);
    const cands: Cand[] = [];
    if (wholes > 1) {
      const last = k - (wholes - 1) * n;
      cands.push(cand(R(last, n), "pic-ignored-wholes"), cand(R(k, wholes * n), "pic-all-parts-denominator"), cand(R(n, k), "pic-inverted"), cand(R(wholes * n - k, n), "pic-unshaded"));
    } else {
      cands.push(cand(R(n - k, n), "pic-unshaded"), cand(R(k, n - k), "pic-part-to-part"), cand(R(n, k), "pic-inverted"));
    }
    const reduced = gcd(k, n) > 1;
    const solution: SolutionStep[] = [
      { message: { key: wholes > 1 ? "pic.step.wholes" : "pic.step.parts", params: { n, k, wholes } }, math: `\\frac{${k}}{${n}}` },
      ...(reduced ? [{ message: { key: "pic.step.simplify", params: { g: gcd(k, n) } }, math: `\\frac{${k}}{${n}}=\\frac{${answer.num}}{${answer.den}}` }] : []),
    ];
    return finish(rng, {
      prompt: { key: `pic.${level === 4 ? "lowest" : wholes > 1 ? "wholes" : "part"}.${rng.int(1, 3)}`, params: { shape } },
      figure: fig,
      params: { kind: shape, parts: n, shaded: k, wholes },
      answer,
      fmt: "frac",
      ...(level === 4 && { equivalence: "reduced" as const }),
      candidates: level === 4 ? [{ value: answer, errorType: "pic-not-simplified", as: { display: `${k}/${n}`, math: `\\frac{${k}}{${n}}` } }, ...cands] : cands,
      pick: { keep: (r) => r.num > 0, ...(level === 4 && { allowEquivalent: true }) },
      solution,
      hint: "hint.pic",
      minModelled: 2,
    });
  },
});

/** k distinct indices out of n: the first k (contiguous) or scattered. */
function pickSet(rng: Rng, n: number, k: number, contiguous: boolean): number[] {
  if (contiguous) {
    const start = rng.int(0, n - 1);
    return Array.from({ length: k }, (_, i) => (start + i) % n);
  }
  return rng.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, k);
}

// ---------------------------------------------------------------------------------------------
// decimals.from-grid

export const decimalFromGrid = defineExercise({
  id: "decimals.from-grid",
  topic: "decimals.concepts",
  tags: ["decimals", "hundred-grid", "place-value", "figure"],
  curriculum: ["CO.MEN.6.PNS", "US.CCSS.4.NF.C.6"],
  description:
    "Write as a decimal the shaded part of strips of 10 and grids of 100, where each strip or grid is one whole. Level 0: a strip of 10 (tenths); level 1: a grid of 100 shaded by whole columns plus some squares; level 2: a grid of 100 with the shaded squares scattered; level 3: two or three grids, the first ones all shaded, so the number is greater than 1. Wrong options read hundredths as tenths or thousandths, count the white squares, or ignore the full grids.",
  levels: 4,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let m: number, per: number, wholes = 1;
    const elements: FigureElement[] = [];
    let fig: FigureSpec;
    if (level === 0) {
      per = 10;
      m = rng.int(1, 9);
      const s = new Set(pickSet(rng, 10, m, rng.chance(0.6)));
      elements.push(...gridWhole(0, 0, 10, 1, 1, (c) => s.has(c)));
      fig = plain(-0.3, 10.3, -0.3, 1.3, { key: "grid.alt.strip" }, elements);
    } else if (level <= 2) {
      per = 100;
      m = rng.int(3, 97);
      if (m % 10 === 0) return null;
      const s = level === 1 ? new Set(Array.from({ length: m }, (_, i) => i)) : new Set(pickSet(rng, 100, m, false));
      // Level 1 fills column by column, top to bottom.
      elements.push(...gridWhole(0, 0, 10, 10, 1, (c, r) => s.has(c * 10 + r)));
      fig = plain(-0.3, 10.3, -0.3, 10.3, { key: "grid.alt.grid", params: { wholes: 1 } }, elements);
    } else {
      per = 100;
      wholes = rng.int(2, 3);
      const last = rng.int(3, 97);
      if (last % 10 === 0) return null;
      m = (wholes - 1) * 100 + last;
      for (let w = 0; w < wholes; w++) elements.push(...gridWhole(w * 11, 0, 10, 10, 1, (c, r) => w < wholes - 1 || c * 10 + r < last));
      fig = plain(-0.3, wholes * 11 - 0.7, -0.3, 10.3, { key: "grid.alt.grid", params: { wholes } }, elements);
    }
    const answer = R(m, per);
    const last = m - (wholes - 1) * per;
    const cands: Cand[] =
      per === 10
        ? [cand(R(m, 100), "grid-hundredths"), cand(R(10 - m, 10), "grid-unshaded"), cand(R(m), "grid-count-not-decimal")]
        : [cand(R(m, 10), "grid-tenths"), cand(R(m, 1000), "grid-thousandths"), cand(R(wholes * 100 - m, 100), "grid-unshaded"), ...(wholes > 1 ? [cand(R(last, 100), "grid-ignored-wholes")] : [])];
    return finish(rng, {
      prompt: { key: `grid.${wholes > 1 ? "wholes" : per === 10 ? "strip" : "grid"}.${rng.int(1, 3)}` },
      figure: fig,
      params: { kind: per === 10 ? "tenths" : wholes > 1 ? "wholes" : level === 1 ? "columns" : "scattered", shaded: m, per, wholes },
      answer,
      fmt: "dec",
      form: "decimal",
      candidates: cands,
      pick: { keep: (r) => r.num > 0 && decText(r) !== null },
      solution: [
        { message: { key: per === 10 ? "grid.step.tenths" : wholes > 1 ? "grid.step.wholes" : "grid.step.hundredths", params: { m, last, wholes: wholes - 1 } }, math: `\\frac{${m}}{${per}}=${decLatex(answer)}` },
      ],
      hint: "hint.grid",
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.number-line

/** Per level: the ends of the line, how many intervals, and which values are written. */
export const decimalNumberLine = defineExercise({
  id: "decimals.number-line",
  topic: "decimals.concepts",
  tags: ["decimals", "number-line", "place-value", "figure"],
  curriculum: ["CO.MEN.6.PNS", "CO.MEN.7.PNS", "US.CCSS.6.NS.C.6"],
  description:
    "Read the decimal marked on a number line. Level 0: from 0 to 1 in tenths; level 1: between two whole numbers, in tenths; level 2: between two tenths, in hundredths; level 3: marks every 0.2, 0.25 or 0.05 (kinds fifths, quarters, twentieths), or 0.2 over two units, so the size of a mark must be worked out; level 4: negative decimals, in tenths from −1 to 1 or in hundredths between two negative tenths. Wrong options miscount a mark, take every mark as a tenth, count from the wrong end, or get the sign or the direction wrong.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let from: number, intervals: number, span = 1, labels: number[];
    let kind: string;
    if (level === 0) {
      [from, intervals, kind] = [0, 10, "tenths"];
    } else if (level === 1) {
      [from, intervals, kind] = [rng.int(1, 9), 10, "tenths"];
    } else if (level === 2) {
      [from, intervals, span, kind] = [rng.int(10, 99) / 10, 10, 0.1, "hundredths"];
      if (Number.isInteger(from)) return null;
    } else if (level === 3) {
      const o = rng.pick([
        { intervals: 5, span: 1, kind: "fifths" },
        { intervals: 4, span: 1, kind: "quarters" },
        { intervals: 20, span: 1, kind: "twentieths" },
        { intervals: 10, span: 2, kind: "fifths" },
      ]);
      [from, intervals, span, kind] = [rng.int(0, 8), o.intervals, o.span, o.kind];
    } else {
      // Negative decimals: tenths on a line from −1 to 1, or hundredths between two negative tenths.
      const symmetric = rng.chance(0.35);
      [from, intervals, span, kind] = symmetric ? [-1, 20, 2, "negative-tenths"] : [-rng.int(11, 59) / 10, 10, 0.1, "negative-hundredths"];
      if (!symmetric && Number.isInteger(from)) return null;
    }
    const to = round(from + span, 4);
    const step = span / intervals;
    labels = level === 4 && span === 2 ? [from, 0, to] : [from, to];
    const i = rng.int(1, intervals - 1);
    const value = round(from + i * step, 4);
    if (labels.includes(value) || (level === 4 && value >= 0)) return null;
    // No answer of 0 or 1, nor one equal to the number of intervals (it reads as a count of marks, not a position).
    if (value === intervals || value === 0 || value === 1) return null;
    const name = rng.pick(["A", "P", "M"]);
    const q = (v: number) => decRat(v);
    const answer = q(value);
    const cands: Cand[] = [cand(q(round(value + step, 4)), "nl-miscount"), cand(q(round(value - step, 4)), "nl-miscount"), cand(q(round(to - i * step, 4)), "nl-from-right")];
    if (level >= 3 && level < 4 && Math.abs(step - 0.1) > 1e-9) cands.push(cand(q(round(from + i * 0.1, 4)), "nl-wrong-scale"));
    if (level === 2) cands.push(cand(q(round(from + i * 0.1, 4)), "nl-wrong-scale"));
    // Counting the marks to the left of the starting label, as if the numbers grew leftwards.
    if (level === 4) cands.push(cand(q(-value), "nl-sign"), cand(q(round(from - i * step, 4)), "nl-negative-direction"));
    const places = Math.max(placesIn(value), placesIn(step));
    return finish(rng, {
      prompt: { key: `nl.prompt.${rng.int(1, 3)}`, params: { name } },
      figure: numberLineFigure({ from, to, intervals, labels, point: value, name }, { key: "nl.alt", params: { name } }),
      params: { kind, from, to, intervals },
      answer,
      fmt: "dec",
      form: "decimal",
      candidates: cands,
      pick: { keep: (r) => decText(r) !== null && placesIn(r.num / r.den) <= places + 1 },
      solution: [
        { message: { key: "nl.step.size", params: { from: numStr(from), to: numStr(to), intervals, step: numStr(step) } }, math: `\\frac{${texNum(to)}-${texNum(from, true)}}{${intervals}}=${texNum(step)}` },
        { message: { key: "nl.step.count", params: { name, i, from: numStr(from) } }, math: `${texNum(from)}+${i}\\cdot ${texNum(step)}=${texNum(value)}` },
      ],
      hint: "hint.nl",
      minModelled: 2,
    });
  },
});

const round = (v: number, p: number) => Math.round(v * 10 ** p) / 10 ** p;
const placesIn = (v: number) => (String(v).split(".")[1] ?? "").length;
const decRat = (v: number): Rational => {
  const p = placesIn(v);
  return R(Math.round(v * 10 ** p), 10 ** p);
};
const numStr = (v: number) => decText(decRat(v))!;
const texNum = (v: number, paren = false) => {
  const s = decLatex(decRat(v))!;
  return paren && v < 0 ? `(${s})` : s;
};

// ---------------------------------------------------------------------------------------------
// Charts: shared categories

export const CATEGORY_CONTEXTS = ["fruit", "sport", "pet", "transport"] as const;
export const CATEGORY_EN: Record<(typeof CATEGORY_CONTEXTS)[number], string[]> = {
  fruit: ["Apple", "Banana", "Mango", "Orange", "Grape"],
  sport: ["Soccer", "Basketball", "Volleyball", "Swimming", "Cycling"],
  pet: ["Dog", "Cat", "Fish", "Bird", "Rabbit"],
  transport: ["Bus", "Bike", "Car", "Walking", "Metro"],
};
const category = (ctx: string, i: number) => ({ text: CATEGORY_EN[ctx as keyof typeof CATEGORY_EN]![i]!, message: { key: "chart.cat", params: { ctx, i } } });
export const DAYS_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const day = (i: number) => ({ text: DAYS_EN[i]!, message: { key: "chart.day", params: { i } } });

/** n distinct values in [lo, hi] that are multiples of `unit`. */
function distinctValues(rng: Rng, n: number, lo: number, hi: number, unit: number): number[] | null {
  const out: number[] = [];
  for (let t = 0; out.length < n && t < 80; t++) {
    const v = rng.int(Math.ceil(lo / unit), Math.floor(hi / unit)) * unit;
    if (!out.includes(v)) out.push(v);
  }
  return out.length === n ? out : null;
}

/** Per level of the bar and line charts: gridline step, top of the axis, value unit. */
const CHART_LEVELS = [
  { step: 1, top: 10, unit: 1 },
  { step: 2, top: 20, unit: 1 },
  { step: 5, top: 50, unit: 5 },
  { step: 10, top: 100, unit: 5 },
  { step: 10, top: 100, unit: 5 },
] as const;

/** Values that fall between two gridlines sit exactly halfway, so they can still be read exactly. */
const halfway = (values: number[], step: number) => values.filter((v) => v % step !== 0).length;

// ---------------------------------------------------------------------------------------------
// statistics.bar-chart

export const barChart = defineExercise({
  id: "statistics.bar-chart",
  topic: "statistics.graphs",
  tags: ["bar-chart", "data", "statistics", "figure"],
  curriculum: ["CO.MEN.6.PAD", "CO.MEN.7.PAD", "US.CCSS.3.MD.B.3"],
  description:
    "Questions about a bar chart of a survey (favorite fruit, sport, pet or way to school). Level 0: read a bar, axis in ones up to 10; level 1: axis in twos with odd values halfway between gridlines, read a bar or how many more chose one option than another; level 2: axis in fives, how many more, or how many chose two options together; level 3: axis in tens with values halfway between gridlines, how many answered in all; level 4: the same axis, the percentage that chose an option, or the mean per option. Wrong options read a neighboring bar, count gridlines instead of reading the axis, add instead of subtracting, or miss a bar.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = CHART_LEVELS[level]!;
    const ctx = rng.pick(CATEGORY_CONTEXTS);
    const n = level === 0 ? 4 : rng.int(4, 5);
    const kind = level === 0 ? "read" : level === 1 ? rng.pick(["read", "more"]) : level === 2 ? rng.pick(["more", "both"]) : level === 3 ? "total" : rng.pick(["percent", "mean"]);
    const values = distinctValues(rng, n, L.unit, L.top - L.unit * (level === 1 ? 1 : 0), L.unit);
    if (!values) return null;
    if ((level === 1 && kind === "read" && halfway([values[0]!], 2) === 0 && rng.chance(0.6)) || (level === 3 && halfway(values, 10) < 2)) return null;
    const total = values.reduce((a, b) => a + b, 0);
    const [a, b] = rng.shuffle(values.map((_, i) => i)).slice(0, 2) as [number, number];
    const [hi, lo] = values[a]! > values[b]! ? [a, b] : [b, a];
    let answer: number;
    const cands: Cand[] = [];
    const neighbor = (i: number) => values[i + 1 < n ? i + 1 : i - 1]!;
    switch (kind) {
      case "read":
        answer = values[a]!;
        cands.push(cand(neighbor(a), "chart-wrong-bar"), cand(answer + L.step, "chart-misread-scale"), cand(answer - L.step, "chart-misread-scale"));
        if (L.step > 1 && answer % L.step === 0) cands.push(cand(answer / L.step, "chart-counted-lines"));
        break;
      case "more":
        answer = values[hi]! - values[lo]!;
        cands.push(cand(values[hi]! + values[lo]!, "chart-added"), cand(values[hi]!, "chart-one-value"), cand(values[lo]!, "chart-one-value"));
        break;
      case "both":
        answer = values[a]! + values[b]!;
        cands.push(cand(Math.abs(values[a]! - values[b]!), "chart-subtracted"), cand(values[a]!, "chart-one-value"), cand(total, "chart-all-bars"));
        break;
      case "total":
        answer = total;
        cands.push(cand(total - values[a]!, "chart-missed-bar"), cand(total - values[b]!, "chart-missed-bar"), cand(Math.max(...values), "chart-one-value"));
        break;
      case "percent": {
        if ((100 * values[a]!) % total !== 0) return null;
        answer = (100 * values[a]!) / total;
        cands.push(cand(values[a]!, "chart-count-not-percent"), cand(100 - answer, "chart-complement"), cand(Math.round((100 * values[b]!) / total), "chart-wrong-bar"));
        break;
      }
      default:
        if (total % n !== 0) return null;
        answer = total / n;
        cands.push(cand(total, "chart-total-not-mean"), cand(Math.round(total / (n + 1)), "chart-mean-wrong-count"), cand((Math.max(...values) + Math.min(...values)) / 2, "chart-midrange"));
    }
    if (answer <= 1) return null;
    const cats = values.map((_, i) => category(ctx, i));
    const fig = chartFigure({ categories: cats, values, top: L.top, step: L.step, style: "bars" }, { key: "bar.alt", params: { ctx } });
    const v = (i: number) => values[i]!;
    const solution: SolutionStep[] =
      kind === "read"
        ? [{ message: { key: "bar.step.read", params: { ctx, c: a, step: L.step } }, math: `${v(a)}` }]
        : kind === "more"
          ? [{ message: { key: "bar.step.two", params: { ctx, c1: hi, c2: lo } }, math: `${v(hi)},\\ ${v(lo)}` }, { message: { key: "bar.step.subtract" }, math: `${v(hi)}-${v(lo)}=${answer}` }]
          : kind === "both"
            ? [{ message: { key: "bar.step.two", params: { ctx, c1: a, c2: b } }, math: `${v(a)},\\ ${v(b)}` }, { message: { key: "bar.step.add" }, math: `${v(a)}+${v(b)}=${answer}` }]
            : [
                { message: { key: "bar.step.all" }, math: `${values.join("+")}=${total}` },
                ...(kind === "percent" ? [{ message: { key: "bar.step.percent", params: { ctx, c: a } }, math: `\\frac{${v(a)}}{${total}}\\times 100=${answer}\\,\\%` }] : kind === "mean" ? [{ message: { key: "bar.step.mean", params: { n } }, math: `\\frac{${total}}{${n}}=${answer}` }] : []),
              ];
    return finish(rng, {
      prompt: { key: `bar.${kind}.${rng.int(1, 3)}`, params: { ctx, c: a, c1: hi, c2: lo, ...(kind === "both" && { c1: a, c2: b }) } },
      figure: fig,
      params: { kind, context: ctx, values },
      answer: R(answer),
      fmt: "frac",
      candidates: cands,
      pick: { keep: (r) => r.den === 1 && r.num > 0 },
      solution,
      hint: `hint.bar.${kind}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// statistics.line-chart

export const LINE_CONTEXTS = ["temperature", "icecream", "books"] as const;

export const lineChart = defineExercise({
  id: "statistics.line-chart",
  topic: "statistics.graphs",
  tags: ["line-chart", "data", "statistics", "figure"],
  curriculum: ["CO.MEN.6.PAD", "CO.MEN.7.PAD"],
  description:
    "Questions about a line chart over the days of a week (noon temperature, ice creams sold, books lent). Level 0: read one day, axis in ones up to 10; level 1: axis in twos, read a day or the change from one day to the next; level 2: axis in fives, the difference between the highest and the lowest day, or the largest rise from one day to the next; level 3: axis in tens with values halfway between gridlines, the total of the week; level 4: the same axis, the mean per day. Wrong options read the neighboring day, give a day's value instead of the change, take the wrong pair of days, or divide by the wrong number of days.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = CHART_LEVELS[level]!;
    const ctx = rng.pick(LINE_CONTEXTS);
    const n = level === 0 ? 5 : rng.int(5, 6);
    const kind = level === 0 ? "read" : level === 1 ? rng.pick(["read", "change"]) : level === 2 ? rng.pick(["range", "rise"]) : level === 3 ? "total" : "mean";
    const values: number[] = [];
    for (let i = 0; i < n; i++) values.push(rng.int(1, Math.floor((L.top - (level === 1 ? 1 : 0)) / L.unit)) * L.unit);
    if (new Set(values).size < n - 1 || (level === 3 && halfway(values, 10) < 2)) return null;
    const total = values.reduce((a, b) => a + b, 0);
    const d = rng.int(0, n - 2);
    let answer: number;
    const cands: Cand[] = [];
    const rises = values.slice(1).map((v, i) => v - values[i]!);
    switch (kind) {
      case "read":
        answer = values[d]!;
        cands.push(cand(values[d + 1]!, "line-wrong-day"), cand(answer + L.step, "chart-misread-scale"), cand(answer - L.step, "chart-misread-scale"));
        break;
      case "change":
        if (values[d] === values[d + 1]) return null;
        answer = Math.abs(values[d + 1]! - values[d]!);
        cands.push(cand(values[d + 1]!, "line-value-not-change"), cand(values[d]!, "line-value-not-change"), cand(values[d]! + values[d + 1]!, "chart-added"));
        break;
      case "range":
        answer = Math.max(...values) - Math.min(...values);
        cands.push(cand(Math.max(...values), "line-value-not-change"), cand(values[n - 1]! - values[0]!, "line-first-last"), cand(Math.max(...values) + Math.min(...values), "chart-added"));
        break;
      case "rise": {
        const best = Math.max(...rises);
        if (best <= 0 || rises.filter((r) => r === best).length > 1) return null;
        answer = best;
        const sorted = [...rises].sort((x, y) => y - x);
        cands.push(cand(sorted[1]!, "line-wrong-pair"), cand(Math.max(...values) - Math.min(...values), "line-range-not-rise"), cand(values[rises.indexOf(best) + 1]!, "line-value-not-change"));
        break;
      }
      case "total":
        answer = total;
        cands.push(cand(total - values[n - 1]!, "chart-missed-bar"), cand(total - values[0]!, "chart-missed-bar"), cand(Math.max(...values) * n, "line-max-times-days"));
        break;
      default:
        if (total % n !== 0) return null;
        answer = total / n;
        cands.push(cand(total, "chart-total-not-mean"), cand(Math.round(total / (n - 1)), "chart-mean-wrong-count"), cand((Math.max(...values) + Math.min(...values)) / 2, "chart-midrange"));
    }
    if (answer <= 1) return null;
    const fig = chartFigure({ categories: values.map((_, i) => day(i)), values, top: L.top, step: L.step, style: "line" }, { key: "line.alt", params: { ctx } });
    const solution: SolutionStep[] =
      kind === "read"
        ? [{ message: { key: "line.step.read", params: { d } }, math: `${answer}` }]
        : kind === "change"
          ? [{ message: { key: "line.step.change", params: { d1: d, d2: d + 1 } }, math: `${Math.max(values[d]!, values[d + 1]!)}-${Math.min(values[d]!, values[d + 1]!)}=${answer}` }]
          : kind === "range"
            ? [{ message: { key: "line.step.range" }, math: `${Math.max(...values)}-${Math.min(...values)}=${answer}` }]
            : kind === "rise"
              ? [{ message: { key: "line.step.rises" }, math: rises.map((r) => (r >= 0 ? `+${r}` : `${r}`)).join(",\\ ") }, { message: { key: "line.step.best" }, math: `${answer}` }]
              : [{ message: { key: "line.step.total" }, math: `${values.join("+")}=${total}` }, ...(kind === "mean" ? [{ message: { key: "line.step.mean", params: { n } }, math: `\\frac{${total}}{${n}}=${answer}` }] : [])];
    return finish(rng, {
      prompt: { key: `line.${kind}.${rng.int(1, 3)}`, params: { ctx, d, d2: d + 1 } },
      figure: fig,
      params: { kind, context: ctx, values },
      answer: R(answer),
      fmt: "frac",
      candidates: cands,
      pick: { keep: (r) => r.den === 1 && r.num > 0 },
      solution,
      hint: `hint.line.${kind}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// statistics.pie-chart

/** Percentages for 3 to 5 slices, multiples of `unit`, all different, adding up to 100. */
function percents(rng: Rng, n: number, unit: number): number[] | null {
  for (let t = 0; t < 40; t++) {
    const cuts = new Set<number>();
    while (cuts.size < n - 1) cuts.add(rng.int(1, 100 / unit - 1) * unit);
    const sorted = [...cuts].sort((x, y) => x - y);
    const ps = [...sorted, 100].map((c, i) => c - (i ? sorted[i - 1]! : 0));
    if (ps.every((p) => p >= 2 * unit) && new Set(ps).size === n) return ps;
  }
  return null;
}

export const pieChart = defineExercise({
  id: "statistics.pie-chart",
  topic: "statistics.graphs",
  tags: ["pie-chart", "circle-graph", "percent", "statistics", "figure"],
  curriculum: ["CO.MEN.6.PAD", "CO.MEN.7.PAD", "US.CCSS.6.RP.A.3.C"],
  description:
    "Questions about a pie chart of a survey. Level 0: halves and quarters, how many people chose an option out of a total; level 1: percentages in tens; level 2: percentages in fives; level 3: the sectors show angles in degrees, so first find the percentage (or the number of people); level 4: find the total from the number of people in one sector, or how many more chose one option than another. Wrong options give the percentage instead of the number of people, use the angle as a percentage, or divide where they should multiply.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const ctx = rng.pick(CATEGORY_CONTEXTS);
    let ps: number[] | null;
    if (level === 0) ps = rng.shuffle(rng.pick([[50, 25, 25], [25, 25, 25, 25], [75, 25]]));
    else ps = percents(rng, rng.int(3, level === 1 ? 4 : 5), level === 1 ? 10 : 5);
    if (!ps) return null;
    const n = ps.length;
    const i = rng.int(0, n - 1);
    const p = ps[i]!;
    const angles = level === 3;
    let N: number, kind: string, answer: number;
    const cands: Cand[] = [];
    if (level <= 2 || (level === 3 && rng.chance(0.5))) {
      N = level === 0 ? rng.int(2, 25) * 4 : level === 1 ? rng.int(2, 20) * 10 : rng.int(2, 15) * 20;
      if (level === 3) N = rng.int(2, 15) * 20;
      kind = "count";
      answer = (N * p) / 100;
      cands.push(cand(p, "pie-percent-not-count"), cand(N - answer, "pie-complement"), cand(Math.round((N * 100) / p), "pie-divided"));
      if (angles) cands.push(cand((N * p * 3.6) / 100, "pie-angle-as-percent"));
    } else if (level === 3) {
      N = 0;
      kind = "percent";
      answer = p;
      cands.push(cand(p * 3.6, "pie-angle-not-percent"), cand(2 * p, "pie-half-circle"), cand(100 - p, "pie-complement"));
    } else if (rng.chance(0.5)) {
      kind = "total";
      N = rng.int(2, 15) * 20;
      answer = N;
      const part = (N * p) / 100;
      if (!Number.isInteger(part)) return null;
      cands.push(cand(Math.round((part * p) / 100), "pie-percent-of-part"), cand(part + p, "pie-added"), cand(part * p, "pie-not-divided"));
    } else {
      kind = "more";
      N = rng.int(2, 15) * 20;
      const smaller = ps.map((_, k) => k).filter((k) => k !== i && ps![k]! < p);
      if (!smaller.length) return null;
      const j = rng.pick(smaller);
      answer = (N * (p - ps[j]!)) / 100;
      cands.push(cand(p - ps[j]!, "pie-percent-not-count"), cand((N * p) / 100, "chart-one-value"), cand((N * (p + ps[j]!)) / 100, "chart-added"));
      const fig = pieFigure(ps.map((q, k) => slice(ctx, k, q, false)), { key: "pie.alt", params: { ctx } });
      return finish(rng, {
        prompt: { key: `pie.more.${rng.int(1, 3)}`, params: { ctx, c1: i, c2: j, total: N } },
        figure: fig,
        params: { kind, context: ctx, percents: ps, total: N },
        answer: R(answer),
        fmt: "frac",
        candidates: cands,
        pick: { keep: (r) => r.den === 1 && r.num > 0 },
        solution: [
          { message: { key: "pie.step.difference", params: { ctx, c1: i, c2: j } }, math: `${p}\\,\\%-${ps[j]}\\,\\%=${p - ps[j]!}\\,\\%` },
          { message: { key: "pie.step.of", params: { total: N, p: p - ps[j]! } }, math: `${N}\\times\\frac{${p - ps[j]!}}{100}=${answer}` },
        ],
        hint: "hint.pie.more",
        minModelled: 2,
      });
    }
    if (!Number.isInteger(answer) || answer <= 1) return null;
    const fig = pieFigure(ps.map((q, k) => slice(ctx, k, q, angles)), { key: "pie.alt", params: { ctx } });
    const solution: SolutionStep[] = [
      ...(angles ? [{ message: { key: "pie.step.angle", params: { deg: p * 3.6 } }, math: `\\frac{${p * 3.6}^\\circ}{360^\\circ}\\times 100=${p}\\,\\%` }] : []),
      kind === "count"
        ? { message: { key: "pie.step.of", params: { total: N, p } }, math: `${N}\\times\\frac{${p}}{100}=${answer}` }
        : kind === "total"
          ? { message: { key: "pie.step.total", params: { p, part: (N * p) / 100 } }, math: `${(N * p) / 100}\\div\\frac{${p}}{100}=${N}` }
          : { message: { key: "pie.step.percent" }, math: `${p}\\,\\%` },
    ];
    return finish(rng, {
      prompt: { key: `pie.${kind}.${rng.int(1, 3)}`, params: { ctx, c: i, total: N, part: kind === "total" ? (N * p) / 100 : 0 } },
      figure: fig,
      params: { kind, context: ctx, percents: ps, total: N, angles },
      answer: R(answer),
      fmt: "frac",
      candidates: cands,
      pick: { keep: (r) => r.den === 1 && r.num > 0 },
      solution,
      hint: `hint.pie.${kind}`,
      minModelled: 2,
    });
  },
});

function slice(ctx: string, k: number, p: number, angles: boolean) {
  return {
    share: p / 100,
    category: category(ctx, k),
    value: angles ? { text: `${p * 3.6}°` } : { text: `${p}%`, message: { key: "fig.pct", params: { p } } },
  };
}

// ---------------------------------------------------------------------------------------------
// statistics.histogram

export const histogram = defineExercise({
  id: "statistics.histogram",
  topic: "statistics.graphs",
  tags: ["histogram", "frequency", "data", "statistics", "figure"],
  curriculum: ["CO.MEN.7.PAD", "US.CCSS.6.SP.B.4"],
  description:
    "Questions about a histogram of grouped data (heights, test scores, minutes of reading). Level 0: the frequency of one class; level 1: how many values lie below or from a class boundary; level 2: how many values lie between two boundaries, or the total; level 3: axis in twos with odd frequencies, the percentage of the data in some classes. Wrong options read the wrong class, forget a class or count one too many, or give a count instead of a percentage.",
  levels: 4,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const ctx = rng.pick(["height", "score", "minutes"] as const);
    const width = ctx === "height" ? 5 : 10;
    const start = ctx === "height" ? rng.int(26, 30) * 5 : ctx === "score" ? rng.int(0, 5) * 10 : rng.int(0, 3) * 10;
    const n = rng.int(4, level === 0 ? 5 : 6);
    const step = level === 3 ? 2 : 1;
    const top = level === 3 ? 16 : 10;
    const freqs = level === 3 ? partition(rng, rng.pick([20, 25, 40, 50]), n, top - 1) : Array.from({ length: n }, () => rng.int(1, top - 1));
    if (!freqs) return null;
    const bounds = Array.from({ length: n + 1 }, (_, i) => start + i * width);
    const total = freqs.reduce((a, b) => a + b, 0);
    const k = rng.int(1, n - 2);
    let kind: string, answer: number;
    const cands: Cand[] = [];
    const sum = (a: number, b: number) => freqs.slice(a, b).reduce((x, y) => x + y, 0);
    let ask: Record<string, string | number> = {};
    if (level === 0) {
      kind = "class";
      answer = freqs[k]!;
      ask = { lo: bounds[k]!, hi: bounds[k + 1]! };
      cands.push(cand(freqs[k + 1]!, "hist-wrong-class"), cand(freqs[k - 1]!, "hist-wrong-class"), cand(answer + 1, "chart-misread-scale"));
    } else if (level === 1) {
      kind = rng.pick(["below", "from"]);
      answer = kind === "below" ? sum(0, k + 1) : sum(k, n);
      ask = { x: kind === "below" ? bounds[k + 1]! : bounds[k]! };
      cands.push(cand(kind === "below" ? sum(0, k) : sum(k + 1, n), "hist-missed-class"), cand(kind === "below" ? sum(0, k + 2) : sum(k - 1, n), "hist-extra-class"), cand(total - answer, "hist-complement"));
    } else if (level === 2) {
      kind = rng.pick(["between", "total"]);
      if (kind === "between") {
        answer = sum(k, k + 2);
        ask = { lo: bounds[k]!, hi: bounds[k + 2]! };
        cands.push(cand(freqs[k]!, "hist-missed-class"), cand(sum(k, k + 3), "hist-extra-class"), cand(sum(k - 1, k + 2), "hist-extra-class"));
      } else {
        answer = total;
        cands.push(cand(total - freqs[n - 1]!, "chart-missed-bar"), cand(n, "hist-classes-not-data"), cand(Math.max(...freqs) * n, "line-max-times-days"));
      }
    } else {
      kind = "percent";
      const from = rng.chance(0.5);
      const count = from ? sum(k, n) : sum(0, k + 1);
      answer = (100 * count) / total;
      ask = { x: from ? bounds[k]! : bounds[k + 1]!, dir: from ? "from" : "below", total };
      cands.push(cand(count, "chart-count-not-percent"), cand(100 - answer, "chart-complement"), cand((100 * (from ? sum(k + 1, n) : sum(0, k))) / total, "hist-missed-class"));
    }
    if (!Number.isInteger(answer) || answer <= 1) return null;
    if (level === 3 && freqs.every((f) => f % 2 === 0)) return null;
    const fig = chartFigure({ boundaries: bounds, values: freqs, top, step, style: "histogram" }, { key: "hist.alt", params: { ctx } });
    const range = (a: number, b: number) => freqs.slice(a, b).join("+");
    const solution: SolutionStep[] =
      kind === "class"
        ? [{ message: { key: "hist.step.class", params: { lo: bounds[k]!, hi: bounds[k + 1]! } }, math: `${answer}` }]
        : kind === "total"
          ? [{ message: { key: "hist.step.total" }, math: `${range(0, n)}=${total}` }]
          : kind === "between"
            ? [{ message: { key: "hist.step.classes", params: { lo: bounds[k]!, hi: bounds[k + 2]! } }, math: `${range(k, k + 2)}=${answer}` }]
            : kind === "percent"
              ? [
                  { message: { key: "hist.step.classes", params: ask.dir === "from" ? { lo: bounds[k]!, hi: bounds[n]! } : { lo: bounds[0]!, hi: bounds[k + 1]! } }, math: ask.dir === "from" ? `${range(k, n)}=${sum(k, n)}` : `${range(0, k + 1)}=${sum(0, k + 1)}` },
                  { message: { key: "hist.step.percent", params: { total } }, math: `\\frac{${ask.dir === "from" ? sum(k, n) : sum(0, k + 1)}}{${total}}\\times 100=${answer}\\,\\%` },
                ]
              : [{ message: { key: "hist.step.classes", params: kind === "below" ? { lo: bounds[0]!, hi: bounds[k + 1]! } : { lo: bounds[k]!, hi: bounds[n]! } }, math: kind === "below" ? `${range(0, k + 1)}=${answer}` : `${range(k, n)}=${answer}` }];
    return finish(rng, {
      prompt: { key: `hist.${kind}.${rng.int(1, 3)}`, params: { ctx, ...ask } },
      figure: fig,
      params: { kind, context: ctx, bounds, freqs },
      answer: R(answer),
      fmt: "frac",
      candidates: cands,
      pick: { keep: (r) => r.den === 1 && r.num > 0 },
      solution,
      hint: `hint.hist.${kind === "below" || kind === "from" ? "cumulative" : kind}`,
      minModelled: 2,
    });
  },
});

/** `total` split into n whole parts from 1 to max, or null. */
function partition(rng: Rng, total: number, n: number, max: number): number[] | null {
  for (let t = 0; t < 30; t++) {
    const parts = Array.from({ length: n }, () => 1);
    for (let left = total - n; left > 0; left--) parts[rng.int(0, n - 1)]!++;
    if (parts.every((x) => x <= max)) return parts;
  }
  return null;
}

export const graphs = [fractionFromPicture, decimalFromGrid, decimalNumberLine, barChart, lineChart, pieChart, histogram];
