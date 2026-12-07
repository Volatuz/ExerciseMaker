/**
 * Conversions for grades 6-7: fractions and repeating decimals (both ways, with the generating fraction), and
 * fractions and percentages (both ways). Terminating decimals live in decimals.fraction-to-decimal and
 * decimals.decimal-to-fraction.
 */
import { defineExercise, OPEN_FIRST, rat, ratLatex, ratText, rational } from "@exammaker/core";
import type { Distractor, InstanceBody, Rational, Rng, SolutionStep } from "@exammaker/core";
import { type Cand, R, atLevel, cand, decLatex, decText, finish, gcd, variant } from "@exammaker/kit-math/kit";

const { eq } = rational;

// ---------------------------------------------------------------------------------------------
// Repeating decimals

/** A decimal as its whole part, the decimals that do not repeat, and the repeating block ("" if it terminates). */
export interface Expansion {
  int: number;
  pre: string;
  rep: string;
}

/** Long division of n / d (n, d > 0), stopping when a remainder comes back or the division ends. */
export function expand(n: number, d: number): Expansion {
  const int = Math.floor(n / d);
  let r = n % d;
  const seen = new Map<number, number>();
  let digits = "";
  while (r !== 0 && !seen.has(r)) {
    seen.set(r, digits.length);
    r *= 10;
    digits += String(Math.floor(r / d));
    r %= d;
  }
  if (r === 0) return { int, pre: digits, rep: "" };
  const at = seen.get(r)!;
  return { int, pre: digits.slice(0, at), rep: digits.slice(at) };
}

/** Value of a decimal given as parts (exact). */
export function expansionValue(e: Expansion): Rational {
  const p = e.pre.length, r = e.rep.length;
  if (!r) return rat(Number(`${e.int}${e.pre}`), 10 ** p);
  return rat(Number(`${e.int}${e.pre}${e.rep}`) - Number(`${e.int}${e.pre}`), 10 ** p * (10 ** r - 1));
}

const OVERLINE = "̅";
export const expText = (e: Expansion) => `${e.int}${e.pre || e.rep ? "." : ""}${e.pre}${[...e.rep].map((c) => c + OVERLINE).join("")}`;
export const expTex = (e: Expansion) => `${e.int}${e.pre || e.rep ? "." : ""}${e.pre}${e.rep ? `\\overline{${e.rep}}` : ""}`;

interface RepRow {
  dens: number[];
  ints: [number, number];
}

/** Denominators per level: one repeating digit; two; a digit that does not repeat first; longer blocks; both. */
const REP: RepRow[] = [
  { dens: [3, 9], ints: [0, 4] },
  { dens: [11, 33, 99], ints: [0, 3] },
  { dens: [6, 12, 15, 18, 30, 36, 45, 60, 90], ints: [0, 3] },
  { dens: [7, 22, 27, 37, 44, 55, 66, 74, 111, 333], ints: [0, 5] },
  { dens: [13, 21, 54, 135, 148, 185, 270, 296, 370, 444, 1110], ints: [0, 9] },
];

export const repeatingDecimals = defineExercise({
  id: "decimals.repeating",
  topic: "arithmetic.decimals",
  tags: ["decimals", "fractions", "conversion", "repeating-decimals"],
  curriculum: ["CO.MEN.7.PNS", "US.CCSS.7.NS.A.2.D", "US.CCSS.8.NS.A.1"],
  description:
    "Fractions and repeating decimals. Open: write a repeating decimal as a fraction in lowest terms (its generating fraction); choice and true-false: that, or the decimal a fraction gives. Level 0: one repeating digit (thirds and ninths); level 1: two repeating digits (elevenths, 33rds, 99ths); level 2: a digit that does not repeat before the block (sixths, twelfths, 45ths); level 3: blocks of three or six digits, or a mixed decimal with two repeating digits, whole part up to 5; level 4: longer mixed decimals, whole part up to 9. Wrong options read the decimal as if it stopped, forget to subtract the part that does not repeat, put the bar on the wrong digits, or turn the fraction over.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level, format }) {
    const row = atLevel(REP, level);
    const d = rng.pick(row.dens);
    const n = rng.int(row.ints[0], row.ints[1]) * d + rng.int(1, d - 1);
    if (gcd(n, d) !== 1) return null;
    const e = expand(n, d);
    if (!e.rep || e.pre.length > 3 || e.rep.length > 6) return null;
    const toDecimal = format !== "open" && rng.chance(0.5);
    return toDecimal ? toDecimalBody(rng, n, d, e) : toFractionBody(rng, n, d, e);
  },
});

