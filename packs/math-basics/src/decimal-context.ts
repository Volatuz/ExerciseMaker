/**
 * Decimals in words and in everyday problems (grade 7): write the number that a reading names ("three and
 * twenty-five thousandths" → 3.025), and solve problems that add, subtract and multiply decimals.
 *
 * The reading is spelled out by the catalog, not by code: the prompt receives the digits of each group of three
 * (hundreds, and tens-and-units) and ICU selects turn them into words in each language.
 */
import { defineExercise, OPEN_FIRST, rational } from "@exammaker/core";
import type { Rational } from "@exammaker/core";
import { type Cand, R, atLevel, cand, decAscii, decLatex, decText, finish, variant } from "@exammaker/kit-math/kit";

const { add, sub, mul, div } = rational;
const dl = (r: Rational) => decLatex(r) as string;
const dt = (r: Rational) => decText(r) as string;
const P10 = (k: number) => 10 ** k;

// ---------------------------------------------------------------------------------------------
// decimals.words-to-number

export const PLACE_UNITS = ["", "tenths", "hundredths", "thousandths", "tenthousandths", "hundredthousandths", "millionths"] as const;

/** Params that spell a whole number 0..999 under a prefix: hundreds digit, and tens-units ("s" before it after hundreds). */
function group(prefix: string, n: number): Record<string, string> {
  const h = Math.floor(n / 100), tu = n % 100;
  return { [`${prefix}h`]: String(h), [`${prefix}tu`]: `${h > 0 ? "s" : ""}${tu}` };
}

/** Every param the reading of int + num/10^places needs. */
export function readingParams(int: number, num: number, places: number): Record<string, string> {
  const k = Math.floor(num / 1000), rest = num % 1000;
  return {
    imode: int === 0 ? "zero" : int === 1 ? "one" : "other",
    ...group("i", int),
    fkmode: k === 0 ? "none" : k === 1 ? "one" : "other",
    ...group("fk", k),
    fsep: k > 0 && rest > 0 ? "yes" : "no",
    ...group("fr", rest),
    unit: PLACE_UNITS[places]!,
    fnum: num === 1 ? "one" : "other",
  };
}

const WORDS_LEVELS: { int: [number, number]; places: number[]; zeroInt: number }[] = [
  { int: [1, 20], places: [1, 2], zeroInt: 0.15 },
  { int: [1, 99], places: [2, 3], zeroInt: 0.15 },
  { int: [1, 999], places: [3, 4], zeroInt: 0.15 },
  { int: [1, 99], places: [5, 6], zeroInt: 0.25 },
  { int: [1, 999], places: [4, 5, 6], zeroInt: 0.35 },
];

