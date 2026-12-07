/**
 * Numeral systems: Roman numerals (both directions, with the vinculum for thousands at the hardest level of the
 * reading exercise), binary to decimal and back, and numbers written in other bases (3 to 9, and 16) to decimal.
 * Every value is a whole number.
 */
import { defineExercise, OPEN_FIRST, rat } from "@exammaker/core";
import type { Distractor, InstanceBody, Rng, SolutionStep } from "@exammaker/core";
import { type Cand, atLevel, cand, finish, variant } from "@exammaker/kit-math/kit";

// ---------------------------------------------------------------------------------------------
// Roman numerals

const ROMAN_TABLE: [number, string][] = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];
const SYMBOL: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

/** Standard Roman numeral of 1..3999. */
export function toRoman(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 3999) throw new RangeError(`toRoman: ${n}`);
  let out = "";
  for (const [v, s] of ROMAN_TABLE)
    while (n >= v) {
      out += s;
      n -= v;
    }
  return out;
}

/** Roman numeral of each place (thousands, hundreds, tens, units), "" for a zero digit. */
function romanGroups(n: number): { place: number; digit: number; roman: string }[] {
  const out: { place: number; digit: number; roman: string }[] = [];
  for (const place of [1000, 100, 10, 1]) {
    const digit = Math.floor(n / place) % 10;
    if (digit) out.push({ place, digit, roman: toRoman(digit * place) });
  }
  return out;
}

/** Subtractive pairs (IV, IX, XL, XC, CD, CM) in a standard numeral. */
const subtractivePairs = (n: number) => romanGroups(n).filter((g) => g.digit === 4 || g.digit === 9).length;

/** Value read by adding every symbol, ignoring the subtractive rule (IX read as 11). */
const additiveValue = (r: string) => [...r].reduce((s, c) => s + SYMBOL[c]!, 0);

/** Value read with the standard rule, but with one symbol given another symbol's value (L read as 500, or D as 50). */
function swappedValue(r: string, from: string, to: string): number | null {
  if (!r.includes(from)) return null;
  const vals = [...r].map((c) => (c === from ? SYMBOL[to]! : SYMBOL[c]!));
  let s = 0;
  for (let i = 0; i < vals.length; i++) s += vals[i]! < (vals[i + 1] ?? 0) ? -vals[i]! : vals[i]!;
  return s;
}

const romanMath = (r: string) => `\\mathrm{${r}}`;
const literal = (r: string) => ({ key: "roman.numeral", params: { r } });

/** Ranges of the reading exercise per level; level 4 writes the thousands with a bar over them (×1000). */
const ROMAN_READ: { lo: number; hi: number; pairs?: number }[] = [
  { lo: 4, hi: 39 },
  { lo: 40, hi: 399 },
  { lo: 400, hi: 3999 },
  { lo: 1000, hi: 3999, pairs: 2 },
  { lo: 4001, hi: 99_999 },
];

