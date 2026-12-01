/**
 * Decimal numbers: conversion to and from fractions, place value, comparing, rounding and truncating, the four
 * operations, multiplying and dividing by powers of ten, and unit prices. Answers are terminating decimals.
 */
import { defineExercise, rat, ratLatex, rational, STANDARD_FORMATS } from "@exammaker/core";
import type { InstanceBody, Rational, Rng, SolutionStep } from "@exammaker/core";
import { type Cand, R, cand, decAscii, decLatex, decTex, decText, finish, gcd, orderBody, orderSteps, show, variant } from "./kit.js";

const { add, sub, mul, div, eq, neg } = rational;

const CALC = (rng: Rng) => variant(rng, "calc.prompt", 4);
const P10 = (k: number) => 10 ** k;
/** Random decimal with exactly `places` decimal places (last digit non-zero) and absolute value in [lo, hi). */
function decimal(rng: Rng, lo: number, hi: number, places: number): Rational {
  for (;;) {
    const n = rng.int(lo * P10(places), hi * P10(places) - 1);
    if (places === 0 || n % 10 !== 0) return R(n, P10(places));
  }
}
const placesOf = (r: Rational) => (decText(r) ?? "").split(".")[1]?.length ?? 0;
const dt = (r: Rational) => decText(r) as string;
const dl = (r: Rational) => decLatex(r) as string;
const keepDec = { keep: (r: Rational) => decText(r) !== null && placesOf(r) <= 6 };
const shift = (r: Rational, k: number) => (k >= 0 ? mul(r, R(P10(k))) : div(r, R(P10(-k))));

// ---------------------------------------------------------------------------------------------
// decimals.fraction-to-decimal

const DENS: Record<number, number[]> = { 0: [2, 4, 5, 10, 100], 1: [8, 20, 25, 40, 50], 2: [8, 16, 40, 80, 125, 200, 250] };

/** A fraction of the level's kind, as in fraction-to-decimal: n/d in lowest terms, maybe negative at level 2. */
function f2dFraction(rng: Rng, level: number): Rational | null {
  const d = rng.pick(DENS[level]!);
  const n = level === 0 ? rng.int(1, d - 1) : rng.int(1, 2 * d);
  if (gcd(n, d) !== 1) return null;
  return R(level === 2 && rng.chance(0.4) ? -n : n, d);
}

/**
 * Match format: four fractions with different decimals on the left, their decimals shuffled on the right, plus
 * one decoy decimal: what a typical mistake (reading the digits side by side) makes of one of the fractions.
 */
function matchFractionsToDecimals(rng: Rng, level: number): InstanceBody | null {
  const fs: Rational[] = [];
  for (let t = 0; t < 40 && fs.length < 4; t++) {
    const f = f2dFraction(rng, level);
    if (f && !fs.some((g) => eq(g, f)) && placesOf(f) <= 4) fs.push(f);
  }
  if (fs.length < 4) return null;
  const victim = rng.pick(fs);
  const decoy = rat(Math.sign(victim.num) * Number(`${Math.abs(victim.num)}${victim.den}`), P10(String(victim.den).length));
  if (fs.some((f) => eq(f, decoy)) || decText(decoy) === null) return null;
  const right = rng.shuffle([...fs, decoy]);
  const pairs = fs.map((f) => right.findIndex((r) => eq(r, f)));
  if (pairs.every((p, i) => p === i)) return null;
  return {
    prompt: variant(rng, "dec.f2d.match.prompt", 3),
    params: { kind: "match", fractions: fs.map((f) => `${f.num}/${f.den}`), decimals: right.map(decAscii) },
    answer: {
      kind: "match",
      left: fs.map((f) => ({ display: show(f, "frac")!, math: ratLatex(f) })),
      right: right.map((r) => ({ display: dt(r), math: dl(r) })),
      pairs,
    },
    distractors: [],
    hints: { general: { key: "hint.dec.f2d" } },
    solution: [
      { message: { key: "dec.f2d.match.step.divide" } },
      ...fs.map((f) => ({ message: { key: "dec.f2d.match.step.pair" }, math: `${ratLatex(f)}=${dl(f)}` })),
      { message: { key: "dec.f2d.match.step.decoy" }, math: dl(decoy) },
    ],
  };
}