export const decimalWordsToNumber = defineExercise({
  id: "decimals.words-to-number",
  topic: "arithmetic.decimals",
  tags: ["decimals", "reading-decimals", "place-value", "number-words"],
  curriculum: ["CO.MEN.7.PNS", "US.CCSS.5.NBT.A.3.A"],
  description:
    "Write in digits a decimal number given in words (“three and twenty-five thousandths” → 3.025). Level 0: tenths and hundredths, whole part up to 20; level 1: hundredths and thousandths; level 2: thousandths and ten-thousandths, whole part up to 999; level 3: hundred-thousandths and millionths; level 4: ten-thousandths to millionths with few digits after many zeros (forty-seven millionths). Wrong options leave out the zeros after the point, put the digits one place off, or glue the parts.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = atLevel(WORDS_LEVELS, level);
    const places = rng.pick(L.places);
    const int = rng.chance(L.zeroInt) ? 0 : rng.int(L.int[0], L.int[1]);
    // The digits after the point: at level 4 often a short number after many zeros.
    const maxNum = P10(places) - 1;
    const digits = level === 4 && rng.chance(0.6) ? rng.int(1, 2) : rng.int(1, String(maxNum).length);
    const num = rng.int(digits === 1 ? 1 : P10(digits - 1), Math.min(maxNum, P10(digits) - 1));
    if (num % 10 === 0) return null;
    // The reading must leave at least one zero right after the point from level 1 on, where the place is the point.
    if (level >= 1 && String(num).length === places && rng.chance(0.6)) return null;
    const value = add(R(int), R(num, P10(places)));
    const len = String(num).length;
    const cands: Cand[] = [
      cand(add(R(int), R(num, P10(len))), "dec-words-no-zeros"),
      cand(add(R(int), R(num, P10(places + 1))), "dec-words-wrong-place"),
      cand(add(R(int), R(num, P10(Math.max(1, places - 1)))), "dec-words-wrong-place"),
      cand(R(Number(`${int}${num}`)), "dec-words-glued"),
    ];
    if (int > 0) cands.push(cand(add(R(num), R(int, P10(String(int).length))), "dec-words-swapped"));
    return finish(rng, {
      prompt: variant(rng, "dec.words.prompt", 3, readingParams(int, num, places)),
      params: { kind: PLACE_UNITS[places]!, int, num, places },
      answer: value,
      fmt: "dec",
      form: "decimal",
      candidates: cands,
      pick: { keep: (r) => r.num > 0 && decText(r) !== null },
      solution: [
        { message: { key: "dec.words.step.place", params: { unit: PLACE_UNITS[places]!, places } } },
        { message: { key: "dec.words.step.write", params: { places } }, math: `${int}+\\frac{${num}}{${P10(places)}}=${dl(value)}` },
      ],
      hint: "hint.dec.words",
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// decimals.word-problems

/** A decimal with whole part in [lo, hi] and exactly `places` decimals (last digit not 0). */
function dec(rng: { int: (a: number, b: number) => number }, lo: number, hi: number, places: number): Rational | null {
  const frac = rng.int(1, P10(places) - 1);
  if (frac % 10 === 0) return null;
  return add(R(rng.int(lo, hi)), R(frac, P10(places)));
}

const WP_CONTEXTS: Record<string, string[]> = {
  add: ["wood", "fabric", "cable"],
  subtract: ["bike", "race", "water-tank"],
  multiply: ["boxes", "bottles", "cement"],
  three: ["cyclist", "rope", "shopping-kg"],
  grouped: ["paint", "fuel", "juice"],
};

export const decimalWordProblems = defineExercise({
  id: "decimals.word-problems",
  topic: "arithmetic.decimals",
  tags: ["decimals", "word-problems", "addition", "subtraction", "multiplication"],
  curriculum: ["CO.MEN.7.PNS", "US.CCSS.6.NS.B.3", "US.CCSS.7.EE.B.3"],
  description:
    "Everyday problems with decimals (lengths, distances, masses, volumes). Level 0: add two quantities; level 1: what is left or missing (subtract); level 2: a quantity repeated several times (multiply by a whole number); level 3: three quantities, or a product and then a subtraction; level 4: a product with a sum or difference in parentheses, a·(b ± c), with two decimal factors. Wrong options choose another operation, misplace the point, or ignore the parentheses.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = ["add", "subtract", "multiply", "three", "grouped"][level]!;
    const ctx = rng.pick(WP_CONTEXTS[kind]!);
    const key = `dec.wp.${kind}.${ctx}`;
    if (kind === "add" || kind === "subtract") {
      const a = dec(rng, kind === "add" ? 1 : 15, kind === "add" ? 20 : 60, rng.int(1, 2)), b = dec(rng, 1, kind === "add" ? 20 : 14, rng.int(1, 3));
      if (!a || !b) return null;
      const value = kind === "add" ? add(a, b) : sub(a, b);
      return finish(rng, {
        prompt: { key, params: { a: dt(a), b: dt(b) } },
        params: { kind, context: ctx, a: decAscii(a), b: decAscii(b) },
        answer: value,
        fmt: "dec",
        candidates: [
          cand(kind === "add" ? sub(a, b) : add(a, b), "dec-wp-wrong-operation"),
          cand(mul(value, R(10)), "dec-wp-point-shift"),
          cand(div(value, R(10)), "dec-wp-point-shift"),
          ...(dt(a).split(".")[1]!.length !== dt(b).split(".")[1]!.length ? [cand(misaligned(a, b, kind === "add" ? 1 : -1), "dec-wp-misaligned")] : []),
        ],
        pick: { keep: (r) => r.num > 0 && decText(r) !== null },
        solution: [{ message: { key: `dec.wp.step.${kind}` }, math: `${dl(a)}${kind === "add" ? "+" : "-"}${dl(b)}=${dl(value)}` }],
        hint: `hint.dec.wp.${kind}`,
        minModelled: 2,
      });
    }
    if (kind === "multiply") {
      const a = dec(rng, 1, 60, rng.int(1, 3)), n = rng.int(3, 48);
      if (!a) return null;
      const value = mul(a, R(n));
      return finish(rng, {
        prompt: { key, params: { a: dt(a), n } },
        params: { kind, context: ctx, a: decAscii(a), n },
        answer: value,
        fmt: "dec",
        candidates: [cand(add(a, R(n)), "dec-wp-wrong-operation"), cand(mul(value, R(10)), "dec-wp-point-shift"), cand(div(value, R(10)), "dec-wp-point-shift"), cand(div(a, R(n)), "dec-wp-divided")],
        pick: { keep: (r) => r.num > 0 && decText(r) !== null },
        solution: [{ message: { key: "dec.wp.step.multiply" }, math: `${dl(a)}\\times ${n}=${dl(value)}` }],
        hint: "hint.dec.wp.multiply",
        minModelled: 2,
      });
    }
    if (kind === "three") {
      // cyclist, rope: a + b + c; shopping-kg: n bags of a kg, then b kg are used.
      if (ctx === "shopping-kg") {
        const a = dec(rng, 1, 9, rng.int(1, 2)), n = rng.int(3, 12), b = dec(rng, 1, 9, rng.int(1, 3));
        if (!a || !b) return null;
        const total = mul(a, R(n)), value = sub(total, b);
        if (value.num <= 0) return null;
        return finish(rng, {
          prompt: { key, params: { a: dt(a), n, b: dt(b) } },
          params: { kind, context: ctx, a: decAscii(a), n, b: decAscii(b) },
          answer: value,
          fmt: "dec",
          candidates: [cand(add(total, b), "dec-wp-wrong-operation"), cand(mul(a, R(n - 1)), "dec-wp-stopped"), cand(mul(sub(a, b), R(n)), "dec-wp-order"), cand(total, "dec-wp-stopped")],
          pick: { keep: (r) => r.num > 0 && decText(r) !== null },
          solution: [
            { message: { key: "dec.wp.step.multiply" }, math: `${dl(a)}\\times ${n}=${dl(total)}` },
            { message: { key: "dec.wp.step.subtract" }, math: `${dl(total)}-${dl(b)}=${dl(value)}` },
          ],
          hint: "hint.dec.wp.three",
          minModelled: 2,
        });
      }
      const xs = [dec(rng, 2, 40, rng.int(1, 3)), dec(rng, 2, 40, rng.int(1, 3)), dec(rng, 2, 40, rng.int(1, 3))];
      if (xs.some((x) => !x)) return null;
      const [a, b, c] = xs as Rational[];
      const value = add(add(a!, b!), c!);
      return finish(rng, {
        prompt: { key, params: { a: dt(a!), b: dt(b!), c: dt(c!) } },
        params: { kind, context: ctx, a: decAscii(a!), b: decAscii(b!), c: decAscii(c!) },
        answer: value,
        fmt: "dec",
        candidates: [cand(add(a!, b!), "dec-wp-stopped"), cand(sub(add(a!, b!), c!), "dec-wp-wrong-operation"), cand(mul(value, R(10)), "dec-wp-point-shift"), cand(misaligned(add(a!, b!), c!, 1), "dec-wp-misaligned")],
        pick: { keep: (r) => r.num > 0 && decText(r) !== null },
        solution: [{ message: { key: "dec.wp.step.add" }, math: `${dl(a!)}+${dl(b!)}+${dl(c!)}=${dl(value)}` }],
        hint: "hint.dec.wp.three",
        minModelled: 2,
      });
    }
    // grouped: a × (b ± c) — price or rate a per unit, quantity b ± c.
    const a = dec(rng, 1, 25, rng.int(1, 2)), b = dec(rng, 5, 40, 1), c = dec(rng, 1, 4, rng.int(1, 2));
    if (!a || !b || !c) return null;
    const plus = ctx === "juice";
    const inner = plus ? add(b, c) : sub(b, c);
    const value = mul(a, inner);
    if (inner.num <= 0 || (dt(value).split(".")[1]?.length ?? 0) > 5) return null;
    return finish(rng, {
      prompt: { key, params: { a: dt(a), b: dt(b), c: dt(c) } },
      params: { kind, context: ctx, a: decAscii(a), b: decAscii(b), c: decAscii(c), op: plus ? "+" : "-" },
      answer: value,
      fmt: "dec",
      candidates: [
        cand(plus ? add(mul(a, b), c) : sub(mul(a, b), c), "dec-wp-ignored-parentheses"),
        cand(mul(a, plus ? sub(b, c) : add(b, c)), "dec-wp-wrong-operation"),
        cand(mul(a, b), "dec-wp-stopped"),
        cand(mul(value, R(10)), "dec-wp-point-shift"),
        cand(div(value, R(10)), "dec-wp-point-shift"),
      ],
      pick: { keep: (r) => r.num > 0 && decText(r) !== null },
      solution: [
        { message: { key: plus ? "dec.wp.step.inner-add" : "dec.wp.step.inner-subtract" }, math: `${dl(b)}${plus ? "+" : "-"}${dl(c)}=${dl(inner)}` },
        { message: { key: "dec.wp.step.multiply" }, math: `${dl(a)}\\times ${dl(inner)}=${dl(value)}` },
      ],
      hint: "hint.dec.wp.grouped",
      minModelled: 2,
    });
  },
});

/** The result of lining the numbers up by their last digit instead of by the point. */
function misaligned(a: Rational, b: Rational, sign: 1 | -1): Rational {
  const pa = dt(a).split(".")[1]?.length ?? 0, pb = dt(b).split(".")[1]?.length ?? 0;
  const p = Math.max(pa, pb);
  const ia = Number(dt(a).replace(".", "")), ib = Number(dt(b).replace(".", ""));
  return R(ia + sign * ib, P10(p));
}

export const decimalContext = [decimalWordsToNumber, decimalWordProblems];