function toFractionBody(rng: Rng, n: number, d: number, e: Expansion): InstanceBody | null {
  const answer = R(n, d);
  const top = Number(`${e.int}${e.pre}${e.rep}`), cut = Number(`${e.int}${e.pre}`);
  const den = 10 ** e.pre.length * (10 ** e.rep.length - 1);
  const N = top - cut;
  const g = gcd(N, den);
  const cands: Cand[] = [
    cand(R(top, 10 ** (e.pre.length + e.rep.length)), "rep-as-terminating"),
    cand(R(top, den), "rep-not-subtracted"),
    cand(R(d, n), "rep-inverted"),
  ];
  if (e.pre) cands.push(cand(R(Number(`${e.int}${e.pre}${e.rep}`) - e.int, 10 ** (e.pre.length + e.rep.length) - 1), "rep-pure-formula"));
  if (e.int) cands.push(cand(rational.sub(answer, R(e.int)), "rep-whole-dropped"));
  if (g > 1) cands.unshift({ value: answer, errorType: "rep-not-simplified", as: { display: `${N}/${den}`, math: `\\frac{${N}}{${den}}` } });
  const steps: SolutionStep[] = [
    { message: { key: "rep.step.parts", params: { p: e.pre.length, r: e.rep.length } }, math: expTex(e) },
    { message: { key: "rep.step.formula" }, math: `\\frac{${top}-${cut}}{${den}}=\\frac{${N}}{${den}}` },
  ];
  if (g > 1) steps.push({ message: { key: "rep.step.simplify", params: { g } }, math: `\\frac{${N}}{${den}}=${ratLatex(answer)}` });
  return finish(rng, {
    prompt: variant(rng, "rep.d2f", 3),
    math: expTex(e),
    params: { direction: "to-fraction", decimal: expText(e), n, d },
    answer,
    fmt: "frac",
    equivalence: "reduced",
    candidates: cands,
    pick: { keep: (r) => r.num > 0, allowEquivalent: true },
    solution: steps,
    hint: "hint.rep.d2f",
    minModelled: 2,
  });
}

function toDecimalBody(rng: Rng, n: number, d: number, e: Expansion): InstanceBody | null {
  const answer = R(n, d);
  const wrong: { e: Expansion; errorType: string }[] = [];
  if (e.pre) wrong.push({ e: { int: e.int, pre: "", rep: e.pre + e.rep }, errorType: "rep-period-shift" });
  if (e.rep.length >= 2) wrong.push({ e: { int: e.int, pre: e.pre + e.rep[0], rep: e.rep.slice(1) }, errorType: "rep-period-shift" });
  wrong.push({ e: { int: e.int, pre: e.pre + e.rep, rep: "" }, errorType: "rep-truncated" });
  const inv = expand(d, n);
  if (inv.pre.length + inv.rep.length <= 7) wrong.push({ e: inv, errorType: "rep-inverted" });
  const num = n % d;
  if (num < 10 ** 6) wrong.push({ e: { int: e.int, pre: "", rep: String(num) }, errorType: "rep-numerator" });
  const picked: Distractor[] = [];
  const values: Rational[] = [answer];
  for (const w of rng.shuffle(wrong)) {
    const v = expansionValue(w.e);
    if (picked.length === 3 || values.some((x) => eq(x, v))) continue;
    values.push(v);
    picked.push({ display: expText(w.e), math: expTex(w.e), errorType: w.errorType });
  }
  if (picked.length < 3) return null;
  const hints: InstanceBody["hints"] = { general: { key: "hint.rep.f2d" } };
  for (const p of picked) hints[p.errorType] = { key: `hint.${p.errorType}` };
  return {
    prompt: variant(rng, "rep.f2d", 3),
    math: ratLatex(answer),
    params: { direction: "to-decimal", n, d },
    answer: { kind: "expression", canonical: expText(e), display: expText(e), math: expTex(e), equivalence: "normalized-string" },
    distractors: picked,
    hints,
    solution: [
      { message: { key: "rep.step.divide", params: { n, d } }, math: `${n}\\div ${d}=${expTex(e)}` },
      { message: { key: "rep.step.block", params: { block: e.rep } } },
    ],
  };
}