export const fractionToDecimal = defineExercise({
  id: "decimals.fraction-to-decimal",
  topic: "arithmetic.decimals",
  tags: ["decimals", "fractions", "conversion"],
  curriculum: ["US.CCSS.4.NF.C.6", "US.CCSS.7.NS.A.2.D"],
  description:
    "Write a fraction as a decimal. Level 0: denominators 2, 4, 5, 10 and 100; level 1: denominators such as 8, 20 and 25, and improper fractions; level 2: negative fractions and denominators such as 16 and 125. In the match format: pair four fractions with their decimals (plus one decimal that matches none).",
  levels: 3,
  formats: [...STANDARD_FORMATS, "match"],
  generate({ rng, level, format }) {
    if (format === "match") return matchFractionsToDecimals(rng, level);
    const d = rng.pick(DENS[level]!);
    const n = level === 0 ? rng.int(1, d - 1) : rng.int(1, 2 * d);
    if (gcd(n, d) !== 1) return null;
    const sign = level === 2 && rng.chance(0.4) ? -1 : 1;
    const value = R(sign * n, d);
    const k = placesOf(value), m = P10(k) / d;
    return finish(rng, {
      prompt: variant(rng, "dec.f2d.prompt", 3),
      math: ratLatex(value),
      params: { n: sign * n, d },
      answer: value,
      fmt: "dec",
      // Typed answers must be decimals: "3/4" is the question, not the answer.
      form: "decimal",
      candidates: [
        { value: rat(sign * Number(`${n}${d}`), P10(String(d).length)), errorType: "dec-concatenated" },
        cand(R(sign * d, n), "dec-inverted-division"),
        cand(shift(value, 1), "dec-place-value"),
        cand(shift(value, -1), "dec-place-value"),
      ],
      pick: keepDec,
      solution: [
        { message: { key: "dec.f2d.step.scale", params: { m, p: P10(k) } }, math: `${ratLatex(value)}=${sign < 0 ? "-" : ""}\\frac{${n}\\times ${m}}{${d}\\times ${m}}=${sign < 0 ? "-" : ""}\\frac{${n * m}}{${P10(k)}}` },
        { message: { key: "dec.f2d.step.write", params: { k } }, math: `=${dl(value)}` },
      ],
      hint: "hint.dec.f2d",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.decimal-to-fraction

export const decimalToFraction = defineExercise({
  id: "decimals.decimal-to-fraction",
  topic: "arithmetic.decimals",
  tags: ["decimals", "fractions", "conversion", "simplification"],
  curriculum: ["US.CCSS.4.NF.C.6"],
  description:
    "Write a decimal as a fraction in lowest terms. Level 0: one or two decimal places, less than 1; level 1: up to three places, possibly greater than 1; level 2: negative numbers with up to four places.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const k = level === 0 ? rng.int(1, 2) : level === 1 ? rng.int(2, 3) : rng.int(2, 4);
    const x0 = decimal(rng, 0, level === 0 ? 1 : 4, k);
    if (x0.num === 0) return null;
    const x = level === 2 && rng.chance(0.4) ? neg(x0) : x0;
    const digits = Math.round(Math.abs(x.num) * (P10(k) / x.den)) * Math.sign(x.num);
    if (gcd(digits, P10(k)) === 1 && rng.chance(0.6)) return null; // prefer decimals whose fraction simplifies
    const g = gcd(digits, P10(k));
    const sub1 = g > 1 ? [2, 4, 5, 10, 20, 25, 50].filter((f) => g % f === 0 && f < g) : [];
    return finish(rng, {
      prompt: variant(rng, "dec.d2f.prompt", 3),
      math: dl(x),
      params: { x: decAscii(x) },
      answer: x,
      fmt: "frac",
      equivalence: "reduced",
      candidates: [
        ...(g > 1 ? [{ value: rat(digits, P10(k)), errorType: "frac-partial-simplify", as: { display: `${digits < 0 ? "−" : ""}${Math.abs(digits)}/${P10(k)}`, math: `${digits < 0 ? "-" : ""}\\frac{${Math.abs(digits)}}{${P10(k)}}` } }] : []),
        ...sub1.map((f) => ({ value: rat(digits / f, P10(k) / f), errorType: "frac-partial-simplify", as: { display: `${digits < 0 ? "−" : ""}${Math.abs(digits / f)}/${P10(k) / f}`, math: `${digits < 0 ? "-" : ""}\\frac{${Math.abs(digits / f)}}{${P10(k) / f}}` } })),
        cand(R(digits, P10(k + 1)), "dec-wrong-power"),
        cand(R(digits, P10(k - 1) || 1), "dec-wrong-power"),
        cand(R(x.den * Math.sign(x.num), Math.abs(x.num)), "frac-inverted"),
      ],
      pick: { allowEquivalent: true },
      solution: [
        { message: { key: "dec.d2f.step.power", params: { k } }, math: `${dl(x)}=${digits < 0 ? "-" : ""}\\frac{${Math.abs(digits)}}{${P10(k)}}` },
        ...(g > 1 ? [{ message: { key: "frac.simp.step.divide", params: { g } }, math: `=${ratLatex(x)}` }] : []),
      ],
      hint: "hint.dec.d2f",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.place-value

const PLACE_NAMES: Record<number, string> = { 2: "hundreds", 1: "tens", 0: "ones", [-1]: "tenths", [-2]: "hundredths", [-3]: "thousandths", [-4]: "tenthousandths" };

export const decimalPlaceValue = defineExercise({
  id: "decimals.place-value",
  topic: "arithmetic.decimals",
  tags: ["decimals", "place-value"],
  curriculum: ["US.CCSS.5.NBT.A.1", "US.CCSS.5.NBT.A.3"],
  description:
    "Place value in decimal numbers. Level 0: the value of a digit in a number with two decimal places; level 1: three decimal places, and which digit sits in a given place; level 2: four decimal places and a larger whole part.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const k = level + 2, intDigits = level === 2 ? 3 : rng.int(1, 2);
    const digits: number[] = [];
    for (let i = 0; i < intDigits + k; i++) {
      const d = rng.int(i === 0 && intDigits > 1 ? 1 : 0, 9);
      if (digits.includes(d)) return null; // distinct digits: "the digit 7" is unambiguous
      digits.push(d);
    }
    const text = `${digits.slice(0, intDigits).join("")}.${digits.slice(intDigits).join("")}`;
    if (digits[digits.length - 1] === 0) return null;
    // place exponent of digit i: intDigits - 1 - i
    const places = digits.map((_, i) => intDigits - 1 - i);
    const kind = level === 0 ? "value" : rng.pick(["value", "digit"]);
    const decimalsOnly = places.map((p, i) => [p, i] as const).filter(([p]) => p < 0 || level === 2);
    const [p, i] = rng.pick(decimalsOnly);
    const d = digits[i]!;
    if (kind === "value") {
      if (d === 0) return null;
      const value = shift(R(d), p);
      return finish(rng, {
        prompt: variant(rng, "dec.pv.prompt.value", 3, { n: text, d }),
        params: { kind, n: text, d },
        answer: value,
        fmt: "dec",
        candidates: [cand(shift(value, 1), "dec-place-value"), cand(shift(value, -1), "dec-place-value"), cand(R(d), "dec-digit-not-value"), cand(shift(value, 2), "dec-place-value")],
        solution: [
          { message: { key: "dec.pv.step.place", params: { d, place: PLACE_NAMES[p]! } } },
          { message: { key: "dec.pv.step.value" }, math: `${d}\\times ${p >= 0 ? P10(p) : `0.${"0".repeat(-p - 1)}1`}=${dl(value)}` },
        ],
        hint: "hint.dec.pv",
      });
    }
    const at = (q: number) => digits[places.indexOf(q)];
    const mirror = p !== 0 ? at(-p) : undefined; // tens <-> tenths, hundreds <-> hundredths
    const cands: Cand[] = [];
    for (const q of [p - 1, p + 1]) if (at(q) !== undefined) cands.push(cand(at(q)!, "dec-place-neighbour"));
    if (mirror !== undefined) cands.push(cand(mirror, "dec-tens-tenths"));
    return finish(rng, {
      prompt: variant(rng, "dec.pv.prompt.digit", 3, { n: text, place: PLACE_NAMES[p]! }),
      params: { kind, n: text, place: p },
      answer: R(d),
      fmt: "dec",
      candidates: cands,
      fallbacks: digits.filter((x) => x !== d).map((x) => cand(x, "dec-place-neighbour")),
      solution: [{ message: { key: "dec.pv.step.count" }, math: `${text.replace(String(d), `\\underline{${d}}`)}` }],
      hint: "hint.dec.pv",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.compare

export const decimalCompare = defineExercise({
  id: "decimals.compare",
  topic: "arithmetic.decimals",
  tags: ["decimals", "order", "comparison"],
  curriculum: ["US.CCSS.5.NBT.A.3"],
  description:
    "Pick the greatest or least of four decimals with different numbers of decimal places. Level 0: between 0 and 1; level 1: the same whole part; level 2: negative decimals too. In the order format: put the four decimals in order, from least to greatest or the other way round.",
  levels: 3,
  formats: [...STANDARD_FORMATS, "order"],
  generate({ rng, level, format }) {
    const kind = rng.chance(0.5) ? "greatest" : "least";
    const whole = level === 1 ? rng.int(1, 20) : 0;
    const xs: Rational[] = [];
    for (let t = 0; t < 40 && xs.length < 4; t++) {
      const places = rng.int(1, 3);
      let x = add(R(whole), decimal(rng, 0, 1, places));
      if (level === 2) x = add(R(rng.int(-3, 2)), decimal(rng, 0, 1, places));
      if (x.num === 0 || xs.some((y) => eq(y, x))) continue;
      xs.push(x);
    }
    if (xs.length < 4 || new Set(xs.map(placesOf)).size < 2) return null;
    if (level === 2 && !xs.some((x) => x.num < 0)) return null;
    const v = (r: Rational) => r.num / r.den;
    const asc = [...xs].sort((a, b) => v(a) - v(b));
    const answer = kind === "greatest" ? asc[3]! : asc[0]!;
    // "More digits means bigger": compare the digits after the point as whole numbers.
    const digitsAfter = (r: Rational) => Number((dt(r).split(".")[1] ?? "0")) * Math.sign(r.num);
    const byDigits = [...xs].sort((a, b) => digitsAfter(a) - digitsAfter(b));
    const typed: Cand[] = [cand(kind === "greatest" ? asc[0]! : asc[3]!, "dec-reversed-order"), cand(kind === "greatest" ? byDigits[3]! : byDigits[0]!, "dec-more-digits-bigger")];
    const candidates: Cand[] = [];
    for (const c of [...typed, ...xs.map((x) => cand(x, "dec-compare-misread"))]) {
      if (eq(c.value, answer) || candidates.some((y) => eq(y.value, c.value))) continue;
      candidates.push(c);
    }
    const maxP = Math.max(...xs.map(placesOf));
    const padStep: SolutionStep = { message: { key: "cmp.dec.step.pad", params: { k: maxP } }, math: xs.map((x) => decLatex(x, maxP)).join(";\\quad ") };
    if (format === "order") {
      const direction = rng.chance(0.5) ? "asc" : "desc";
      return orderBody({
        values: xs,
        fmt: "dec",
        direction,
        prompt: variant(rng, `cmp.order.prompt.${direction}`, 3),
        params: { kind: "order", direction, numbers: xs.map(decAscii) },
        solution: [padStep, ...orderSteps({ message: { key: "cmp.step.order" } }, asc, direction, "dec")],
        hint: "hint.cmp.dec",
      });
    }
    return finish(rng, {
      prompt: variant(rng, `cmp.dec.prompt.${kind}`, 3, { list: xs.map(dt).join("; ") }),
      math: xs.map(dl).join(";\\quad "),
      params: { kind, numbers: xs.map(decAscii) },
      answer,
      fmt: "dec",
      candidates: candidates.slice(0, 3),
      fallbacks: candidates.slice(3),
      solution: [
        padStep,
        { message: { key: "cmp.step.order" }, math: asc.map(dl).join("<") },
        { message: { key: `cmp.step.${kind}` }, math: dl(answer) },
      ],
      hint: "hint.cmp.dec",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.rounding

const ROUND_PLACES = ["ones", "tenths", "hundredths"];
const roundTo = (x: Rational, k: number, mode: "round" | "truncate" | "up") => {
  const s = x.num * P10(k);
  const q = Math.floor(s / x.den), r = s - q * x.den;
  const n = mode === "truncate" ? q : mode === "up" ? (r > 0 ? q + 1 : q) : 2 * r >= x.den ? q + 1 : q;
  return R(n, P10(k));
};

export const decimalRounding = defineExercise({
  id: "decimals.rounding",
  topic: "arithmetic.decimals",
  tags: ["decimals", "rounding", "truncation", "approximation"],
  curriculum: ["US.CCSS.5.NBT.A.4"],
  description:
    "Round or truncate a decimal. Level 0: round to the nearest whole number or tenth; level 1: also hundredths, and truncation; level 2: both, with more digits and harder cases (a 5 or a 9 in the deciding place).",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const kind = level === 0 ? "round" : rng.pick(["round", "truncate"]);
    const k = rng.int(0, level === 0 ? 1 : 2);
    const extra = level === 2 ? rng.int(2, 3) : rng.int(1, 2);
    const after = Array.from({ length: k + extra }, () => rng.int(0, 9));
    // Level 2: the first dropped digit is often the borderline 5 (or 4), or a 9 sits in the kept place.
    if (level === 2 && rng.chance(0.5)) after[k] = rng.pick([4, 5, 5]);
    if (level === 2 && k > 0 && rng.chance(0.3)) after[k - 1] = 9;
    if (after[after.length - 1] === 0) return null;
    const x = R(Number(`${rng.int(0, level === 2 ? 999 : 99)}${after.join("")}`), P10(k + extra));
    const value = roundTo(x, k, kind === "truncate" ? "truncate" : "round");
    if (placesOf(value) !== k || value.num === 0) return null; // the answer shows exactly k decimals
    const other = roundTo(x, k, kind === "truncate" ? "round" : "truncate");
    const typed: Cand[] = [cand(other, kind === "truncate" ? "dec-rounded-instead" : "dec-truncated-instead"), cand(roundTo(x, k, "up"), "dec-rounded-up")];
    for (const kk of [k - 1, k + 1]) if (kk >= 0 && kk <= 3) typed.push(cand(roundTo(x, kk, kind === "truncate" ? "truncate" : "round"), "dec-wrong-place"));
    const unit = R(1, P10(k));
    return finish(rng, {
      prompt: variant(rng, `dec.round.prompt.${kind}`, 3, { x: dt(x), place: ROUND_PLACES[k]! }),
      params: { kind, x: decAscii(x), places: k },
      answer: value,
      fmt: "dec",
      candidates: typed,
      fallbacks: [add(value, unit), sub(value, unit), add(value, mul(unit, R(2))), sub(value, mul(unit, R(2)))].map((v) => cand(v, "arithmetic")),
      solution: [
        { message: { key: `dec.round.step.${kind}`, params: { place: ROUND_PLACES[k]! } }, math: `${dl(x)}\\approx ${dl(value)}` },
      ],
      hint: kind === "round" ? "hint.dec.round" : "hint.dec.truncate",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.add-subtract

export const decimalAddSubtract = defineExercise({
  id: "decimals.add-subtract",
  topic: "arithmetic.decimals",
  tags: ["decimals", "addition", "subtraction"],
  curriculum: ["US.CCSS.6.NS.B.3"],
  description:
    "Add and subtract decimals. Level 0: two numbers with one decimal place; level 1: different numbers of decimal places; level 2: three terms, some negative.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const n = level === 2 ? 3 : 2;
    const xs = Array.from({ length: n }, () => {
      const x = decimal(rng, 0, level === 0 ? 50 : 100, level === 0 ? 1 : rng.int(1, 3));
      return level === 2 && rng.chance(0.3) ? neg(x) : x;
    });
    if (level >= 1 && new Set(xs.map(placesOf)).size < 2) return null;
    const ops = Array.from({ length: n - 1 }, () => (rng.chance(0.5) ? "+" : "-"));
    const value = ops.reduce((acc, o, i) => (o === "+" ? add(acc, xs[i + 1]!) : sub(acc, xs[i + 1]!)), xs[0]!);
    if (level < 2 && value.num < 0) return null;
    if (value.num === 0) return null;
    // Lining up the last digits instead of the decimal points.
    const maxP = Math.max(...xs.map(placesOf));
    const ints = xs.map((x) => Math.round((x.num * P10(placesOf(x))) / x.den));
    const misaligned = R(ops.reduce((acc, o, i) => (o === "+" ? acc + ints[i + 1]! : acc - ints[i + 1]!), ints[0]!), P10(maxP));
    const flipped = ops.reduce((acc, o, i) => (o === "+" ? sub(acc, xs[i + 1]!) : add(acc, xs[i + 1]!)), xs[0]!);
    return finish(rng, {
      prompt: CALC(rng),
      math: xs.map((x, i) => (i === 0 ? dl(x) : `${ops[i - 1]}${decTex(x)}`)).join(""),
      params: { expr: xs.map((x, i) => (i === 0 ? `(${decAscii(x)})` : `${ops[i - 1]}(${decAscii(x)})`)).join("") },
      answer: value,
      fmt: "dec",
      candidates: [cand(misaligned, "dec-misaligned"), cand(flipped, "wrong-op"), cand(neg(value), "int-sign-of-result")],
      pick: keepDec,
      solution: [
        { message: { key: "dec.add.step.align", params: { k: maxP } }, math: xs.map((x) => decLatex(x, maxP)).join(";\\quad ") },
        { message: { key: "dec.add.step.compute" }, math: `=${dl(value)}` },
      ],
      hint: "hint.dec.add",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.powers-of-ten

export const decimalPowersOfTen = defineExercise({
  id: "decimals.powers-of-ten",
  topic: "arithmetic.decimals",
  tags: ["decimals", "powers-of-ten", "multiplication", "division"],
  curriculum: ["US.CCSS.5.NBT.A.2"],
  description:
    "Multiply and divide decimals by 10, 100 and 1000. Level 0: multiplying; level 1: multiplying and dividing; level 2: also multiplying and dividing by 0.1, 0.01 and 0.001.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const x = decimal(rng, 0, 100, rng.int(1, 3));
    const e = rng.int(1, 3);
    const op = level === 0 ? "*" : rng.pick(["*", "/"]);
    const small = level === 2 && rng.chance(0.5); // 0.1, 0.01, 0.001
    const factor = small ? R(1, P10(e)) : R(P10(e));
    const value = op === "*" ? mul(x, factor) : div(x, factor);
    const k = (op === "*") === !small ? e : -e; // decimal point moves k places right
    if (placesOf(value) > 6) return null;
    const fTex = small ? `0.${"0".repeat(e - 1)}1` : String(P10(e));
    return finish(rng, {
      prompt: CALC(rng),
      math: `${dl(x)}${op === "*" ? "\\times " : "\\div "}${fTex}`,
      params: { expr: `${decAscii(x)}${op}${fTex}` },
      answer: value,
      fmt: "dec",
      candidates: [cand(shift(x, -k), "dec-moved-wrong-way"), cand(shift(x, k + 1), "dec-place-value"), cand(shift(x, k - 1), "dec-place-value")],
      pick: keepDec,
      solution: [{ message: { key: `dec.p10.step.${k > 0 ? "right" : "left"}`, params: { n: Math.abs(k) } }, math: `${dl(x)}${op === "*" ? "\\times " : "\\div "}${fTex}=${dl(value)}` }],
      hint: "hint.dec.p10",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.multiply

export const decimalMultiply = defineExercise({
  id: "decimals.multiply",
  topic: "arithmetic.decimals",
  tags: ["decimals", "multiplication"],
  curriculum: ["US.CCSS.5.NBT.B.7", "US.CCSS.6.NS.B.3"],
  description:
    "Multiply decimals. Level 0: a decimal times a whole number; level 1: a decimal times a decimal; level 2: with negative numbers or three factors.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    let xs: Rational[];
    if (level === 0) xs = [decimal(rng, 0, 20, rng.int(1, 2)), R(rng.int(2, 12))];
    else if (level === 1) xs = [decimal(rng, 0, 20, rng.int(1, 2)), decimal(rng, 0, 10, rng.int(1, 2))];
    else {
      xs = rng.chance(0.5) ? [decimal(rng, 0, 10, 1), decimal(rng, 0, 10, rng.int(1, 2)), R(rng.int(2, 5))] : [decimal(rng, 0, 20, rng.int(1, 2)), decimal(rng, 0, 10, rng.int(1, 2))];
      xs = xs.map((x) => (rng.chance(0.4) ? neg(x) : x));
    }
    const value = xs.reduce((p, x) => mul(p, x), R(1));
    const places = xs.reduce((s, x) => s + placesOf(x), 0);
    return finish(rng, {
      prompt: CALC(rng),
      math: xs.map((x, i) => (i === 0 ? dl(x) : `\\times ${decTex(x)}`)).join(""),
      params: { expr: xs.map((x) => `(${decAscii(x)})`).join("*") },
      answer: value,
      fmt: "dec",
      candidates: [cand(shift(value, 1), "dec-product-places"), cand(shift(value, -1), "dec-product-places"), cand(neg(value), "int-sign-rule"), cand(xs.reduce((s, x) => add(s, x), R(0)), "int-wrong-operation")],
      pick: keepDec,
      solution: [
        { message: { key: "dec.mul.step.ignore" }, math: `${xs.map((x) => String(Math.abs(Math.round((x.num * P10(placesOf(x))) / x.den)))).join("\\times ")}=${Math.abs(Math.round((value.num * P10(places)) / value.den))}` },
        { message: { key: "dec.mul.step.places", params: { k: places } }, math: `${xs.map((x, i) => (i === 0 ? dl(x) : `\\times ${decTex(x)}`)).join("")}=${dl(value)}` },
      ],
      hint: "hint.dec.mul",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.divide

export const decimalDivide = defineExercise({
  id: "decimals.divide",
  topic: "arithmetic.decimals",
  tags: ["decimals", "division"],
  curriculum: ["US.CCSS.6.NS.B.3"],
  description:
    "Divide decimals (exact quotients). Level 0: a decimal divided by a whole number; level 1: divided by a decimal; level 2: negative numbers and quotients with up to three decimal places.",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const q = level === 2 ? decimal(rng, 0, 20, rng.int(1, 3)) : decimal(rng, 0, 20, rng.int(0, 2));
    const b = level === 0 ? R(rng.int(2, 12)) : decimal(rng, 0, 10, rng.int(1, 2));
    if (b.num === 0 || q.num === 0) return null;
    let a = mul(q, b), bb = b;
    if (placesOf(a) > 4) return null;
    if (level === 2) {
      if (rng.chance(0.5)) a = neg(a);
      else if (rng.chance(0.5)) bb = neg(bb);
    }
    const value = div(a, bb);
    const k = placesOf(bb);
    return finish(rng, {
      prompt: CALC(rng),
      math: `${dl(a)}\\div ${decTex(bb)}`,
      params: { expr: `(${decAscii(a)})/(${decAscii(bb)})` },
      answer: value,
      fmt: "dec",
      candidates: [cand(shift(value, 1), "dec-quotient-places"), cand(shift(value, -1), "dec-quotient-places"), cand(div(bb, a), "dec-inverted-division"), cand(neg(value), "int-sign-rule")],
      pick: keepDec,
      solution: [
        ...(k > 0
          ? [{ message: { key: "dec.div.step.shift", params: { k } }, math: `${dl(a)}\\div ${decTex(bb)}=${dl(shift(a, k))}\\div ${decTex(shift(bb, k))}` } as SolutionStep]
          : []),
        { message: { key: "dec.div.step.divide" }, math: `=${dl(value)}` },
      ],
      hint: "hint.dec.div",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.unit-price

const money = (r: Rational) => show(r, "money") as string;

export const decimalUnitPrice = defineExercise({
  id: "decimals.unit-price",
  topic: "arithmetic.decimals",
  tags: ["decimals", "money", "unit-rate", "word-problems"],
  curriculum: ["US.CCSS.6.RP.A.2", "US.CCSS.6.RP.A.3.B"],
  description:
    "Prices with decimals. Level 0: the price of one item; level 1: the price of a different number of items; level 2: which of two packs is the better buy (lower unit price).",
  levels: 3,
  formats: STANDARD_FORMATS,
  generate({ rng, level }) {
    const cents = (lo: number, hi: number) => R(rng.int(lo, hi) * 5, 100);
    if (level <= 1) {
      const u = cents(10, 400), n = rng.int(2, 12);
      const total = mul(u, R(n));
      if (level === 0) {
        return finish(rng, {
          prompt: variant(rng, "dec.unit.prompt.unit", 4, { n, total: money(total) }),
          params: { kind: "unit", n, total: decAscii(total) },
          answer: u,
          fmt: "money",
          candidates: [cand(mul(total, R(n)), "unit-multiplied"), cand(div(total, R(n + 1)), "unit-count-off"), cand(div(total, R(n - 1)), "unit-count-off"), cand(sub(total, R(n)), "unit-subtracted")],
          pick: { keep: (r) => r.num > 0 && show(r, "money") !== null },
          solution: [{ message: { key: "dec.unit.step.divide" }, math: `${dl(total)}\\div ${n}=${decLatex(u, 2)}` }],
          hint: "hint.dec.unit",
        });
      }
      const m = rng.int(2, 15);
      if (m === n) return null;
      const value = mul(u, R(m));
      return finish(rng, {
        prompt: variant(rng, "dec.unit.prompt.scale", 4, { n, m, total: money(total) }),
        params: { kind: "scale", n, m, total: decAscii(total) },
        answer: value,
        fmt: "money",
        candidates: [cand(mul(total, R(m)), "unit-forgot-divide"), cand(add(total, R(m - n)), "unit-additive"), cand(u, "unit-stopped-early"), cand(div(mul(total, R(n)), R(m)), "unit-inverted")],
        pick: { keep: (r) => r.num > 0 && show(r, "money") !== null },
        solution: [
          { message: { key: "dec.unit.step.divide" }, math: `${dl(total)}\\div ${n}=${decLatex(u, 2)}` },
          { message: { key: "dec.unit.step.times", params: { m } }, math: `${decLatex(u, 2)}\\times ${m}=${decLatex(value, 2)}` },
        ],
        hint: "hint.dec.unit",
      });
    }
    const u1 = cents(20, 300), u2 = cents(20, 300), n1 = rng.int(2, 8), n2 = rng.int(2, 12);
    if (eq(u1, u2) || n1 === n2) return null;
    const t1 = mul(u1, R(n1)), t2 = mul(u2, R(n2));
    const best = u1.num / u1.den < u2.num / u2.den ? u1 : u2, worst = best === u1 ? u2 : u1;
    return finish(rng, {
      prompt: variant(rng, "dec.unit.prompt.best", 3, { n1, t1: money(t1), n2, t2: money(t2) }),
      params: { kind: "best", n1, t1: decAscii(t1), n2, t2: decAscii(t2) },
      answer: best,
      fmt: "money",
      candidates: [cand(worst, "unit-chose-higher"), cand(best === u1 ? t1 : t2, "unit-total-not-unit"), cand(sub(worst, best), "unit-difference")],
      pick: { keep: (r) => r.num > 0 && show(r, "money") !== null },
      solution: [
        { message: { key: "dec.unit.step.both" }, math: `${dl(t1)}\\div ${n1}=${decLatex(u1, 2)},\\quad ${dl(t2)}\\div ${n2}=${decLatex(u2, 2)}` },
        { message: { key: "dec.unit.step.lower" }, math: decLatex(best, 2) as string },
      ],
      hint: "hint.dec.unit.best",
    });
  },
});

export const decimals = [
  fractionToDecimal,
  decimalToFraction,
  decimalPlaceValue,
  decimalCompare,
  decimalRounding,
  decimalAddSubtract,
  decimalPowersOfTen,
  decimalMultiply,
  decimalDivide,
  decimalUnitPrice,
];
