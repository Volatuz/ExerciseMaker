/**
 * More number work for grades 6-7: integers in everyday situations, ordering rational numbers written in different
 * forms, rational numbers on the number line, scientific notation, number sequences and estimation by rounding.
 */
import { defineExercise, OPEN_FIRST, STANDARD_FORMATS, rat, ratLatex, ratText, rational } from "@exammaker/core";
import type { Distractor, InstanceBody, MessageRef, Rational, Rng, SolutionStep, ValueAnswer } from "@exammaker/core";
import { numberLineFigure } from "@exammaker/kit-math/charts";
import { type Cand, R, atLevel, cand, compareRat, decAscii, decLatex, decText, decimal, finish, gcd, int, intTex, isExact, nearby, placesOf, show, showLatex, variant } from "@exammaker/kit-math/kit";

const { add, sub, mul, div, eq, neg } = rational;

// ---------------------------------------------------------------------------------------------
// integers.word-problems

/** Signed integer as a message param: typographic minus, no thousands separator. */
const sInt = (n: number) => int(n);

export const integerWordProblems = defineExercise({
  id: "integers.word-problems",
  topic: "arithmetic.integers",
  tags: ["integers", "word-problems", "temperature", "signs"],
  curriculum: ["CO.MEN.7.PNS", "US.CCSS.7.NS.A.3"],
  description:
    "Integers in context: temperatures, depths below sea level, years before Christ, bank balances and game scores. Level 0: one rise or fall from a starting value (temperature or depth); level 1: the difference between a positive and a negative value (highest and lowest temperature, a peak and a trench) or between two years BC; level 2: three movements in a row (a balance, a score or a temperature through a day); level 3: a constant change repeated (falls 3 °C each hour for 7 hours), or a debt shared equally; level 4: two steps (a descent at a rate and then a rise), or the mean of five to seven temperatures with negative values. Wrong options take the wrong direction, drop a sign, subtract the absolute values, or stop one step short.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let kind: string, prompt: MessageRef, params: Record<string, unknown>, answer: number, cands: Cand[], steps: SolutionStep[];
    switch (level) {
      case 0: {
        const temp = rng.chance(0.55);
        const start = temp ? rng.int(-15, 20) : -rng.int(5, 60);
        const up = rng.chance(0.5);
        const d = temp ? rng.int(3, 25) : rng.int(4, 40);
        const end = start + (up ? d : -d);
        if (start === 0 || end === 0 || (start > 0 && end > 0)) return null;
        kind = temp ? "temp-change" : "depth-change";
        prompt = variant(rng, `iwp.${kind}`, 3, { start: sInt(start), d, dir: up ? "up" : "down", depth: -start });
        params = { kind, start, change: up ? d : -d };
        answer = end;
        cands = [cand(start - (up ? d : -d), "iwp-wrong-direction"), cand(-end, "iwp-sign"), cand(up ? Math.abs(start) + d : Math.abs(start) - d, "iwp-ignored-sign")];
        steps = [{ message: { key: `iwp.step.${up ? "add" : "subtract"}`, params: { d } }, math: `${start}${up ? "+" : "-"}${d}=${end}` }];
        break;
      }
      case 1: {
        const roll = rng.int(0, 2);
        if (roll === 2) {
          // Two years before Christ: the later year is the smaller number.
          const early = rng.int(120, 900), late = early - rng.int(25, early - 20);
          kind = "bc-years";
          prompt = variant(rng, "iwp.bc", 3, { early, late });
          params = { kind, high: -late, low: -early };
          answer = early - late;
          cands = [cand(early + late, "iwp-added-values"), cand(late - early, "iwp-sign"), cand(answer - 1, "iwp-counted-year")];
          steps = [{ message: { key: "iwp.step.bc" }, math: `${-late}-(${-early})=${-late}+${early}=${answer}` }];
          break;
        }
        const temp = roll === 0;
        const high = temp ? rng.int(1, 35) : rng.int(8, 58) * 100;
        const low = temp ? -rng.int(1, 30) : -rng.int(5, 110) * 100;
        kind = temp ? "temp-difference" : "altitude-difference";
        prompt = variant(rng, `iwp.${kind}`, 3, { high, low: -low });
        params = { kind, high, low };
        answer = high - low;
        cands = [cand(high + low, "iwp-subtracted-absolutes"), cand(low - high, "iwp-sign"), cand(Math.abs(high + low), "iwp-ignored-sign")];
        steps = [{ message: { key: "iwp.step.difference" }, math: `${high}-(${low})=${high}+${-low}=${answer}` }];
        break;
      }
      case 2: {
        const ctx = rng.pick(["account", "points", "temp-day"] as const);
        const big = ctx === "account";
        const unit = big ? 1000 : 1;
        const start = ctx === "points" ? 0 : ctx === "account" ? rng.int(20, 300) * unit : rng.int(-8, 12);
        const a = rng.int(big ? 50 : 3, big ? 400 : 25) * unit, b = rng.int(big ? 50 : 3, big ? 500 : 30) * unit, c = rng.int(big ? 20 : 2, big ? 300 : 20) * unit;
        // Movements: account −a +b −c; points +a −b −c; temperature +a −b −c.
        const moves = ctx === "account" ? [-a, b, -c] : [a, -b, -c];
        const end = start + moves[0]! + moves[1]! + moves[2]!;
        if (end >= 0 || end === -start) return null;
        kind = ctx;
        prompt = variant(rng, `iwp.${ctx}`, 3, { start: ctx === "account" ? start : sInt(start), a, b, c });
        params = { kind, start, moves };
        answer = end;
        const absSum = start + Math.abs(moves[0]!) + Math.abs(moves[1]!) + Math.abs(moves[2]!);
        cands = [cand(-end, "iwp-sign"), cand(start + moves[0]! + moves[1]!, "iwp-stopped-early"), cand(start + moves[0]! + moves[1]! - moves[2]!, "iwp-wrong-direction"), cand(absSum, "iwp-ignored-sign")];
        const terms = [start, ...moves].map((m, i) => (i === 0 ? String(m) : m < 0 ? `-${-m}` : `+${m}`)).join("");
        steps = [{ message: { key: "iwp.step.moves" }, math: `${terms}=${end}` }];
        break;
      }
      case 3: {
        const roll = rng.int(0, 2);
        if (roll === 2) {
          const n = rng.int(3, 9), each = rng.int(4, 60) * 500;
          kind = "share-debt";
          prompt = variant(rng, "iwp.debt", 3, { debt: n * each, n });
          params = { kind, debt: -n * each, n };
          answer = -each;
          cands = [cand(each, "iwp-sign"), cand(-n * each + n, "iwp-subtracted-not-divided"), cand(-n * each, "iwp-not-divided")];
          steps = [{ message: { key: "iwp.step.share", params: { n } }, math: `${-n * each}\\div ${n}=${-each}` }];
          break;
        }
        const temp = roll === 0;
        const start = temp ? rng.int(-6, 15) : -rng.int(10, 150);
        const rate = temp ? rng.int(2, 6) : rng.int(5, 30);
        const times = rng.int(4, 12);
        const end = start - rate * times;
        if (start === 0) return null;
        kind = temp ? "rate-temp" : "rate-depth";
        prompt = variant(rng, `iwp.${kind}`, 3, { start: sInt(start), depth: -start, rate, times });
        params = { kind, start, rate: -rate, times };
        answer = end;
        cands = [cand(start + rate * times, "iwp-wrong-direction"), cand(-rate * times, "iwp-forgot-start"), cand(start - rate * (times - 1), "iwp-stopped-early"), cand(-end, "iwp-sign")];
        steps = [
          { message: { key: "iwp.step.repeated", params: { rate, times } }, math: `${times}\\cdot(${-rate})=${-rate * times}` },
          { message: { key: "iwp.step.from-start" }, math: `${start}+(${-rate * times})=${end}` },
        ];
        break;
      }
      default: {
        if (rng.chance(0.5)) {
          // Mean of daily minimum temperatures, an integer, negative or positive.
          const n = rng.int(5, 7);
          const temps = Array.from({ length: n }, () => rng.int(-14, 8));
          const sum = temps.reduce((s, t) => s + t, 0);
          if (sum % n !== 0 || temps.filter((t) => t < 0).length < 2 || temps.every((t) => t <= 0) || sum === 0) return null;
          kind = "mean-temp";
          prompt = variant(rng, "iwp.mean", 3, { n, list: temps.map(sInt).join("; ") });
          params = { kind, temps };
          answer = sum / n;
          const absSum = temps.reduce((s, t) => s + Math.abs(t), 0);
          cands = [cand(R(absSum, n), "iwp-ignored-sign"), cand(-answer, "iwp-sign"), cand(sum, "iwp-not-divided"), cand(R(sum, n - 1), "iwp-miscounted")];
          steps = [
            { message: { key: "iwp.step.sum" }, math: `${temps.map(intTex).join("+")}=${sum}` },
            { message: { key: "iwp.step.divide", params: { n } }, math: `${sum}\\div ${n}=${answer}` },
          ];
          break;
        }
        const start = -rng.int(10, 120), rate = rng.int(4, 25), times = rng.int(3, 9), rise = rng.int(10, 150);
        const end = start - rate * times + rise;
        if (end >= 0) return null;
        kind = "two-steps";
        prompt = variant(rng, "iwp.two-steps", 3, { depth: -start, rate, times, rise });
        params = { kind, start, rate: -rate, times, rise };
        answer = end;
        cands = [cand(start - rate * times, "iwp-stopped-early"), cand(start + rate * times - rise, "iwp-wrong-direction"), cand(start - rate * times - rise, "iwp-rise-as-fall"), cand(-end, "iwp-sign")];
        steps = [
          { message: { key: "iwp.step.repeated", params: { rate, times } }, math: `${start}+${times}\\cdot(${-rate})=${start - rate * times}` },
          { message: { key: "iwp.step.rise", params: { rise } }, math: `${start - rate * times}+${rise}=${end}` },
        ];
      }
    }
    // Never an answer whose digits are already in the question (a starting value, a change, a temperature).
    const shownNumbers: string[] = JSON.stringify([params, prompt.params]).match(/\d+/g) ?? [];
    if (shownNumbers.includes(String(Math.abs(answer))) || answer === 0 || answer === 1) return null;
    return finish(rng, {
      prompt,
      params,
      answer: R(answer),
      fmt: "frac",
      candidates: cands,
      fallbacks: nearby(R(answer), "frac"),
      solution: steps,
      hint: `hint.iwp.${kind}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// rationals.order

type Form = "frac" | "dec" | "mixed";
interface Shown {
  value: Rational;
  form: Form;
  display: string;
  math: string;
}

function showAs(value: Rational, form: Form, minPlaces = 0): Shown | null {
  const display = show(value, form, minPlaces), math = showLatex(value, form, minPlaces);
  return display === null || math === null ? null : { value, form, display, math };
}

/** A decimal that does not terminate, cut (not rounded) to `places` places: −1/7 → −0.142 (a nearby, different number). */
const cut = (r: Rational, places: number) => R(Math.trunc((r.num * 10 ** places) / r.den), 10 ** places);

/** Per level: how many numbers, how many may be negative, which forms, how close they are. */
const ORDER_LEVELS = [
  { n: 4, kind: "positive" },
  { n: 5, kind: "signed" },
  { n: 5, kind: "signed-mixed" },
  { n: 6, kind: "close" },
  { n: 6, kind: "very-close" },
] as const;

function drawRationals(rng: Rng, level: number): Shown[] | null {
  const L = atLevel(ORDER_LEVELS, level);
  const out: Shown[] = [];
  const push = (s: Shown | null) => {
    // Compared without spaces too, as answers are: "−1 1/6" and "−11/6" must not both appear.
    const bare = (x: Shown) => x.display.replace(/\s+/g, "");
    if (s && !out.some((o) => eq(o.value, s.value) || bare(o) === bare(s))) out.push(s);
  };
  for (let t = 0; t < 200 && out.length < L.n; t++) {
    const asFrac = out.length % 2 === 0;
    switch (level) {
      case 0: {
        const den = rng.pick([2, 4, 5, 8, 10]);
        const num = rng.int(1, 3 * den - 1);
        push(asFrac && gcd(num, den) === 1 ? showAs(R(num, den), "frac") : showAs(decimal(rng, 0, 3, rng.int(1, 2)), "dec"));
        break;
      }
      case 1: {
        const v = rng.chance(0.25) ? R(rng.int(1, 6) * rng.sign()) : asFrac ? R(rng.int(1, 11) * rng.sign(), rng.pick([2, 4, 5])) : R(rng.int(1, 40) * rng.sign(), 10);
        if (v.den !== 1 && v.den !== 10 && v.num % v.den === 0) break;
        push(showAs(v, v.den === 10 ? "dec" : "frac"));
        break;
      }
      case 2: {
        const den = rng.pick([2, 3, 4, 5, 6, 8]);
        const num = rng.int(1, 3 * den) * rng.sign();
        if (gcd(Math.abs(num), den) !== 1) break;
        const v = R(num, den);
        const roll = rng.int(0, 2);
        push(roll === 0 ? showAs(v, "frac") : roll === 1 && Math.abs(num) > den ? showAs(v, "mixed") : decText(v) !== null && placesOf(v) <= 3 ? showAs(v, "dec") : showAs(v, "frac"));
        break;
      }
      case 3: {
        // Six numbers between −1 and 1, some within a few hundredths of each other.
        const den = rng.int(3, 12);
        const num = rng.int(1, den - 1) * rng.sign();
        if (gcd(Math.abs(num), den) !== 1) break;
        const v = R(num, den);
        if (asFrac) push(showAs(v, "frac"));
        else {
          // A decimal close to a fraction already drawn, or one with two or three places.
          const near = out.length ? out[rng.int(0, out.length - 1)]!.value : v;
          const d = rational.add(cut(near, 2), R(rng.int(-2, 2), 100));
          push(d.num === 0 ? null : showAs(d, "dec"));
        }
        break;
      }
      default: {
        // Fractions whose decimals repeat, next to their decimal cuts (1/3 and 0.33, −2/7 and −0.285).
        const den = rng.pick([3, 6, 7, 9, 11, 12, 13]);
        const num = rng.int(1, 2 * den - 1) * rng.sign();
        if (gcd(Math.abs(num), den) !== 1) break;
        const v = R(num, den);
        push(showAs(v, "frac"));
        if (out.length < L.n) push(showAs(cut(v, rng.int(2, 3)), "dec"));
      }
    }
  }
  if (out.length < L.n) return null;
  const negatives = out.filter((s) => s.value.num < 0).length;
  if (level >= 1 && (negatives < 2 || negatives === out.length)) return null;
  if (level >= 3) {
    // Must need care: at least one pair within 0.05 of each other, and every pair told apart at four places.
    const vals = out.map((s) => s.value.num / s.value.den).sort((a, b) => a - b);
    const gaps = vals.slice(1).map((v, i) => v - vals[i]!);
    if (Math.min(...gaps) > 0.05 || Math.min(...gaps) < 1e-4) return null;
  }
  if (!out.some((s) => s.form === "dec") || !out.some((s) => s.form !== "dec")) return null;
  return out;
}

const shownAscii = (s: Shown) => (s.value.den === 1 ? String(s.value.num) : s.form === "dec" ? decAscii(s.value) : `${s.value.num}/${s.value.den}`);
const approx = (r: Rational) => {
  const d = decText(r);
  return d !== null && placesOf(r) <= 4 ? decLatex(r)! : `${(r.num / r.den).toFixed(4).replace(/^-/, "-")}\\ldots`;
};

export const rationalOrder = defineExercise({
  id: "rationals.order",
  topic: "arithmetic.rationals",
  tags: ["rational-numbers", "order", "fractions", "decimals", "negative-numbers"],
  curriculum: ["CO.MEN.7.PNS", "US.CCSS.6.NS.C.7", "US.CCSS.7.NS.A.2.D"],
  description:
    "Order rational numbers written in different forms (fractions, decimals, mixed numbers), or pick the greatest or least. Level 0: four positive numbers below 3, fractions with denominators 2, 4, 5, 8, 10 and decimals; level 1: five numbers with negatives, integers, simple fractions and tenths; level 2: five numbers with negative fractions in thirds to eighths, mixed numbers and decimals; level 3: six numbers between −1 and 1, some only hundredths apart; level 4: six numbers with repeating decimals next to their cut decimals (−2/7 and −0.285), as little as a ten-thousandth apart. Wrong options take the other end of the list, compare absolute values, or compare digits without converting.",
  levels: 5,
  formats: ["order", ...STANDARD_FORMATS],
  generate({ rng, level, format }) {
    const xs = drawRationals(rng, level);
    if (!xs) return null;
    const kind = atLevel(ORDER_LEVELS, level).kind;
    const sorted = [...xs].sort((a, b) => compareRat(a.value, b.value));
    const convert: SolutionStep = { message: { key: "rord.step.convert" }, math: xs.map((s) => `${s.math}${s.form === "dec" || s.value.den === 1 ? "" : `=${approx(s.value)}`}`).join(",\\quad ") };
    if (format === "order") {
      const direction = rng.chance(0.5) ? "asc" : "desc";
      const items = xs.map((s) => ({ display: s.display, math: s.math }));
      const sign = direction === "asc" ? 1 : -1;
      const order = xs.map((_, i) => i).sort((a, b) => sign * compareRat(xs[a]!.value, xs[b]!.value));
      if (order.every((k, i) => k === i)) return null;
      const list = (direction === "asc" ? sorted : [...sorted].reverse()).map((s) => s.math).join(direction === "asc" ? "<" : ">");
      return {
        prompt: variant(rng, `cmp.order.prompt.${direction}`, 3),
        params: { kind, direction, numbers: xs.map(shownAscii) },
        answer: { kind: "order", items, order },
        distractors: [],
        hints: { general: { key: "hint.rord" } },
        solution: [convert, { message: { key: "rord.step.order" }, math: list }],
      };
    }
    const ask = rng.chance(0.5) ? "greatest" : "least";
    const pick = ask === "greatest" ? sorted[sorted.length - 1]! : sorted[0]!;
    const other = ask === "greatest" ? sorted[0]! : sorted[sorted.length - 1]!;
    const byAbs = [...xs].sort((a, b) => Math.abs(a.value.num / a.value.den) - Math.abs(b.value.num / b.value.den));
    const absPick = ask === "greatest" ? byAbs[byAbs.length - 1]! : byAbs[0]!;
    // Comparing what is written: the decimal with most digits, or the fraction with the biggest numerator.
    const digits = [...xs].sort((a, b) => a.display.replace(/\D/g, "").length - b.display.replace(/\D/g, "").length || Number(a.display.replace(/\D/g, "")) - Number(b.display.replace(/\D/g, "")));
    const digitPick = ask === "greatest" ? digits[digits.length - 1]! : digits[0]!;
    const wrong: { s: Shown; errorType: string }[] = [
      { s: other, errorType: "rord-other-end" },
      { s: absPick, errorType: "rord-absolute-value" },
      { s: digitPick, errorType: "rord-digits" },
      ...xs.map((s) => ({ s, errorType: "rord-misread" })),
    ];
    const distractors: Distractor[] = [];
    for (const w of wrong) {
      if (distractors.length === 3) break;
      if (w.s === pick || distractors.some((d) => d.display === w.s.display)) continue;
      distractors.push({ display: w.s.display, math: w.s.math, errorType: w.errorType });
    }
    if (distractors.filter((d) => d.errorType !== "rord-misread").length < 1) return null;
    const hints: InstanceBody["hints"] = { general: { key: "hint.rord" } };
    for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };
    return {
      prompt: variant(rng, `rord.prompt.${ask}`, 3),
      math: xs.map((s) => s.math).join(",\\quad "),
      params: { kind, ask, numbers: xs.map(shownAscii) },
      answer: { kind: "rational", value: pick.value, display: pick.display, math: pick.math, equivalence: "value" },
      distractors,
      hints,
      solution: [convert, { message: { key: "rord.step.order" }, math: sorted.map((s) => s.math).join("<") }, { message: { key: `cmp.step.${ask}` }, math: pick.math }],
    };
  },
});

// ---------------------------------------------------------------------------------------------
// rationals.number-line

/** Per level: the ends of the line, the size of a mark (a unit fraction), and whether only the ends are labelled. */
const RNL_LEVELS = [
  { kind: "integers", dens: [1], span: [8, 12], endsOnly: false, maxLeft: 0 },
  { kind: "halves-quarters", dens: [2, 4], span: [3, 5], endsOnly: false, maxLeft: 0 },
  { kind: "thirds-fifths", dens: [3, 5, 6], span: [2, 4], endsOnly: false, maxLeft: 0 },
  { kind: "ends-only", dens: [3, 4, 5, 6], span: [2, 4], endsOnly: true, maxLeft: 0 },
  { kind: "negative-span", dens: [3, 4, 6, 8], span: [1, 2], endsOnly: true, maxLeft: -1 },
] as const;

export const rationalNumberLine = defineExercise({
  id: "rationals.number-line",
  topic: "arithmetic.rationals",
  tags: ["rational-numbers", "number-line", "fractions", "negative-numbers", "figure"],
  curriculum: ["CO.MEN.6.PNS", "CO.MEN.7.PNS", "US.CCSS.6.NS.C.6.C", "US.CCSS.7.NS.A.1"],
  description:
    "Read the rational number marked on a number line, as an integer or a fraction (any equal form is accepted). Level 0: negative integers on a line of 8 to 12 units; level 1: halves or quarters with negative values, every integer labelled; level 2: thirds, fifths or sixths with negative values; level 3: only the two ends are labelled, so the size of a mark must be worked out first; level 4: a line between two negative integers (or one unit long), only the ends labelled, in thirds to eighths. Wrong options miscount a mark, count from the wrong end, drop the sign, or take each mark as a tenth.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = atLevel(RNL_LEVELS, level);
    const den = rng.pick(L.dens);
    const span = rng.int(L.span[0], L.span[1]);
    const from = L.maxLeft < 0 ? rng.int(-5, -1) - span : -rng.int(1, span - (level === 0 ? 2 : 1));
    const to = from + span;
    if (level === 4 && to > 0) return null;
    const intervals = span * den;
    if (intervals > 24) return null;
    const i = rng.int(1, intervals - 1);
    const value = add(R(from), R(i, den));
    if (value.num >= 0 && level !== 3) return null;
    if (level === 0 ? false : value.den === 1) return null;
    // Level 0 labels the ends and 0 only (every mark is an integer); levels 1 and 2 label every integer.
    const labels = L.endsOnly ? [from, to] : level === 0 ? [from, 0, to] : Array.from({ length: span + 1 }, (_, k) => from + k);
    if (labels.includes(value.num / value.den) && value.den === 1) return null;
    // An integer answer must not repeat a number the question shows (an end or the number of spaces).
    if (value.den === 1 && [Math.abs(from), Math.abs(to), intervals].includes(Math.abs(value.num))) return null;
    const name = rng.pick(["A", "P", "M"]);
    const step = R(1, den);
    const cands: Cand[] = [
      cand(add(value, step), "nl-miscount"),
      cand(sub(value, step), "nl-miscount"),
      cand(sub(R(to), R(i, den)), "nl-from-right"),
      cand(neg(value), "nl-sign"),
      cand(add(R(from), R(i, 10)), "nl-wrong-scale"),
    ];
    return finish(rng, {
      prompt: { key: `rnl.prompt.${rng.int(1, 3)}`, params: { name } },
      figure: numberLineFigure({ from, to, intervals, labels, point: value.num / value.den, name }, { key: "nl.alt", params: { name } }),
      params: { kind: L.kind, from, to, intervals },
      answer: value,
      fmt: "frac",
      candidates: cands,
      solution: [
        { message: { key: "rnl.step.size", params: { from: sInt(from), to: sInt(to), intervals, step: ratText(step) } }, math: `\\frac{${to}-${intTex(from)}}{${intervals}}=${ratLatex(step)}` },
        { message: { key: "rnl.step.count", params: { name, i, from: sInt(from) } }, math: `${from}+${i}\\cdot${ratLatex(step)}=${ratLatex(value)}` },
      ],
      hint: "hint.rnl",
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.scientific-notation

/** a × 10^e as plain text and LaTeX. The coefficient is written with a decimal point. */
const sciText = (a: Rational, e: number) => `${decText(a)} × 10^${e < 0 ? `−${-e}` : e}`;
const sciTex = (a: Rational, e: number) => `${decLatex(a)}\\times 10^{${e}}`;
const pow10 = (e: number): Rational => (e >= 0 ? R(10 ** e) : R(1, 10 ** -e));
/** The plain decimal a × 10^e, or null past the exact range. */
const sciValue = (a: Rational, e: number): Rational | null => {
  const v = mul(a, pow10(e));
  return isExact(v) ? v : null;
};

/** Coefficient in [1, 10) with `sig` significant digits (last one non-zero). */
function coefficient(rng: Rng, sig: number): Rational {
  for (;;) {
    const n = rng.int(10 ** (sig - 1), 10 ** sig - 1);
    if (sig === 1 || n % 10 !== 0) return R(n, 10 ** (sig - 1));
  }
}

const sciLevels = [
  { kind: "to-sci-large", sig: [1, 2], exp: [3, 7] },
  { kind: "to-sci-large", sig: [2, 3], exp: [5, 11] },
  { kind: "to-sci-small", sig: [1, 3], exp: [-7, -2] },
  { kind: "from-sci", sig: [2, 4], exp: [-7, 9] },
  { kind: "product", sig: [1, 2], exp: [-9, 9] },
] as const;

/** Mantissa and exponent of a positive rational that is c × 10^e exactly (c in [1, 10)). */
function normalize(v: Rational): { c: Rational; e: number } {
  let e = 0;
  let c = v;
  while (compareRat(c, R(10)) >= 0) {
    c = div(c, R(10));
    e++;
  }
  while (compareRat(c, R(1)) < 0) {
    c = mul(c, R(10));
    e--;
  }
  return { c, e };
}

/** A decimal in LaTeX with thin spaces between groups of three digits: 45\\,000\\,000 and 0.000\\,45. */
function groupedTex(r: Rational): string {
  const [whole, frac = ""] = decLatex(r)!.split(".");
  const w = whole!.replace(/\B(?=(\d{3})+(?!\d))/g, "\\,");
  const f = frac.replace(/(\d{3})(?=\d)/g, "$1\\,");
  return frac ? `${w}.${f}` : w;
}

const sciAnswer = (c: Rational, e: number): ValueAnswer => ({ kind: "expression", canonical: sciText(c, e), display: sciText(c, e), math: sciTex(c, e), equivalence: "normalized-string" });

export const scientificNotation = defineExercise({
  id: "decimals.scientific-notation",
  topic: "arithmetic.decimals",
  tags: ["scientific-notation", "powers-of-ten", "decimals", "exponents"],
  curriculum: ["CO.MEN.7.PNS", "US.CCSS.8.EE.A.3", "US.CCSS.8.EE.A.4"],
  description:
    "Scientific notation a × 10ⁿ with 1 ≤ a < 10. Typed answers ask for the coefficient and the exponent separately. Level 0: large round numbers (4 500 000) with one or two significant digits; level 1: large numbers with two or three significant digits, up to hundreds of billions; level 2: small decimals (0.000 45) with negative exponents; level 3: from scientific notation back to a decimal number, exponents from −7 to 9; level 4: the product of two numbers in scientific notation, written again in scientific notation (the coefficient may pass 10). Wrong options miscount the zeros, give the exponent the wrong sign, leave the coefficient outside [1, 10), or multiply the exponents.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level, format }) {
    const L = atLevel(sciLevels, level);
    const sig = rng.int(L.sig[0], L.sig[1]);
    if (L.kind === "from-sci") {
      const c = coefficient(rng, sig);
      const e = rng.int(L.exp[0], L.exp[1]);
      if (e === 0 || e === 1 || (e > 0 && e < sig)) return null;
      const v = sciValue(c, e);
      if (!v || placesOf(v) > 10) return null;
      const cands: Cand[] = [];
      for (const [k, t] of [[e + 1, "sci-miscount-zeros"], [e - 1, "sci-miscount-zeros"], [-e, "sci-exponent-sign"]] as const) {
        const w = sciValue(c, k);
        if (w) cands.push(cand(w, t));
      }
      return finish(rng, {
        prompt: variant(rng, "sci.from", 3),
        math: sciTex(c, e),
        params: { kind: L.kind, c: decAscii(c), e },
        answer: v,
        fmt: "dec",
        form: "decimal",
        candidates: cands,
        fallbacks: [],
        solution: [{ message: { key: e > 0 ? "sci.step.right" : "sci.step.left", params: { k: Math.abs(e) } }, math: `${sciTex(c, e)}=${groupedTex(v)}` }],
        hint: "hint.sci.from",
      });
    }

    let c: Rational, e: number, given: string, steps: SolutionStep[], params: Record<string, unknown>, wrong: { c: Rational; e: number; errorType: string }[];
    if (L.kind === "product") {
      const a = coefficient(rng, rng.int(1, 2)), b = coefficient(rng, rng.int(1, 2));
      const p = rng.int(-6, 9), q = rng.int(-9, 6);
      if (p === 0 || q === 0 || p + q === 0) return null;
      const ab = mul(a, b);
      ({ c, e } = normalize(ab));
      e += p + q;
      if (compareRat(ab, R(10)) < 0 && rng.chance(0.6)) return null; // most products carry over 10
      if (Math.abs(e) > 12 || placesOf(c) > 3) return null;
      given = `\\left(${sciTex(a, p)}\\right)\\cdot\\left(${sciTex(b, q)}\\right)`;
      params = { kind: L.kind, a: decAscii(a), p, b: decAscii(b), q };
      wrong = [
        { c, e: p * q, errorType: "sci-multiplied-exponents" },
        { c: ab, e: p + q, errorType: "sci-not-normalized" },
        { c, e: e + (compareRat(ab, R(10)) >= 0 ? -1 : 1), errorType: "sci-carry" },
        { c: add(a, b), e: p + q, errorType: "sci-added-coefficients" },
      ];
      steps = [
        { message: { key: "sci.step.product" }, math: `${decLatex(a)}\\cdot ${decLatex(b)}=${decLatex(ab)},\\quad 10^{${p}}\\cdot 10^{${q}}=10^{${p + q}}` },
        ...(compareRat(ab, R(10)) >= 0 ? [{ message: { key: "sci.step.renormalize" }, math: `${decLatex(ab)}\\times 10^{${p + q}}=${sciTex(c, e)}` }] : []),
      ];
    } else {
      c = coefficient(rng, sig);
      e = rng.int(L.exp[0], L.exp[1]);
      if (e > 0 && e < sig + 1) return null;
      const v = sciValue(c, e);
      if (!v) return null;
      given = groupedTex(v);
      params = { kind: L.kind, number: decAscii(v) };
      const digits = decText(c)!.replace(".", "");
      wrong = [
        { c, e: e > 0 ? e + 1 : e - 1, errorType: "sci-miscount-zeros" },
        { c, e: e > 0 ? e - 1 : e + 1, errorType: "sci-miscount-zeros" },
        { c, e: -e, errorType: "sci-exponent-sign" },
        { c: R(Number(digits)), e: e - (digits.length - 1), errorType: "sci-not-normalized" },
      ];
      steps = [{ message: { key: e > 0 ? "sci.step.move-left" : "sci.step.move-right", params: { k: Math.abs(e) } }, math: `${given}=${sciTex(c, e)}` }];
    }
    if (format === "open") {
      const coef: ValueAnswer = { kind: "rational", value: c, display: decText(c)!, math: decLatex(c)!, equivalence: "value" };
      const exp: ValueAnswer = { kind: "rational", value: R(e), display: String(e), math: String(e), equivalence: "value" };
      return {
        prompt: variant(rng, L.kind === "product" ? "sci.product" : "sci.to", 3),
        math: given,
        params,
        answer: { kind: "multi", parts: [{ label: { key: "sci.part.coefficient" }, answer: coef }, { label: { key: "sci.part.exponent" }, answer: exp }] },
        distractors: [],
        hints: { general: { key: `hint.sci.${L.kind === "product" ? "product" : "to"}` } },
        solution: steps,
      };
    }
    const answer = sciAnswer(c, e);
    const distractors: Distractor[] = [];
    for (const w of rng.shuffle(wrong)) {
      const t = sciText(w.c, w.e);
      if (distractors.length === 3 || t === answer.display || distractors.some((d) => d.display === t) || decText(w.c) === null) continue;
      distractors.push({ display: t, math: sciTex(w.c, w.e), errorType: w.errorType });
    }
    if (distractors.length < 3) return null;
    const hints: InstanceBody["hints"] = { general: { key: `hint.sci.${L.kind === "product" ? "product" : "to"}` } };
    for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };
    return {
      prompt: variant(rng, L.kind === "product" ? "sci.product" : "sci.to", 3),
      math: given,
      params,
      answer,
      distractors,
      hints,
      solution: steps,
    };
  },
});

// ---------------------------------------------------------------------------------------------
// patterns.sequences

const SEQ_LEVELS = ["arithmetic", "decreasing-missing", "geometric-decimal", "nth-term", "second-order"] as const;
const seqTex = (xs: (Rational | null)[]) => `${xs.map((x) => (x === null ? "\\square" : ratLatex(x))).join(",\\ ")},\\ \\ldots`;
const seqAscii = (xs: Rational[]) => xs.map((x) => (x.den === 1 ? String(x.num) : `${x.num}/${x.den}`));

export const sequences = defineExercise({
  id: "patterns.sequences",
  topic: "algebra.patterns",
  tags: ["sequences", "patterns", "arithmetic-sequence", "geometric-sequence"],
  curriculum: ["CO.MEN.6.PVA", "CO.MEN.7.PVA", "US.CCSS.5.OA.B.3"],
  description:
    "Number sequences: find the rule and continue it. Level 0: increasing arithmetic sequences, the next term; level 1: decreasing ones that cross into negative numbers, or a missing term in the middle; level 2: geometric sequences (×2 to ×5), or arithmetic ones that grow by a decimal (0.25, 1.5); level 3: a far term of an arithmetic sequence (the 15th to the 60th), or the position of a given term; level 4: sequences whose differences grow by a constant (squares, triangular numbers), or geometric ones with ratio −2, 1/2, −1/2 or 2/3 (fractions). Wrong options add the first term instead of the difference, continue a geometric sequence by adding, use n instead of n − 1, or skip a term.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let kind: string, terms: Rational[], ask: number, shown: (Rational | null)[], answer: Rational, cands: Cand[], steps: SolutionStep[], promptBase: string;
    const extra: Record<string, unknown> = {};
    const arith = (a: Rational, d: Rational, n: number) => Array.from({ length: n }, (_, k) => add(a, mul(d, R(k))));
    switch (SEQ_LEVELS[level]) {
      case "arithmetic": {
        const a = R(rng.int(1, 40)), d = R(rng.int(2, 13));
        terms = arith(a, d, 5);
        kind = "arithmetic";
        ask = 6;
        answer = add(terms[4]!, d);
        shown = terms;
        cands = [cand(add(terms[4]!, a), "seq-added-first"), cand(add(terms[4]!, mul(d, R(2))), "seq-skipped-term"), cand(add(terms[4]!, terms[1]!), "seq-added-term")];
        steps = [{ message: { key: "seq.step.difference", params: { d: ratText(d) } }, math: `${ratLatex(terms[1]!)}-${ratLatex(terms[0]!)}=${ratLatex(d)}` }, { message: { key: "seq.step.next" }, math: `${ratLatex(terms[4]!)}+${ratLatex(d)}=${ratLatex(answer)}` }];
        promptBase = "seq.next";
        break;
      }
      case "decreasing-missing": {
        if (rng.chance(0.5)) {
          const a = R(rng.int(5, 40)), d = R(-rng.int(3, 15));
          terms = arith(a, d, 5);
          answer = add(terms[4]!, d);
          if (answer.num >= 0) return null;
          kind = "decreasing";
          ask = 6;
          shown = terms;
          cands = [cand(sub(terms[4]!, d), "seq-wrong-direction"), cand(neg(answer), "seq-sign"), cand(add(terms[4]!, mul(d, R(2))), "seq-skipped-term")];
          steps = [{ message: { key: "seq.step.difference", params: { d: ratText(d) } }, math: `${ratLatex(terms[1]!)}-${ratLatex(terms[0]!)}=${ratLatex(d)}` }, { message: { key: "seq.step.next" }, math: `${ratLatex(terms[4]!)}${d.num < 0 ? "" : "+"}${ratLatex(d)}=${ratLatex(answer)}` }];
          promptBase = "seq.next";
        } else {
          const a = R(rng.int(-30, 30)), d = R(rng.int(3, 19) * rng.sign());
          terms = arith(a, d, 6);
          const gap = rng.int(2, 4);
          answer = terms[gap]!;
          kind = "missing";
          ask = gap + 1;
          shown = terms.map((t, k) => (k === gap ? null : t));
          cands = [cand(add(terms[gap - 1]!, terms[gap + 1]!), "seq-added-neighbours"), cand(add(answer, d), "seq-skipped-term"), cand(sub(terms[gap - 1]!, d), "seq-wrong-direction")];
          steps = [{ message: { key: "seq.step.difference", params: { d: ratText(d) } }, math: `${ratLatex(terms[1]!)}-${intTex(terms[0]!.num)}=${ratLatex(d)}` }, { message: { key: "seq.step.fill" }, math: `${ratLatex(terms[gap - 1]!)}${d.num < 0 ? "" : "+"}${ratLatex(d)}=${ratLatex(answer)}` }];
          promptBase = "seq.missing";
        }
        break;
      }
      case "geometric-decimal": {
        if (rng.chance(0.55)) {
          const a = R(rng.int(1, 12)), r = R(rng.int(2, 5));
          terms = Array.from({ length: 4 }, (_, k) => mul(a, R(r.num ** k)));
          answer = mul(terms[3]!, r);
          if (answer.num > 5000) return null;
          kind = "geometric";
          ask = 5;
          shown = terms;
          cands = [cand(add(terms[3]!, sub(terms[3]!, terms[2]!)), "seq-arith-not-geom"), cand(add(terms[3]!, r), "seq-added-ratio"), cand(mul(answer, r), "seq-skipped-term")];
          steps = [{ message: { key: "seq.step.ratio", params: { r: ratText(r) } }, math: `${ratLatex(terms[1]!)}\\div ${ratLatex(terms[0]!)}=${ratLatex(r)}` }, { message: { key: "seq.step.next-ratio" }, math: `${ratLatex(terms[3]!)}\\cdot ${ratLatex(r)}=${ratLatex(answer)}` }];
          promptBase = "seq.next";
        } else {
          const d = rng.pick([R(1, 4), R(3, 4), R(1, 2), R(3, 2), R(5, 4), R(1, 5), R(2, 5)]);
          const a = decimal(rng, 0, 10, rng.int(0, 2));
          terms = arith(a, d, 5);
          answer = add(terms[4]!, d);
          if (terms.some((t) => decText(t) === null)) return null;
          kind = "decimal-step";
          ask = 6;
          shown = terms;
          cands = [cand(add(terms[4]!, R(1, 10)), "seq-decimal-step"), cand(add(terms[4]!, mul(d, R(2))), "seq-skipped-term"), cand(add(terms[4]!, a), "seq-added-first")];
          steps = [{ message: { key: "seq.step.difference", params: { d: decText(d)! } }, math: `${decLatex(terms[1]!)}-${decLatex(terms[0]!)}=${decLatex(d)}` }, { message: { key: "seq.step.next" }, math: `${decLatex(terms[4]!)}+${decLatex(d)}=${decLatex(answer)}` }];
          promptBase = "seq.next";
          extra.decimals = true;
        }
        break;
      }
      case "nth-term": {
        const a = R(rng.int(-20, 40)), d = R(rng.int(2, 12) * (rng.chance(0.75) ? 1 : -1));
        terms = arith(a, d, 4);
        shown = terms;
        const n = rng.int(15, 60);
        const an = add(a, mul(d, R(n - 1)));
        if (rng.chance(0.6)) {
          kind = "nth-term";
          ask = n;
          answer = an;
          cands = [cand(add(a, mul(d, R(n))), "seq-n-not-n-minus-1"), cand(mul(d, R(n)), "seq-forgot-first"), cand(mul(a, R(n)), "seq-times-first")];
          steps = [{ message: { key: "seq.step.difference", params: { d: ratText(d) } }, math: `${ratLatex(terms[1]!)}-${intTex(a.num)}=${ratLatex(d)}` }, { message: { key: "seq.step.nth", params: { n } }, math: `a_{${n}}=${intTex(a.num)}+(${n}-1)\\cdot ${intTex(d.num)}=${ratLatex(an)}` }];
          promptBase = "seq.nth";
        } else {
          kind = "position";
          ask = n;
          answer = R(n);
          extra.value = an.num;
          cands = [cand(R(n - 1), "seq-n-not-n-minus-1"), cand(R(n + 1), "seq-off-by-one"), cand(div(an, d), "seq-divided-by-difference")];
          steps = [{ message: { key: "seq.step.difference", params: { d: ratText(d) } }, math: `${ratLatex(terms[1]!)}-${intTex(a.num)}=${ratLatex(d)}` }, { message: { key: "seq.step.position", params: { v: sInt(an.num) } }, math: `\\frac{${intTex(an.num)}-${intTex(a.num)}}{${intTex(d.num)}}+1=${n - 1}+1=${n}` }];
          promptBase = "seq.position";
        }
        break;
      }
      default: {
        if (rng.chance(0.5)) {
          // Differences that grow by a constant: a + b·k + c·k(k−1)/2 for k = 0, 1, ...
          const a = rng.int(-10, 20), b = rng.int(1, 8), c = rng.int(1, 4);
          const t = (k: number) => R(a + b * k + (c * k * (k - 1)) / 2);
          terms = Array.from({ length: 5 }, (_, k) => t(k));
          answer = t(5);
          kind = "second-order";
          ask = 6;
          shown = terms;
          const lastDiff = sub(terms[4]!, terms[3]!);
          cands = [cand(add(terms[4]!, lastDiff), "seq-constant-difference"), cand(add(answer, R(c)), "seq-skipped-term"), cand(add(terms[4]!, R(c)), "seq-added-second-difference")];
          const diffs = terms.slice(1).map((x, k) => sub(x, terms[k]!).num);
          steps = [
            { message: { key: "seq.step.differences" }, math: diffs.join(",\\ ") },
            { message: { key: "seq.step.second", params: { c } }, math: `${lastDiff.num}+${c}=${lastDiff.num + c}` },
            { message: { key: "seq.step.next" }, math: `${ratLatex(terms[4]!)}+${lastDiff.num + c}=${ratLatex(answer)}` },
          ];
          promptBase = "seq.next";
        } else {
          const r = rng.pick([R(-2), R(1, 2), R(-1, 2), R(2, 3), R(-3)]);
          const a = R((r.den === 1 ? rng.int(1, 6) : r.den ** 3 * rng.int(1, 3)) * rng.sign());
          terms = Array.from({ length: 4 }, (_, k) => mul(a, R(r.num ** k, r.den ** k)));
          answer = mul(terms[3]!, r);
          if (Math.abs(answer.num) > 3000) return null;
          kind = "geometric-fraction";
          ask = 5;
          shown = terms;
          cands = [cand(add(terms[3]!, sub(terms[3]!, terms[2]!)), "seq-arith-not-geom"), cand(neg(answer), "seq-sign"), cand(div(terms[3]!, r), "seq-divided-by-ratio")];
          steps = [{ message: { key: "seq.step.ratio", params: { r: ratText(r) } }, math: `${ratLatex(terms[1]!)}\\div\\left(${ratLatex(terms[0]!)}\\right)=${ratLatex(r)}` }, { message: { key: "seq.step.next-ratio" }, math: `${ratLatex(terms[3]!)}\\cdot\\left(${ratLatex(r)}\\right)=${ratLatex(answer)}` }];
          promptBase = "seq.next";
        }
      }
    }
    const dec = extra.decimals === true;
    // The answer must not be a number the question already shows (as when 20, 10, 0, −10 continues with −20).
    const visible = shown.filter((x): x is Rational => x !== null).map((x) => ratText(x).replace("−", ""));
    if (visible.includes(ratText(answer).replace("−", ""))) return null;
    return finish(rng, {
      prompt: variant(rng, promptBase, 3, { n: ask, ...(kind === "position" && { v: sInt(extra.value as number) }) }),
      math: dec ? `${shown.map((x) => (x === null ? "\\square" : decLatex(x))).join(",\\ ")},\\ \\ldots` : seqTex(shown),
      // The terms the student sees: a missing term is null, so the answer is not in the question.
      params: { kind, terms: dec ? terms.map(decAscii) : shown.map((x) => (x === null ? null : seqAscii([x])[0]!)), ...(kind !== "position" && { ask }), ...(kind === "missing" && { gap: ask }), ...(kind === "position" && { value: extra.value }) },
      answer,
      fmt: dec ? "dec" : "frac",
      candidates: cands,
      solution: steps,
      hint: `hint.seq.${kind}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.estimation

/** Round a positive rational to the nearest multiple of 10^k (k may be negative); null on a tie, which needs a rule. */
function roundTo(x: Rational, k: number): Rational | null {
  const unit = pow10(k);
  const q = div(x, unit);
  const fl = Math.floor(q.num / q.den);
  const rest = sub(q, R(fl));
  const c = compareRat(rest, R(1, 2));
  if (c === 0) return null;
  return mul(R(c > 0 ? fl + 1 : fl), unit);
}
/** Place of the first significant digit: 487 → 2, 0.0487 → −2. */
const leading = (x: Rational) => Math.floor(Math.log10(x.num / x.den) + 1e-12);
const roundLead = (x: Rational) => roundTo(x, leading(x));
const truncTo = (x: Rational, k: number) => mul(R(Math.floor(div(x, pow10(k)).num / div(x, pow10(k)).den)), pow10(k));

const EST_LEVELS = ["sum-tens", "diff-hundreds", "product-leading", "decimal-whole", "leading-decimal"] as const;

export const estimation = defineExercise({
  id: "decimals.estimation",
  topic: "arithmetic.decimals",
  tags: ["estimation", "rounding", "mental-math", "decimals"],
  curriculum: ["CO.MEN.6.PNS", "CO.MEN.7.PNS", "US.CCSS.4.OA.A.3", "US.CCSS.7.EE.B.3"],
  description:
    "Estimate a result by rounding first, following the rule in the question, and give the estimate (not the exact result). Level 0: a sum of two or three three-digit numbers, each rounded to the nearest ten; level 1: a difference of four-digit numbers, each rounded to the nearest hundred; level 2: a product, each factor rounded to its first digit (487 × 32 ≈ 500 × 30); level 3: a product or a sum of decimals, each rounded to the nearest whole number; level 4: a product or a quotient of small decimals and large numbers, each rounded to one significant digit (0.0487 × 612 ≈ 0.05 × 600). Wrong options give the exact result, round down instead of to the nearest, round only one number, or slip a place value.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind0 = EST_LEVELS[level]!;
    let kind: string = kind0, xs: Rational[], op: "+" | "-" | "*" | "/", rounded: Rational[] | null, truncated: Rational[], rule: string;
    switch (kind0) {
      case "sum-tens": {
        xs = Array.from({ length: rng.int(2, 3) }, () => R(rng.int(101, 999)));
        op = "+";
        rule = "tens";
        rounded = xs.map((x) => roundTo(x, 1)) as Rational[];
        truncated = xs.map((x) => truncTo(x, 1));
        break;
      }
      case "diff-hundreds": {
        const a = rng.int(2000, 9899), b = rng.int(1010, a - 600);
        xs = [R(a), R(b)];
        op = "-";
        rule = "hundreds";
        rounded = xs.map((x) => roundTo(x, 2)) as Rational[];
        truncated = xs.map((x) => truncTo(x, 2));
        break;
      }
      case "product-leading": {
        xs = [R(rng.int(110, 980)), R(rng.int(11, 98))];
        op = "*";
        rule = "leading";
        rounded = xs.map(roundLead) as Rational[];
        truncated = xs.map((x) => truncTo(x, leading(x)));
        break;
      }
      case "decimal-whole": {
        const sum = rng.chance(0.4);
        kind = sum ? "decimal-sum" : "decimal-product";
        xs = sum ? Array.from({ length: 3 }, () => decimal(rng, 1, 60, rng.int(1, 2))) : [decimal(rng, 2, 30, rng.int(1, 2)), decimal(rng, 2, 15, rng.int(1, 2))];
        op = sum ? "+" : "*";
        rule = "whole";
        rounded = xs.map((x) => roundTo(x, 0)) as Rational[];
        truncated = xs.map((x) => truncTo(x, 0));
        break;
      }
      default: {
        const q = rng.chance(0.45);
        kind = q ? "lead-quotient" : "lead-product";
        const small = decimal(rng, 0, 1, rng.int(3, 4));
        const big = R(rng.int(110, 9800));
        if (compareRat(small, R(1, 100)) < 0) return null;
        xs = q ? [big, small] : [small, big];
        op = q ? "/" : "*";
        rule = "leading";
        rounded = xs.map(roundLead) as Rational[];
        truncated = xs.map((x) => truncTo(x, leading(x)));
      }
    }
    if (rounded.some((r) => r === null)) return null;
    const rs = rounded as Rational[];
    // Every number must really change when rounded, and rounding must matter for the result.
    if (rs.some((r, i) => eq(r, xs[i]!))) return null;
    const combine = (vs: Rational[]) => (op === "+" ? vs.reduce(add) : op === "-" ? sub(vs[0]!, vs[1]!) : op === "*" ? mul(vs[0]!, vs[1]!) : div(vs[0]!, vs[1]!));
    const answer = combine(rs);
    const exact = combine(xs);
    if (decText(answer) === null || answer.num <= 0) return null;
    const half = rs.map((r, i) => (i === 0 ? r : xs[i]!));
    const cands: Cand[] = [cand(combine(truncated), "est-rounded-down"), cand(combine(half), "est-one-number"), cand(mul(answer, R(10)), "est-place-value"), cand(div(answer, R(10)), "est-place-value")];
    if (decText(exact) !== null && placesOf(exact) <= 6) cands.push(cand(exact, "est-exact"));
    const sym = { "+": "+", "-": "-", "*": "\\times", "/": "\\div" }[op];
    const tex = (vs: Rational[]) => vs.map((v) => decLatex(v)).join(sym);
    return finish(rng, {
      prompt: variant(rng, `est.prompt.${rule}`, 3),
      math: tex(xs),
      params: { kind, rule, op, numbers: xs.map(decAscii) },
      answer,
      fmt: "dec",
      candidates: cands,
      pick: { keep: (r) => r.num > 0 && decText(r) !== null && placesOf(r) <= 6 },
      solution: [
        { message: { key: `est.step.${rule}` }, math: xs.map((x, i) => `${decLatex(x)}\\approx ${decLatex(rs[i]!)}`).join(",\\quad ") },
        { message: { key: "est.step.compute" }, math: `${tex(rs)}=${decLatex(answer)}` },
      ],
      hint: `hint.est.${rule}`,
      minModelled: 2,
    });
  },
});

export const numbersExtra = [integerWordProblems, rationalOrder, rationalNumberLine, scientificNotation, sequences, estimation];