// ---------------------------------------------------------------------------------------------
// Fractions and percentages

interface PctRow {
  /** Fraction to percentage: these denominators (proper fractions unless `improper`). */
  dens: number[];
  improper?: boolean;
  /** Round the percentage to one decimal (the fraction gives a repeating decimal). */
  rounded?: boolean;
}

const PCT: PctRow[] = [
  { dens: [2, 4, 5, 10] },
  { dens: [20, 25, 50] },
  { dens: [2, 4, 5, 10, 20, 25, 50], improper: true },
  { dens: [8, 16, 40, 200, 400] },
  { dens: [3, 6, 7, 9, 11, 12, 15], rounded: true },
];
/** Level 4 asks for fractions from percentages with decimals over 100 % or under 1 %. */
const P2F_L4 = { dens: [8, 16, 80, 400, 2500], improper: true };

const pctOf = (f: Rational) => rational.mul(f, R(100));

function drawFraction(rng: Rng, dens: number[], improper = false): Rational | null {
  const d = rng.pick(dens);
  const n = improper ? rng.int(d + 1, 3 * d) : rng.int(1, d - 1);
  if (gcd(n, d) !== 1) return null;
  return R(n, d);
}

export const fractionPercent = defineExercise({
  id: "proportionality.fraction-percent",
  topic: "proportionality.percent",
  tags: ["percent", "fractions", "conversion"],
  curriculum: ["CO.MEN.6.PNS", "CO.MEN.7.PNS", "US.CCSS.6.RP.A.3.C"],
  description:
    "Fractions and percentages, both ways: the percentage a fraction is, or a percentage as a fraction in lowest terms; in the match format, pair four fractions with their percentages (plus one that matches none). Level 0: halves, quarters, fifths and tenths; level 1: twentieths, 25ths and 50ths, and any whole percentage; level 2: fractions greater than 1 and percentages over 100 %; level 3: eighths, sixteenths, 40ths, 200ths (percentages with decimals such as 12.5 % or 0.5 %); level 4: thirds, sevenths, ninths, elevenths… rounded to one decimal of a percent, or percentages with decimals above 100 % or below 1 % as fractions. Wrong options multiply by 10 instead of 100, turn the fraction over, read the numerator as the percentage, write the digits side by side, or leave the fraction unsimplified.",
  levels: 5,
  formats: [...OPEN_FIRST, "match"],
  generate({ rng, level, format }) {
    const row = atLevel(PCT, level);
    if (format === "match") return matchPercents(rng, level);
    if (rng.chance(0.5)) return toPercent(rng, row);
    return toFraction(rng, level === 4 ? P2F_L4 : row.rounded ? PCT[3]! : row);
  },
});

function toPercent(rng: Rng, row: PctRow): InstanceBody | null {
  const f = drawFraction(rng, row.dens, row.improper);
  if (!f) return null;
  const exact = pctOf(f);
  if (row.rounded && decText(exact) !== null) return null;
  const answer = row.rounded ? R(Math.round((exact.num * 10) / exact.den), 10) : exact;
  if (!row.rounded && decText(answer) === null) return null;
  const round1 = (r: Rational) => (row.rounded ? R(Math.round((r.num * 10) / r.den), 10) : r);
  const cands: Cand[] = [
    cand(round1(rational.mul(f, R(10))), "fp-times-ten"),
    cand(round1(rational.mul(R(f.den, f.num), R(100))), "fp-inverted"),
    cand(R(f.num), "fp-numerator"),
    cand(R(Number(`${f.num}${f.den}`)), "fp-concatenated"),
    cand(round1(f), "fp-not-multiplied"),
  ];
  return finish(rng, {
    prompt: variant(rng, row.rounded ? "fp.f2p.round" : "fp.f2p", 3),
    math: ratLatex(f),
    params: { direction: "to-percent", n: f.num, d: f.den },
    answer,
    fmt: "dec",
    form: "decimal",
    ...(row.rounded && { equivalence: "decimal" as const, tolerance: 0.05 }),
    candidates: cands,
    pick: { keep: (r) => r.num > 0 && decText(r) !== null && (decText(r)!.split(".")[1]?.length ?? 0) <= 2 },
    solution: [
      { message: { key: "fp.step.times100" }, math: `${ratLatex(f)}\\times 100=${row.rounded ? `${ratLatex(exact)}\\approx ${decLatex(answer)}` : decLatex(answer)}` },
      { message: { key: row.rounded ? "fp.step.rounded" : "fp.step.percent", params: { p: answer.num / answer.den } } },
    ],
    hint: "hint.fp.f2p",
    minModelled: 2,
  });
}

