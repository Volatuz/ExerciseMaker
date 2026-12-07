/**
 * One-step equations, rule of three (direct, inverse, compound) and length conversions (metric and imperial).
 */
import { defineExercise, OPEN_FIRST, rational, STANDARD_FORMATS } from "@exammaker/core";
import type { InstanceBody, Rational, Rng, SolutionStep } from "@exammaker/core";
import { type Cand, type Fmt, R, atLevel, cand, decAscii, decLatex, decText, decimalIn, draw, finish, fracAscii, keepPlaces, nearby, placesOf, show, showLatex, variant } from "@exammaker/kit-math/kit";

const { add, sub, mul, div, neg } = rational;

const VARIABLES = ["x", "y", "z", "m", "n", "a"];
const terminating = (r: Rational) => decText(r) !== null && (decText(r)!.split(".")[1]?.length ?? 0) <= 4;
const dl = (r: Rational) => decLatex(r) as string;
const dt = (r: Rational) => decText(r) as string;

// ---------------------------------------------------------------------------------------------
// algebra.one-step-equations

type EqKind = "add" | "sub" | "mul" | "div";

export const oneStepEquations = defineExercise({
  id: "algebra.one-step-equations",
  topic: "algebra.equations",
  tags: ["equations", "inverse-operations", "one-step"],
  curriculum: ["US.CCSS.6.EE.B.7"],
  description:
    "One-step equations x + a = b, x − a = b, a·x = b and x/a = b. Level 0: whole numbers; level 1: integers; level 2: decimals and fractions.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let kind = rng.pick<EqKind>(["add", "sub", "mul", "div"]);
    const v = rng.pick(VARIABLES);
    let a: Rational, x: Rational, fmt: Fmt = "frac";
    if (level === 0) {
      a = R(rng.int(2, 15));
      x = R(rng.int(1, 20));
    } else if (level === 1) {
      a = R(rng.int(2, 15) * rng.sign());
      x = R(rng.int(-20, 20));
    } else if (rng.chance(0.5)) {
      fmt = "dec";
      a = kind === "mul" || kind === "div" ? R(rng.int(2, 9) * rng.sign() * 5, 10) : R(rng.int(1, 99) * rng.sign(), rng.pick([10, 100]));
      x = R(rng.int(-80, 80), rng.pick([10, 4]));
    } else {
      a = kind === "mul" ? R(rng.int(1, 6) * rng.sign(), rng.int(2, 7)) : kind === "div" ? R(rng.int(2, 9)) : R(rng.int(1, 9) * rng.sign(), rng.int(2, 9));
      x = R(rng.int(-15, 15), kind === "add" || kind === "sub" ? rng.int(2, 9) : kind === "div" ? rng.int(2, 5) : 1);
    }
    if (x.num === 0 || a.num === 0 || (a.den === 1 && Math.abs(a.num) === 1)) return null;
    // x + (−5) is shown as x − 5, so keep the kind true to what the student sees.
    if ((kind === "add" || kind === "sub") && a.num < 0) {
      kind = kind === "add" ? "sub" : "add";
      a = neg(a);
    }
    if (kind === "div" && level < 2) x = mul(x, a); // whole-number quotient
    const b = kind === "add" ? add(x, a) : kind === "sub" ? sub(x, a) : kind === "mul" ? mul(a, x) : div(x, a);
    if (fmt === "dec" && (!terminating(b) || !terminating(x) || !terminating(a))) return null;
    if (level === 0 && b.num <= 0) return null;
    const N = (r: Rational) => (fmt === "dec" ? dl(r) : showLatex(r, "frac")!);
    const P = (r: Rational) => (r.num < 0 ? `\\left(${N(r)}\\right)` : N(r));
    const tex =
      kind === "add"
        ? `${v}+${N(a)}=${N(b)}`
        : kind === "sub"
          ? `${v}-${N(a)}=${N(b)}`
          : kind === "mul"
            ? `${a.den === 1 ? (a.num === -1 ? "-" : N(a)) : P(a)}${v}=${N(b)}`
            : `\\frac{${v}}{${N(a)}}=${N(b)}`;
    const inverse = kind === "add" ? "sub" : kind === "sub" ? "add" : kind === "mul" ? "div" : "mul";
    const wrongInverse = kind === "add" ? add(b, a) : kind === "sub" ? sub(b, a) : kind === "mul" ? mul(b, a) : div(b, a);
    const asc = (r: Rational) => (fmt === "dec" ? decAscii(r) : fracAscii(r));
    return finish(rng, {
      // Prompt 5 says "the integer": only for levels whose answers are integers.
      prompt: { key: `linear.prompt.${level < 2 ? rng.int(1, 6) : rng.pick([1, 2, 3, 4, 6])}`, params: { v } },
      math: tex,
      params: { kind, a: asc(a), b: asc(b) },
      answer: x,
      fmt,
      candidates: [
        cand(wrongInverse, "wrong-inverse-operation"),
        cand(neg(x), "sign-error"),
        ...(kind === "mul" || kind === "div" ? [cand(sub(b, a), "wrong-inverse-operation")] : []),
        ...(kind === "mul" ? [cand(div(a, b.num === 0 ? R(1) : b), "eq-divided-wrong-way")] : []),
      ],
      pick: fmt === "dec" ? { keep: terminating } : {},
      solution: [
        { message: { key: `eq1.step.${inverse}`, params: { v } }, math: `${v}=${N(b)}${inverse === "sub" ? "-" : inverse === "add" ? "+" : inverse === "mul" ? "\\times " : "\\div "}${P(a)}` },
        { message: { key: "linear.step.check", params: { v, value: show(x, fmt)! } }, math: `${v}=${N(x)}` },
      ],
      hint: "hint.linear.general",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// Rule of three

/** Scale a draw so the answer is a whole number (levels 0, 1) or a decimal with at most two places (level 2). */
function okAnswer(r: Rational, level: number) {
  if (r.num <= 0) return false;
  if (level < 2) return r.den === 1;
  return r.den !== 1 && terminating(r) && (decText(r)!.split(".")[1]?.length ?? 0) <= 2;
}

/**
 * Levels 3 and 4 of the direct and inverse rule of three: every given quantity is a decimal, in contexts where
 * decimals are natural (maps, fuel, solutions, springs; speed, rectangles, gases). Rows 0 to 2 are unused.
 */
const R3_DIRECT = [null, null, null, { a: { lo: 1, hi: 10, places: 1 }, u: { lo: 0.5, hi: 30, places: 2 }, c: { lo: 1, hi: 20, places: [1, 2] }, max: 3 },
  { a: { lo: 0.5, hi: 10, places: 2 }, u: { lo: 0.2, hi: 30, places: [2, 3] }, c: { lo: 0.5, hi: 20, places: [2, 3] }, max: 6 }] as const;
const R3_INVERSE = [null, null, null, { a: { lo: 1, hi: 20, places: 1 }, x: { lo: 1, hi: 30, places: [1, 3] }, c: { lo: 1, hi: 20, places: 1 }, max: 3 },
  { a: { lo: 1, hi: 20, places: 2 }, x: { lo: 0.5, hi: 30, places: [2, 4] }, c: { lo: 1, hi: 20, places: 2 }, max: 4 }] as const;

function directDecimal(rng: Rng, level: number): InstanceBody | null {
  const row = atLevel(R3_DIRECT, level)!;
  const a = decimalIn(rng, row.a), u = decimalIn(rng, row.u), c = decimalIn(rng, row.c);
  if (a.num === c.num && a.den === c.den) return null;
  const b = mul(a, u), value = mul(c, u);
  // The answer must need the level's precision some of the time, and never more than it allows.
  if (placesOf(b) > row.max || placesOf(value) > row.max || placesOf(value) < 2) return null;
  if ([a, b, c].some((r) => dt(r).includes(dt(value)))) return null; // the answer must not be read off the question
  return finish(rng, {
    prompt: variant(rng, "rule3.direct.dec.prompt", 4, { a: dt(a), b: dt(b), c: dt(c) }),
    params: { kind: "direct", a: decAscii(a), b: decAscii(b), c: decAscii(c) },
    answer: value,
    fmt: "dec",
    candidates: [cand(div(mul(a, b), c), "rule3-inverse-instead"), cand(add(b, sub(c, a)), "rule3-additive"), cand(div(mul(a, c), b), "rule3-swapped"), cand(mul(value, R(10)), "dec-place-value"), cand(mul(value, R(1, 10)), "dec-place-value")],
    pick: { keep: (r) => r.num > 0 && keepPlaces(row.max + 1).keep!(r) },
    solution: [
      { message: { key: "rule3.step.direct" } },
      { message: { key: "rule3.step.cross" }, math: `x=\\frac{${dl(b)}\\times ${dl(c)}}{${dl(a)}}=${dl(value)}` },
    ],
    hint: "hint.rule3.direct",
  });
}

const gcd = (m: number, n: number): number => (n === 0 ? m : gcd(n, m % n));

function inverseDecimal(rng: Rng, level: number): InstanceBody | null {
  const row = atLevel(R3_INVERSE, level)!;
  // Draw a, c and the answer x, then the given value b = c·x / a. For b to terminate, x's digits must be a
  // multiple of the part of a's numerator (other than 2s and 5s) that c does not cancel.
  const a = decimalIn(rng, row.a), c = decimalIn(rng, row.c);
  if (a.num === c.num && a.den === c.den) return null;
  let odd = a.num;
  while (odd % 2 === 0) odd /= 2;
  while (odd % 5 === 0) odd /= 5;
  const g = odd / gcd(odd, c.num);
  const scale = 10 ** draw(rng, row.x.places);
  const tLo = Math.max(1, Math.ceil((row.x.lo * scale) / g)), tHi = Math.floor((row.x.hi * scale - 1) / g);
  if (tHi < tLo) return null;
  const t = rng.int(tLo, tHi);
  const x = R(g * t, scale);
  const b = div(mul(c, x), a);
  if (decText(b) === null || placesOf(b) > row.max || placesOf(x) < 2) return null;
  if (b.num * 10 < b.den || b.num > 200 * b.den) return null;
  if ([a, b, c].some((r) => dt(r).includes(dt(x)))) return null; // the answer must not be read off the question
  const k = mul(a, b);
  return finish(rng, {
    prompt: variant(rng, "rule3.inverse.dec.prompt", 3, { a: dt(a), b: dt(b), c: dt(c) }),
    params: { kind: "inverse", a: decAscii(a), b: decAscii(b), c: decAscii(c) },
    answer: x,
    fmt: "dec",
    candidates: [cand(div(mul(b, c), a), "rule3-direct-instead"), cand(sub(b, sub(c, a)), "rule3-additive"), cand(div(mul(a, c), b), "rule3-swapped"), cand(mul(x, R(10)), "dec-place-value"), cand(mul(x, R(1, 10)), "dec-place-value")],
    pick: { keep: (r) => r.num > 0 && keepPlaces(row.max + 1).keep!(r) },
    solution: [
      { message: { key: "rule3.step.inverse" } },
      { message: { key: "rule3.step.product" }, math: `${dl(a)}\\times ${dl(b)}=${dl(c)}\\times x\\Rightarrow x=\\frac{${dl(k)}}{${dl(c)}}=${dl(x)}` },
    ],
    hint: "hint.rule3.inverse",
  });
}

export const ruleOfThreeDirect = defineExercise({
  id: "proportionality.direct",
  topic: "proportionality.rule-of-three",
  tags: ["proportionality", "rule-of-three", "direct-proportion", "word-problems"],
  curriculum: ["US.CCSS.7.RP.A.2", "US.CCSS.6.RP.A.3"],
  description:
    "Direct rule of three. Level 0: the new quantity is a multiple of the given one; level 1: any whole-number case; level 2: answers with decimals; level 3: decimal data, answers to thousandths; level 4: data with hundredths and thousandths, answers to millionths.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    if (level >= 3) return directDecimal(rng, level);
    const a = rng.int(2, 12);
    const c = level === 0 ? a * rng.int(2, 6) : rng.int(2, 30);
    const u = level === 2 ? R(rng.int(11, 250), 10) : R(rng.int(2, 25));
    const b = mul(R(a), u);
    if (c === a) return null;
    const value = mul(R(c), u);
    if (!okAnswer(value, level)) return null;
    const fmt: Fmt = level === 2 ? "dec" : "frac";
    return finish(rng, {
      prompt: variant(rng, "rule3.direct.prompt", 4, { a, b: dt(b), c }),
      params: { kind: "direct", a, b: decAscii(b), c },
      answer: value,
      fmt,
      candidates: [cand(div(mul(R(a), b), R(c)), "rule3-inverse-instead"), cand(add(b, R(c - a)), "rule3-additive"), cand(div(R(a * c), b), "rule3-swapped")],
      pick: { keep: (r) => r.num > 0 && (fmt === "frac" ? r.den === 1 : terminating(r)) },
      solution: [
        { message: { key: "rule3.step.direct" } },
        { message: { key: "rule3.step.cross" }, math: `x=\\frac{${dl(b)}\\times ${c}}{${a}}=${showLatex(value, fmt)}` },
      ],
      hint: "hint.rule3.direct",
    });
  },
});

export const ruleOfThreeInverse = defineExercise({
  id: "proportionality.inverse",
  topic: "proportionality.rule-of-three",
  tags: ["proportionality", "rule-of-three", "inverse-proportion", "word-problems"],
  curriculum: ["US.CCSS.HSA-CED.A.2"],
  description:
    "Inverse rule of three (more of one quantity, less of the other). Level 0: one quantity is a multiple of the other; level 1: any whole-number case; level 2: answers with decimals; level 3: decimal data, answers to thousandths; level 4: data with hundredths, answers to ten-thousandths.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    if (level >= 3) return inverseDecimal(rng, level);
    const a = rng.int(2, 12), b = rng.int(2, 30);
    const k = a * b;
    const options = [2, 3, 4, 6].map((f) => (rng.chance(0.5) ? a * f : a / f)).filter((x) => Number.isInteger(x) && x > 1);
    if (level === 0 && options.length === 0) return null;
    const c = level === 0 ? rng.pick(options) : rng.int(2, 24);
    if (c === a) return null;
    const value = R(k, c);
    if (!okAnswer(value, level)) return null;
    const fmt: Fmt = level === 2 ? "dec" : "frac";
    return finish(rng, {
      prompt: variant(rng, "rule3.inverse.prompt", 4, { a, b, c }),
      params: { kind: "inverse", a, b, c },
      answer: value,
      fmt,
      candidates: [cand(R(b * c, a), "rule3-direct-instead"), cand(R(b - (c - a)), "rule3-additive"), cand(R(a * c, b), "rule3-swapped")],
      pick: { keep: (r) => r.num > 0 && (fmt === "frac" ? r.den === 1 : terminating(r)) },
      solution: [
        { message: { key: "rule3.step.inverse" } },
        { message: { key: "rule3.step.product" }, math: `${a}\\times ${b}=${c}\\times x\\Rightarrow x=\\frac{${k}}{${c}}=${showLatex(value, fmt)}` },
      ],
      hint: "hint.rule3.inverse",
    });
  },
});

export const ruleOfThreeCompound = defineExercise({
  id: "proportionality.compound",
  topic: "proportionality.rule-of-three",
  tags: ["proportionality", "rule-of-three", "compound", "word-problems"],
  curriculum: ["US.CCSS.7.RP.A.2"],
  description:
    "Compound rule of three with three quantities. Level 0: both relations direct; level 1: one direct and one inverse; level 2: both inverse.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = level === 0 ? "direct-direct" : level === 1 ? "direct-inverse" : "inverse-inverse";
    const r = rng.int(2, 9);
    let p: Record<string, number>, value: number, wrong: Cand[], math: string;
    if (kind === "direct-direct") {
      // metres = r · workers · days; ask metres for (w2, d2)
      const w1 = rng.int(2, 9), d1 = rng.int(2, 9), w2 = rng.int(2, 12), d2 = rng.int(2, 12);
      if (w1 === w2 || d1 === d2) return null;
      const m1 = r * w1 * d1;
      value = r * w2 * d2;
      p = { w1, d1, m1, w2, d2 };
      wrong = [cand(R(m1 * w1 * d2, w2 * d1), "rule3-mixed-relations"), cand(R(m1 * w2, w1), "rule3-ignored-magnitude"), cand(R(m1 * d2, d1), "rule3-ignored-magnitude")];
      math = `x=${m1}\\times\\frac{${w2}}{${w1}}\\times\\frac{${d2}}{${d1}}=${value}`;
    } else if (kind === "direct-inverse") {
      // days = metres / (r · workers); ask days for (w2, m2)
      const w1 = rng.int(2, 9), d1 = rng.int(2, 12), w2 = rng.int(2, 12), d2 = rng.int(2, 12);
      if (w1 === w2) return null;
      const m1 = r * w1 * d1, m2 = r * w2 * d2;
      value = d2;
      p = { w1, d1, m1, w2, m2 };
      wrong = [cand(R(d1 * m2 * w2, m1 * w1), "rule3-all-direct"), cand(R(d1 * m1 * w1, m2 * w2), "rule3-all-inverse"), cand(R(d1 * m2, m1), "rule3-ignored-magnitude")];
      math = `x=${d1}\\times\\frac{${m2}}{${m1}}\\times\\frac{${w1}}{${w2}}=${value}`;
    } else {
      // days = K / (workers · hours)
      const w1 = rng.int(2, 12), h1 = rng.int(4, 10), d1 = rng.int(2, 20);
      const K = w1 * h1 * d1;
      const w2 = rng.int(2, 16), h2 = rng.int(4, 10);
      if (K % (w2 * h2) !== 0 || w1 === w2 || h1 === h2) return null;
      value = K / (w2 * h2);
      p = { w1, h1, d1, w2, h2 };
      wrong = [cand(R(d1 * w2 * h2, w1 * h1), "rule3-all-direct"), cand(R(d1 * w1 * h2, w2 * h1), "rule3-mixed-relations"), cand(R(d1 * w1, w2), "rule3-ignored-magnitude")];
      math = `x=${d1}\\times\\frac{${w1}}{${w2}}\\times\\frac{${h1}}{${h2}}=${value}`;
    }
    return finish(rng, {
      prompt: variant(rng, `rule3.compound.prompt.${kind}`, 3, p),
      params: { kind, ...p },
      answer: R(value),
      fmt: "frac",
      candidates: wrong,
      pick: { keep: (x) => x.num > 0 && x.den === 1 },
      solution: [
        { message: { key: `rule3.step.compound.${kind}` } },
        { message: { key: "rule3.step.compound.multiply" }, math },
      ],
      hint: "hint.rule3.compound",
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// measurement.metric-length

const METRIC = ["km", "hm", "dam", "m", "dm", "cm", "mm"];
const metricExp = (u: string) => 3 - METRIC.indexOf(u); // km = 10^3 m ... mm = 10^-3 m
const pow10 = (k: number) => (k >= 0 ? R(10 ** k) : R(1, 10 ** -k));

/** Up to millionths, below ten million: the size of answers at levels 3 and 4. */
const fineLength = (r: Rational) => decText(r) !== null && placesOf(r) <= 7 && Math.abs(r.num) < 1e7 * r.den;

/** Level 3: convert across four to six steps (km to mm, mm to km): answers from millions down to ten-millionths. */
function farConvert(rng: Rng): InstanceBody | null {
  const from = rng.pick(METRIC), to = rng.pick(METRIC);
  const k = metricExp(from) - metricExp(to);
  if (Math.abs(k) < 4) return null;
  const x = R(rng.int(11, 9999), rng.pick([10, 100, 1000]));
  const value = mul(x, pow10(k));
  if (!fineLength(value)) return null;
  return finish(rng, {
    prompt: variant(rng, "measure.metric.prompt", 3, { x: dt(x), from, to }),
    params: { kind: "convert", x: decAscii(x), from, to },
    answer: value,
    fmt: "dec",
    candidates: [cand(mul(x, pow10(-k)), "measure-wrong-direction"), cand(mul(x, pow10(k + Math.sign(k))), "measure-step-off"), cand(mul(x, pow10(k - Math.sign(k))), "measure-step-off"), cand(mul(x, pow10(k - 2 * Math.sign(k))), "measure-step-off")],
    pick: keepPlaces(8),
    solution: [{ message: { key: k > 0 ? "measure.step.smaller" : "measure.step.larger", params: { from, to, f: dt(pow10(Math.abs(k))) } }, math: `${dl(x)}\\,\\text{${from}}=${dl(value)}\\,\\text{${to}}` }],
    hint: "hint.measure.metric",
  });
}

/** Level 4: three lengths in three different units, added in a fourth (or one of theirs): every term needs its own conversion. */
function sumThree(rng: Rng): InstanceBody | null {
  const units = rng.shuffle(METRIC).slice(0, 3).sort((a, b) => metricExp(b) - metricExp(a));
  const to = rng.pick(METRIC);
  const xs = [R(rng.int(2, 99), rng.pick([1, 10])), R(rng.int(5, 999)), R(rng.int(5, 999), rng.pick([1, 10]))];
  const conv = (x: Rational, u: string, t: string) => mul(x, pow10(metricExp(u) - metricExp(t)));
  const vs = xs.map((x, i) => conv(x, units[i]!, to));
  const value = vs.reduce((a, v) => add(a, v), R(0));
  if (!fineLength(value) || placesOf(value) < 2) return null;
  const sum = (ys: Rational[]) => ys.reduce((a, v) => add(a, v), R(0));
  const j = rng.int(0, 2); // the term a typical slip gets wrong
  const swap = (v: Rational) => vs.map((w, i) => (i === j ? v : w));
  const wrongWay = mul(xs[j]!, pow10(metricExp(to) - metricExp(units[j]!)));
  const u = units as [string, string, string];
  return finish(rng, {
    prompt: variant(rng, "measure.metric.prompt.sum3", 3, { x1: dt(xs[0]!), u1: u[0], x2: dt(xs[1]!), u2: u[1], x3: dt(xs[2]!), u3: u[2], to }),
    params: { kind: "sum3", x1: decAscii(xs[0]!), u1: u[0], x2: decAscii(xs[1]!), u2: u[1], x3: decAscii(xs[2]!), u3: u[2], to },
    answer: value,
    fmt: "dec",
    candidates: [cand(sum(xs), "measure-no-convert"), cand(sum(swap(mul(vs[j]!, R(10)))), "measure-step-off"), cand(sum(swap(rational.div(vs[j]!, R(10)))), "measure-step-off"), cand(sum(swap(wrongWay)), "measure-wrong-direction")],
    pick: keepPlaces(8),
    solution: [
      { message: { key: "measure.step.same-unit3", params: { to } }, math: xs.map((x, i) => `${dl(x)}\\,\\text{${u[i]}}=${dl(vs[i]!)}\\,\\text{${to}}`).join(",\\quad ") },
      { message: { key: "measure.step.add" }, math: `${vs.map(dl).join("+")}=${dl(value)}\\,\\text{${to}}` },
    ],
    hint: "hint.measure.metric",
  });
}

export const metricLength = defineExercise({
  id: "measurement.metric-length",
  topic: "measurement.length",
  tags: ["measurement", "length", "metric", "unit-conversion"],
  curriculum: ["US.CCSS.5.MD.A.1"],
  description:
    "Convert lengths between metric units (km, hm, dam, m, dm, cm, mm). Level 0: common pairs and whole numbers; level 1: any pair up to three steps apart, with decimals; level 2: add two lengths in different units; level 3: four to six steps apart (km to mm), answers down to ten-millionths; level 4: add three lengths in three different units.",
  levels: 5,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    if (level === 3) return farConvert(rng);
    if (level === 4) return sumThree(rng);
    const pairs = [["km", "m"], ["m", "cm"], ["m", "mm"], ["cm", "mm"], ["m", "km"], ["cm", "m"]];
    let from: string, to: string;
    if (level === 0) [from, to] = rng.pick(pairs) as [string, string];
    else {
      from = rng.pick(METRIC);
      to = rng.pick(METRIC);
      if (from === to || Math.abs(metricExp(from) - metricExp(to)) > 3) return null;
    }
    const x = level === 0 ? R(rng.int(2, 99)) : R(rng.int(11, 999), rng.pick([1, 10, 100]));
    const k = metricExp(from) - metricExp(to); // multiply by 10^k
    if (level < 2) {
      const value = mul(x, pow10(k));
      if (!terminating(value) || value.num >= 100000 * value.den) return null;
      return finish(rng, {
        prompt: variant(rng, "measure.metric.prompt", 3, { x: dt(x), from, to }),
        params: { kind: "convert", x: decAscii(x), from, to },
        answer: value,
        fmt: "dec",
        candidates: [cand(mul(x, pow10(-k)), "measure-wrong-direction"), cand(mul(x, pow10(k + Math.sign(k))), "measure-step-off"), cand(mul(x, pow10(k - Math.sign(k))), "measure-step-off")],
        pick: { keep: terminating },
        solution: [{ message: { key: k > 0 ? "measure.step.smaller" : "measure.step.larger", params: { from, to, f: dt(pow10(Math.abs(k))) } }, math: `${dl(x)}\\,\\text{${from}}=${dl(value)}\\,\\text{${to}}` }],
        hint: "hint.measure.metric",
      });
    }
    // level 2: x from + y unit2 = ? to
    const [u1, u2] = rng.pick([["km", "m"], ["m", "cm"], ["m", "mm"], ["cm", "mm"], ["km", "hm"]]) as [string, string];
    to = rng.pick([u1, u2]);
    const x1 = R(rng.int(2, 40), rng.pick([1, 10])), x2 = R(rng.int(5, 900));
    const v1 = mul(x1, pow10(metricExp(u1) - metricExp(to))), v2 = mul(x2, pow10(metricExp(u2) - metricExp(to)));
    const value = add(v1, v2);
    if (!terminating(value)) return null;
    const naive = add(x1, x2);
    const stepOff = to === u2 ? add(mul(v1, R(10)), v2) : add(v1, mul(v2, R(10)));
    return finish(rng, {
      prompt: variant(rng, "measure.metric.prompt.sum", 3, { x1: dt(x1), u1, x2: dt(x2), u2, to }),
      params: { kind: "sum", x1: decAscii(x1), u1, x2: decAscii(x2), u2, to },
      answer: value,
      fmt: "dec",
      candidates: [cand(naive, "measure-no-convert"), cand(stepOff, "measure-step-off"), cand(to === u1 ? add(v1, mul(x2, pow10(metricExp(to) - metricExp(u2)))) : add(mul(x1, pow10(metricExp(to) - metricExp(u1))), v2), "measure-wrong-direction")],
      pick: { keep: terminating },
      solution: [
        { message: { key: "measure.step.same-unit", params: { to } }, math: `${dl(x1)}\\,\\text{${u1}}=${dl(v1)}\\,\\text{${to}},\\quad ${dl(x2)}\\,\\text{${u2}}=${dl(v2)}\\,\\text{${to}}` },
        { message: { key: "measure.step.add" }, math: `${dl(v1)}+${dl(v2)}=${dl(value)}\\,\\text{${to}}` },
      ],
      hint: "hint.measure.metric",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// measurement.imperial-length

/** Exact factors: inches per unit. 1 in = 2.54 cm exactly. */
const IN: Record<string, Rational> = { in: R(1), ft: R(12), yd: R(36), cm: R(50, 127), m: R(5000, 127) };

export const imperialLength = defineExercise({
  id: "measurement.imperial-length",
  topic: "measurement.length",
  tags: ["measurement", "length", "imperial", "unit-conversion"],
  curriculum: ["US.CCSS.5.MD.A.1"],
  description:
    "Convert between inches, feet, yards and metric units with the given factors. Level 0: from the larger unit to the smaller (multiply); level 1: the other way (divide); level 2: feet and inches together into centimetres.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const conv = (x: Rational, from: string, to: string) => div(mul(x, IN[from]!), IN[to]!);
    if (level < 2) {
      const [big, small] = rng.pick([["ft", "in"], ["yd", "ft"], ["in", "cm"], ["yd", "m"], ["ft", "cm"]]) as [string, string];
      const factor = `${big}_${small}`; // selects the conversion factor shown in the prompt
      const f = conv(R(1), big, small);
      let from: string, to: string, x: Rational;
      if (level === 0) {
        from = big;
        to = small;
        x = R(rng.int(2, 30), rng.pick([1, 1, 2]));
      } else {
        from = small;
        to = big;
        // pick the answer first so it is a short decimal
        const ans = R(rng.int(2, 60), rng.pick([1, 2, 4]));
        x = mul(ans, f);
      }
      const value = conv(x, from, to);
      if (!terminating(x) || !terminating(value) || x.num < 2 * x.den) return null;
      const fWrong = from === "ft" || to === "ft" ? (from === "in" || to === "in" ? R(10) : R(1)) : null;
      return finish(rng, {
        prompt: variant(rng, "measure.imperial.prompt", 3, { x: dt(x), from, to, factor }),
        params: { kind: "convert", x: decAscii(x), from, to },
        answer: value,
        fmt: "dec",
        candidates: [
          cand(level === 0 ? div(x, f) : mul(x, f), "measure-wrong-direction"),
          ...(fWrong && !rational.eq(fWrong, R(1)) ? [cand(level === 0 ? mul(x, fWrong) : div(x, fWrong), "measure-wrong-factor")] : []),
          cand(level === 0 ? add(x, f) : sub(x, f), "measure-added-factor"),
        ],
        fallbacks: nearby(value, value.den === 1 ? "frac" : "dec"),
        pick: { keep: (r) => r.num > 0 && terminating(r) },
        solution: [{ message: { key: level === 0 ? "measure.imperial.step.multiply" : "measure.imperial.step.divide", params: { factor } }, math: `${dl(x)}${level === 0 ? "\\times " : "\\div "}${dl(f)}=${dl(value)}` }],
        hint: "hint.measure.imperial",
      });
    }
    const ft = rng.int(2, 7), inch = rng.int(1, 11);
    const totalIn = ft * 12 + inch;
    const value = mul(R(totalIn), R(254, 100));
    return finish(rng, {
      prompt: variant(rng, "measure.imperial.prompt.feet-inches", 3, { ft, inch }),
      params: { kind: "feet-inches", ft, inch },
      answer: value,
      fmt: "dec",
      candidates: [cand(mul(R(ft * 10 + inch), R(254, 100)), "measure-wrong-factor"), cand(add(mul(R(ft), R(3048, 100)), R(inch)), "measure-partial"), cand(R(totalIn), "measure-no-convert")],
      pick: { keep: (r) => r.num > 0 && terminating(r) },
      solution: [
        { message: { key: "measure.imperial.step.to-inches" }, math: `${ft}\\times 12+${inch}=${totalIn}\\,\\text{in}` },
        { message: { key: "measure.imperial.step.multiply", params: { factor: "in_cm" } }, math: `${totalIn}\\times 2.54=${dl(value)}\\,\\text{cm}` },
      ],
      hint: "hint.measure.imperial",
    });
  },
});

export const proportionMeasure = [oneStepEquations, ruleOfThreeDirect, ruleOfThreeInverse, ruleOfThreeCompound, metricLength, imperialLength];