export const romanToArabic = defineExercise({
  id: "numeration.roman-to-arabic",
  topic: "arithmetic.numeral-systems",
  tags: ["roman-numerals", "numeral-systems", "whole-numbers"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Read a Roman numeral and write it in Arabic numerals. Level 0: up to XXXIX; level 1: up to CCCXCIX (L, C, XL, XC); level 2: up to MMMCMXCIX (D, M, CD, CM); level 3: at least two subtractive pairs (MCMXLIV); level 4: 4001 to 99 999, the thousands under a bar (vinculum, ×1000).",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = atLevel(ROMAN_READ, level);
    const n = rng.int(L.lo, L.hi);
    const thousands = level === 4 ? Math.floor(n / 1000) : 0, rest = level === 4 ? n % 1000 : n;
    if (level === 4 && (thousands < 4 || rest === 0)) return null;
    if (L.pairs && subtractivePairs(rest) < L.pairs) return null;
    if (level < 4 && level > 0 && subtractivePairs(rest) === 0 && rng.chance(0.6)) return null; // favour numerals with a subtractive pair
    const top = thousands ? toRoman(thousands) : "", low = toRoman(rest);
    const math = `${top ? `\\overline{\\mathrm{${top}}}` : ""}${romanMath(low)}`;

    const cands: Cand[] = [];
    const add = additiveValue(low) + (thousands ? 1000 * additiveValue(top) : 0);
    if (add !== n) cands.push(cand(add, "roman-added-subtractive"));
    for (const [from, to] of [
      ["L", "D"],
      ["D", "L"],
      ["V", "X"],
    ] as const) {
      const v = swappedValue(low, from, to);
      if (v !== null) cands.push(cand(thousands * 1000 + v, "roman-symbol-value"));
    }
    if (thousands) {
      cands.push(cand(thousands + rest, "roman-vinculum"), cand(thousands * 100 + rest, "roman-vinculum"));
    }
    const solution: SolutionStep[] = [];
    if (thousands) solution.push({ message: { key: "roman.step.vinculum", params: { r: top, v: thousands } }, math: `\\overline{\\mathrm{${top}}}=${thousands}\\times 1000=${thousands * 1000}` });
    const groups = romanGroups(rest);
    solution.push({ message: { key: "roman.step.groups" }, math: groups.map((g) => `\\mathrm{${g.roman}}=${g.digit * g.place}`).join(",\\quad ") });
    solution.push({ message: { key: "roman.step.add" }, math: `${[...(thousands ? [String(thousands * 1000)] : []), ...groups.map((g) => String(g.digit * g.place))].join("+")}=${n}` });
    return finish(rng, {
      prompt: variant(rng, "roman.read.prompt", 4),
      math,
      params: { kind: thousands ? "vinculum" : "standard", ...(thousands && { thousands: top }), roman: low },
      answer: rat(n),
      fmt: "frac",
      candidates: cands,
      solution,
      hint: thousands ? "hint.roman.vinculum" : "hint.roman.read",
    });
  },
});

/** The numeral with every subtractive pair written as four (or nine) repeated symbols: IV → IIII, XC → LXXXX. */
function repeatedForm(n: number): string {
  const FOURS: Record<string, string> = { IV: "IIII", IX: "VIIII", XL: "XXXX", XC: "LXXXX", CD: "CCCC", CM: "DCCCC" };
  return romanGroups(n)
    .map((g) => FOURS[g.roman] ?? g.roman)
    .join("");
}