function toFraction(rng: Rng, row: { dens: number[]; improper?: boolean }): InstanceBody | null {
  const f = drawFraction(rng, row.dens, row.improper);
  if (!f) return null;
  const p = pctOf(f);
  const pd = decText(p);
  if (pd === null) return null;
  // The percentage over 100, with whole numbers on top and bottom: 12.5 % = 125/1000.
  const places = pd.split(".")[1]?.length ?? 0;
  const top = Math.round((p.num / p.den) * 10 ** places), bottom = 100 * 10 ** places;
  const g = gcd(top, bottom);
  const cands: Cand[] = [cand(rational.div(p, R(10)), "fp-over-ten"), cand(R(bottom, top), "fp-inverted"), cand(p, "fp-not-divided")];
  if (g > 1) cands.unshift({ value: f, errorType: "fp-not-simplified", as: { display: `${top}/${bottom}`, math: `\\frac{${top}}{${bottom}}` } });
  const steps: SolutionStep[] = [{ message: { key: places ? "fp.step.over100.decimal" : "fp.step.over100" }, math: places ? `\\frac{${decLatex(p)}}{100}=\\frac{${top}}{${bottom}}` : `\\frac{${top}}{100}` }];
  if (g > 1) steps.push({ message: { key: "fp.step.simplify", params: { g } }, math: `\\frac{${top}}{${bottom}}=${ratLatex(f)}` });
  return finish(rng, {
    prompt: variant(rng, "fp.p2f", 3, { p: p.num / p.den }),
    params: { direction: "to-fraction", percent: pd },
    answer: f,
    fmt: "frac",
    equivalence: "reduced",
    candidates: cands,
    pick: { keep: (r) => r.num > 0, allowEquivalent: true },
    solution: steps,
    hint: "hint.fp.p2f",
    minModelled: 2,
  });
}

function matchPercents(rng: Rng, level: number): InstanceBody | null {
  const row = atLevel(PCT, level === 4 ? 3 : level);
  const fs: Rational[] = [];
  for (let t = 0; t < 40 && fs.length < 4; t++) {
    const f = drawFraction(rng, row.dens, row.improper && rng.chance(0.5));
    if (f && !fs.some((g) => eq(g, f)) && decText(pctOf(f)) !== null) fs.push(f);
  }
  if (fs.length < 4) return null;
  // The decoy: one fraction multiplied by 10 instead of 100.
  const victim = rng.pick(fs);
  const decoy = rational.mul(victim, R(10));
  if (decText(decoy) === null || fs.some((f) => eq(pctOf(f), decoy))) return null;
  const right = rng.shuffle([...fs.map(pctOf), decoy]);
  const pairs = fs.map((f) => right.findIndex((r) => eq(r, pctOf(f))));
  if (pairs.every((p, i) => p === i)) return null;
  return {
    prompt: variant(rng, "fp.match", 3),
    params: { kind: "match", fractions: fs.map(ratText), percents: right.map((r) => decText(r)) },
    answer: {
      kind: "match",
      left: fs.map((f) => ({ display: ratText(f), math: ratLatex(f) })),
      right: right.map((r) => ({ display: `${decText(r)} %`, math: `${decLatex(r)}\\,\\%` })),
      pairs,
    },
    distractors: [],
    hints: { general: { key: "hint.fp.f2p" } },
    solution: [
      { message: { key: "fp.step.each" } },
      ...fs.map((f) => ({ message: { key: "fp.step.pair" }, math: `${ratLatex(f)}\\times 100=${decLatex(pctOf(f))}\\,\\%` })),
      { message: { key: "fp.step.decoy" }, math: `${decLatex(decoy)}\\,\\%` },
    ],
  };
}