/** A subtractive pair written the wrong way round (IV → VI), so the numeral means another number. */
function reversedPair(rng: Rng, n: number): string | null {
  const gs = romanGroups(n);
  const idx = gs.map((g, i) => (g.digit === 4 || g.digit === 9 ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return null;
  const k = rng.pick(idx);
  return gs.map((g, i) => (i === k ? [...g.roman].reverse().join("") : g.roman)).join("");
}

/** Shortcuts that break the rule "only I, X, C subtract, and only from the next two symbols": 99 → IC, 490 → XD. */
function illegalShortcut(n: number): string | null {
  const SHORT: [number, number, string][] = [
    [100, 99, "IC"],
    [100, 49, "IL"],
    [100, 95, "VC"],
    [100, 45, "VL"],
    [1000, 990, "XM"],
    [1000, 490, "XD"],
    [1000, 999, "IM"],
    [1000, 499, "ID"],
  ];
  for (const [mod, v, s] of SHORT) {
    if (n % mod !== v) continue;
    const head = n - v;
    return `${head ? toRoman(head) : ""}${s}`;
  }
  return null;
}

/** The numeral with one place left out (MCMIV for 1944). */
function missingGroup(rng: Rng, n: number): string | null {
  const gs = romanGroups(n);
  if (gs.length < 2) return null;
  const k = rng.int(1, gs.length - 1);
  return gs.filter((_, i) => i !== k).map((g) => g.roman).join("");
}

/** Numbers from 1000 to 3999 with at least two subtractive pairs and, for `long`, at least nine symbols (MMMDCCCXCIV). */
const hardRoman = (long: boolean) => {
  const out: number[] = [];
  for (let n = 1000; n <= 3999; n++) if (subtractivePairs(n) >= 2 && (!long || toRoman(n).length >= 9)) out.push(n);
  return out;
};
/** Writing levels: ranges as in the reading exercise, then two subtractive pairs, then long numerals with two or three. */
const ROMAN_WRITE: ({ lo: number; hi: number } | { from: number[] })[] = [{ lo: 4, hi: 39 }, { lo: 40, hi: 399 }, { lo: 400, hi: 3999 }, { from: hardRoman(false) }, { from: hardRoman(true) }];

export const arabicToRoman = defineExercise({
  id: "numeration.arabic-to-roman",
  topic: "arithmetic.numeral-systems",
  tags: ["roman-numerals", "numeral-systems", "whole-numbers"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Write a number in Roman numerals. Level 0: up to 39; level 1: up to 399; level 2: up to 3999; level 3: numbers with at least two subtractive pairs (1944 = MCMXLIV); level 4: long numerals (nine symbols or more) with two or three subtractive pairs (3894 = MMMDCCCXCIV). Wrong options repeat a symbol four times, reverse a pair, use a forbidden shortcut (IC for 99) or leave a place out.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = atLevel(ROMAN_WRITE, level);
    const n = "from" in L ? rng.pick(L.from) : rng.int(L.lo, L.hi);
    const pairs = subtractivePairs(n);
    if (level > 0 && pairs === 0 && rng.chance(0.6)) return null;
    const answer = toRoman(n);

    const wrong: [string | null, string][] = [
      [pairs ? repeatedForm(n) : null, "roman-repeated-four"],
      [reversedPair(rng, n), "roman-reversed-pair"],
      [illegalShortcut(n), "roman-illegal-subtraction"],
      [missingGroup(rng, n), "roman-missing-place"],
    ];
    const distractors: Distractor[] = [];
    const seen = new Set([answer]);
    for (const [r, errorType] of rng.shuffle(wrong)) {
      if (!r || seen.has(r) || distractors.length === 3) continue;
      seen.add(r);
      distractors.push({ display: r, displayMessage: literal(r), errorType });
    }
    for (const d of rng.shuffle([1, -1, 10, -10, 5, -5, 100])) {
      if (distractors.length === 3) break;
      const m = n + d;
      if (m < 1 || m > 3999) continue;
      const r = toRoman(m);
      if (seen.has(r)) continue;
      seen.add(r);
      distractors.push({ display: r, displayMessage: literal(r), errorType: "arithmetic" });
    }
    if (distractors.length < 3 || (level > 0 && distractors.filter((d) => d.errorType !== "arithmetic").length < 2)) return null;

    const hints: InstanceBody["hints"] = { general: { key: "hint.roman.write" } };
    for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };
    const groups = romanGroups(n);
    return {
      prompt: variant(rng, "roman.write.prompt", 4, { n: String(n) }),
      params: { kind: pairs >= 2 ? "pairs" : "standard", n },
      answer: { kind: "keyword", accepted: [answer], display: answer, displayMessage: literal(answer) },
      distractors,
      hints,
      solution: [
        { message: { key: "roman.step.split" }, math: `${n}=${groups.map((g) => g.digit * g.place).join("+")}` },
        { message: { key: "roman.step.each" }, math: groups.map((g) => `${g.digit * g.place}=\\mathrm{${g.roman}}`).join(",\\quad ") },
        { message: { key: "roman.step.join" }, math: `${n}=${romanMath(answer)}` },
      ],
    };
  },
});

// ---------------------------------------------------------------------------------------------
// Positional systems: binary and other bases

const DIGITS = "0123456789ABCDEF";
/** Digits of n in base b, most significant first ("1011"). */
export function toBase(n: number, b: number): string {
  if (n === 0) return "0";
  let s = "";
  while (n > 0) {
    s = DIGITS[n % b]! + s;
    n = Math.floor(n / b);
  }
  return s;
}
const fromBase = (s: string, b: number) => [...s].reduce((v, c) => v * b + DIGITS.indexOf(c), 0);

/** Expansion by place value: 1·2³ + 0·2² + 1·2¹ + 1·2⁰ (only the non-zero digits when there are many). */
function expansionTex(s: string, b: number): string {
  const terms = [...s].map((c, i) => ({ d: DIGITS.indexOf(c), e: s.length - 1 - i })).filter((t) => t.d !== 0);
  return terms.map((t) => `${t.d === 1 && b === 2 ? "" : `${t.d}\\cdot `}${b}^{${t.e}}`).join("+");
}
const valuesTex = (s: string, b: number) =>
  [...s]
    .map((c, i) => DIGITS.indexOf(c) * b ** (s.length - 1 - i))
    .filter((v) => v !== 0)
    .join("+");

/** Bits per level when reading binary. */
const BIN_READ: [number, number][] = [
  [3, 5],
  [6, 8],
  [9, 12],
  [13, 16],
  [17, 20],
];

/** Random digit string of `len` digits in base b, leading digit not 0. */
const digitString = (rng: Rng, len: number, b: number) => DIGITS[rng.int(1, b - 1)]! + Array.from({ length: len - 1 }, () => DIGITS[rng.int(0, b - 1)]!).join("");

/** Mistakes when reading a base-b numeral: digits read from the wrong end, places counted from b¹, read as decimal. */
function readingMistakes(s: string, b: number): Cand[] {
  const out: Cand[] = [];
  const rev = [...s].reverse().join("").replace(/^0+/, "");
  if (rev) out.push(cand(fromBase(rev, b), "base-reversed-digits"));
  out.push(cand(fromBase(s, b) * b, "base-place-from-one"));
  if (s.length > 1) out.push(cand(Math.floor(fromBase(s, b) / b), "base-dropped-place"));
  if (/^[0-9]+$/.test(s) && s.length <= 6) out.push(cand(Number(s), "base-read-as-decimal"));
  return out;
}

export const binaryToDecimal = defineExercise({
  id: "numeration.binary-to-decimal",
  topic: "arithmetic.numeral-systems",
  tags: ["binary", "base-2", "numeral-systems", "place-value"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Write a binary number (base 2) in the decimal system. Level 0: 3 to 5 bits; level 1: 6 to 8 bits; level 2: 9 to 12 bits; level 3: 13 to 16 bits; level 4: 17 to 20 bits. Wrong options read the bits from the wrong end, count places from 2¹, or drop the last bit.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const [lo, hi] = atLevel(BIN_READ, level);
    const s = digitString(rng, rng.int(lo, hi), 2);
    const ones = [...s].filter((c) => c === "1").length;
    if (ones < Math.min(3, s.length - 1) || ones === s.length) return null;
    const n = fromBase(s, 2);
    return finish(rng, {
      prompt: variant(rng, "bin.read.prompt", 4),
      math: `${s}_{2}`,
      params: { kind: "binary", digits: s, base: 2 },
      answer: rat(n),
      fmt: "frac",
      candidates: readingMistakes(s, 2),
      solution: [
        { message: { key: "base.step.places", params: { b: 2 } }, math: `${s}_{2}=${expansionTex(s, 2)}` },
        { message: { key: "base.step.add" }, math: `${valuesTex(s, 2)}=${n}` },
      ],
      hint: "hint.bin.read",
      minModelled: 2,
    });
  },
});

/** Decimal ranges per level when writing binary. */
const BIN_WRITE: [number, number][] = [
  [5, 31],
  [32, 255],
  [256, 1023],
  [1024, 16_383],
  [16_384, 262_143],
];

const binaryOption = (s: string, errorType: string): Distractor => ({ display: s, math: `${s}_{2}`, errorType });

export const decimalToBinary = defineExercise({
  id: "numeration.decimal-to-binary",
  topic: "arithmetic.numeral-systems",
  tags: ["binary", "base-2", "numeral-systems", "place-value"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Write a decimal number in binary (base 2) by repeated division by 2. Level 0: 5 to 31; level 1: 32 to 255; level 2: 256 to 1023; level 3: 1024 to 16 383; level 4: 16 384 to 262 143. Wrong options read the remainders from top to bottom, lose a 0, or skip a power of 2.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const [lo, hi] = atLevel(BIN_WRITE, level);
    const n = rng.int(lo, hi);
    const s = toBase(n, 2);
    const rev = [...s].reverse().join("");
    if (rev === s || !s.includes("0") || [...s].filter((c) => c === "1").length < 3) return null;

    const wrong: [string | null, string][] = [[rev, "base-remainders-forward"]];
    const zeros = [...s].map((c, i) => (c === "0" ? i : -1)).filter((i) => i >= 0);
    const z = rng.pick(zeros);
    wrong.push([s.slice(0, z) + s.slice(z + 1), "base-lost-zero"]);
    const ones = [...s].map((c, i) => (c === "1" && i > 0 ? i : -1)).filter((i) => i >= 0);
    const o = rng.pick(ones);
    wrong.push([`${s.slice(0, o)}0${s.slice(o + 1)}`, "base-missed-power"]);
    wrong.push([`${s}0`, "base-extra-place"]);
    const distractors: Distractor[] = [];
    const seen = new Set([s]);
    for (const [r, e] of rng.shuffle(wrong)) {
      if (!r || seen.has(r) || distractors.length === 3) continue;
      seen.add(r);
      distractors.push(binaryOption(r, e));
    }
    if (distractors.length < 3) return null;
    const hints: InstanceBody["hints"] = { general: { key: "hint.bin.write" } };
    for (const d of distractors) hints[d.errorType] = { key: `hint.${d.errorType}` };

    // Repeated division by 2: one line per step, shown in full only while it stays short.
    const steps: string[] = [];
    for (let q = n; q > 0; q = Math.floor(q / 2)) steps.push(`${q}=2\\cdot ${Math.floor(q / 2)}+${q % 2}`);
    return {
      prompt: variant(rng, "bin.write.prompt", 4, { n: String(n) }),
      params: { kind: "binary", n, base: 2 },
      answer: { kind: "expression", canonical: s, display: s, math: `${s}_{2}`, equivalence: "normalized-string" },
      distractors,
      hints,
      solution: [
        { message: { key: "bin.step.divide" }, math: steps.length <= 9 ? steps.join(",\\quad ") : `${steps.slice(0, 4).join(",\\quad ")},\\ \\dots,\\ ${steps.slice(-2).join(",\\quad ")}` },
        { message: { key: "bin.step.read" }, math: `${n}=${s}_{2}` },
        { message: { key: "base.step.check" }, math: `${valuesTex(s, 2)}=${n}` },
      ],
    };
  },
});

/** Bases and number of digits per level; hexadecimal (A–F) from level 3. */
const BASE_LEVELS: { bases: number[]; digits: [number, number] }[] = [
  { bases: [3, 4, 5], digits: [3, 3] },
  { bases: [3, 4, 5, 6, 7, 8], digits: [3, 4] },
  { bases: [3, 4, 5, 6, 7, 8, 9], digits: [4, 5] },
  { bases: [6, 7, 8, 9, 16], digits: [3, 5] },
  { bases: [5, 7, 8, 9, 12, 16], digits: [5, 6] },
];

export const baseToDecimal = defineExercise({
  id: "numeration.base-to-decimal",
  topic: "arithmetic.numeral-systems",
  tags: ["bases", "numeral-systems", "place-value"],
  curriculum: ["CO.MEN.6.PNS"],
  description:
    "Write a number given in another base in the decimal system. Level 0: bases 3 to 5, three digits; level 1: bases 3 to 8, three or four digits; level 2: bases 3 to 9, four or five digits; level 3: bases 6 to 9 and 16 (A–F); level 4: five or six digits, including bases 12 and 16.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = atLevel(BASE_LEVELS, level);
    const b = rng.pick(L.bases);
    const hi = b === 16 ? Math.min(L.digits[1], 4) : L.digits[1];
    const len = rng.int(Math.min(L.digits[0], hi), hi);
    const s = digitString(rng, len, b);
    if ([...s].filter((c) => c !== "0").length < 2) return null;
    if (b > 10 && !/[A-F]/.test(s)) return null;
    const n = fromBase(s, b);
    if (!Number.isSafeInteger(n)) return null;
    const cands = readingMistakes(s, b);
    if (/[A-F]/.test(s)) {
      const letter = s.split("").find((c) => c >= "A")!;
      cands.push(cand(fromBase(s.replace(letter, DIGITS[DIGITS.indexOf(letter) + 1]!), b), "base-letter-value"));
    }
    return finish(rng, {
      prompt: variant(rng, "base.read.prompt", 4, { b }),
      math: `${s}_{${b}}`,
      params: { kind: b === 16 ? "hex" : b > 10 ? "letters" : "digits", digits: s, base: b },
      answer: rat(n),
      fmt: "frac",
      candidates: cands,
      solution: [
        ...(b > 10 ? [{ message: { key: "base.step.letters" } }] : []),
        { message: { key: "base.step.places", params: { b } }, math: `${s}_{${b}}=${expansionTex(s, b)}` },
        { message: { key: "base.step.add" }, math: `${valuesTex(s, b)}=${n}` },
      ],
      hint: "hint.base.read",
      minModelled: 2,
    });
  },
});

export const numeration = [romanToArabic, arabicToRoman, binaryToDecimal, decimalToBinary, baseToDecimal];
