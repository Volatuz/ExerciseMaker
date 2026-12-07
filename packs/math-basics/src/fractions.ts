/**
 * Fractions: equivalent fractions, simplifying, comparing, mixed numbers, the four operations, powers and roots,
 * combined operations and word problems. Answers are fractions in lowest terms (or integers and mixed numbers).
 */
import { defineExercise, OPEN_FIRST, rat, rational, ratLatex, ratText, STANDARD_FORMATS } from "@exammaker/core";
import type { InstanceBody, Rational, Rng, SelectOption, SolutionStep } from "@exammaker/core";
import { type Cand, R, cand, fracAscii, fracTex, finish, gcd, lcm, orderBody, orderSteps, showLatex, variant } from "@exammaker/kit-math/kit";

const { add, sub, mul, div, eq, neg } = rational;

const CALC = (rng: Rng) => variant(rng, "calc.prompt", 4);
const pos = { keep: (r: Rational) => r.num > 0 };
const one = R(1);

/** Proper fraction n/d with 1 <= n < d, d in [dLo, dHi]; reduced if `reduced`. */
function proper(rng: Rng, dLo: number, dHi: number, reduced = true): Rational | null {
  const d = rng.int(dLo, dHi), n = rng.int(1, d - 1);
  if (reduced && gcd(n, d) !== 1) return null;
  return { num: n, den: d };
}

const fr = (r: Rational) => `\\frac{${r.num}}{${r.den}}`;
/** n/d as written (not reduced), sign in front: -\frac{10}{28}. */
const sfrac = (n: number, d: number) => `${n < 0 ? "-" : ""}\\frac{${Math.abs(n)}}{${d}}`;
/** Unreduced fraction as a distractor that shows exactly as written. */
const raw = (n: number, d: number, errorType: string): Cand | null => (d === 0 ? null : { value: rat(n, d), errorType, as: { display: `${n < 0 ? "−" : ""}${Math.abs(n)}/${d}`, math: `${n < 0 ? "-" : ""}\\frac{${Math.abs(n)}}{${d}}` } });
const some = (xs: (Cand | null)[]): Cand[] => xs.filter((x): x is Cand => x !== null);
const simplifyStep = (unreduced: [number, number], r: Rational): SolutionStep[] =>
  gcd(unreduced[0], unreduced[1]) === 1 || unreduced[1] === 0 ? [] : [{ message: { key: "frac.step.simplify" }, math: `${sfrac(unreduced[0], unreduced[1])}=${ratLatex(r)}` }];

/**
 * Multi-select: which fractions are equivalent to a/b? Right options multiply or divide both terms by the same
 * number; wrong ones model the usual mistakes (adding or subtracting the same number to both terms, scaling only
 * one term, swapping the terms).
 */
function selectEquivalent(rng: Rng, level: number): InstanceBody | null {
  const base = proper(rng, 2, level === 2 ? 9 : 7);
  if (!base) return null;
  // Level 0 asks about a fraction in lowest terms; levels 1 and 2 about one that can be simplified.
  const s = level === 0 ? 1 : rng.int(2, level === 2 ? 4 : 3);
  const given: [number, number] = [base.num * s, base.den * s];
  const options = level === 0 ? 4 : level === 1 ? 5 : 6;
  const rightCount = level === 2 ? rng.int(2, 3) : 2;
  const right: [number, number][] = [];
  const multiples = rng.shuffle([2, 3, 4, 5, 6, 7, 8].filter((m) => m !== s));
  // At levels 1 and 2 the simplest form is always one of the right options.
  if (level > 0) right.push([base.num, base.den]);
  for (const m of multiples) if (right.length < rightCount) right.push([base.num * m, base.den * m]);
  const wrong: { f: [number, number]; errorType: string }[] = [];
  const k = rng.int(1, 4);
  const tryWrong = (f: [number, number], errorType: string) => {
    if (f[0] <= 0 || f[1] <= 0 || f[0] * given[1] === f[1] * given[0]) return;
    if ([...right, ...wrong.map((w) => w.f), given].some((g) => g[0] === f[0] && g[1] === f[1])) return;
    wrong.push({ f, errorType });
  };
  for (const c of rng.shuffle([
    { f: [given[0] + k, given[1] + k] as [number, number], errorType: "frac-additive" },
    { f: [given[0] - k, given[1] - k] as [number, number], errorType: "frac-subtracted" },
    { f: [given[0] * (k + 1), given[1]] as [number, number], errorType: "frac-one-term" },
    { f: [given[0], given[1] * (k + 1)] as [number, number], errorType: "frac-one-term" },
    { f: [given[1], given[0]] as [number, number], errorType: "frac-inverted" },
    { f: [base.num + 1, base.den] as [number, number], errorType: "frac-one-term" },
    { f: [base.num * 2 + 1, base.den * 2] as [number, number], errorType: "frac-one-term" },
  ]))
    if (wrong.length < options - right.length) tryWrong(c.f, c.errorType);
  if (wrong.length < options - right.length) return null;
  const all = rng.shuffle([...right.map((f) => ({ f, correct: true as const })), ...wrong.map((w) => ({ f: w.f, correct: false as const, errorType: w.errorType }))]);
  const hints: InstanceBody["hints"] = { general: { key: "hint.frac.eq" } };
  for (const w of wrong) hints[w.errorType] = { key: `hint.${w.errorType}` };
  const g = (f: [number, number]) => `\\frac{${f[0]}}{${f[1]}}`;
  return {
    prompt: variant(rng, "frac.eq.select.prompt", 3),
    math: g(given),
    params: { kind: "select", given, options: all.map((o) => o.f) },
    answer: {
      kind: "select",
      options: all.map((o) => ({ display: `${o.f[0]}/${o.f[1]}`, math: g(o.f), correct: o.correct, ...(!o.correct && { errorType: o.errorType }) })),
    },
    distractors: [],
    hints,
    solution: [
      ...(s > 1 ? [{ message: { key: "frac.eq.select.step.simplest", params: { k: s } }, math: `${g(given)}=${g([base.num, base.den])}` }] : []),
      // The simplest form itself needs no equation; the other right options reduce to it.
      { message: { key: "frac.eq.select.step.right" }, math: right.map((f) => (f[0] === base.num && f[1] === base.den ? g(f) : `${g(f)}=${g([base.num, base.den])}`)).join(",\\quad ") },
      { message: { key: "frac.eq.select.step.wrong" }, math: wrong.map((w) => g(w.f)).join(",\\quad ") },
    ],
  };
}

// ---------------------------------------------------------------------------------------------
// fractions.equivalent

export const fractionEquivalent = defineExercise({
  id: "fractions.equivalent",
  topic: "arithmetic.fractions",
  tags: ["fractions", "equivalent-fractions", "amplification", "simplification"],
  curriculum: ["US.CCSS.4.NF.A.1"],
  description:
    "Find the missing term of two equivalent fractions. Level 0: multiply both terms by the same number; level 1: divide both terms; level 2: go through the simplest form. In the multi-select format: tick every fraction equivalent to a given one (level 0: 4 options from a fraction in lowest terms; level 1: 5 options from one that can be simplified; level 2: 6 options).",
  levels: 3,
  formats: ["multi-select", ...STANDARD_FORMATS],
  generate({ rng, level, format }) {
    if (format === "multi-select") return selectEquivalent(rng, level);
    const base = proper(rng, 2, level === 2 ? 9 : 10);
    if (!base) return null;
    let left: [number, number], right: [number, number], missing: "num" | "den", value: number, steps: SolutionStep[], kind: string;
    missing = rng.chance(0.5) ? "num" : "den";
    if (level === 0) {
      kind = "amplify";
      const k = rng.int(2, 6);
      left = [base.num, base.den];
      right = [base.num * k, base.den * k];
      steps = [{ message: { key: "frac.eq.step.multiply", params: { k } }, math: `\\frac{${left[0]}\\times ${k}}{${left[1]}\\times ${k}}=\\frac{${right[0]}}{${right[1]}}` }];
    } else if (level === 1) {
      kind = "simplify";
      const k = rng.int(2, 9);
      left = [base.num * k, base.den * k];
      right = [base.num, base.den];
      steps = [{ message: { key: "frac.eq.step.divide", params: { k } }, math: `\\frac{${left[0]}\\div ${k}}{${left[1]}\\div ${k}}=\\frac{${right[0]}}{${right[1]}}` }];
    } else {
      kind = "via-simplest";
      const k = rng.int(2, 6), m = rng.int(2, 9);
      if (k === m) return null;
      left = [base.num * k, base.den * k];
      right = [base.num * m, base.den * m];
      steps = [
        { message: { key: "frac.eq.step.divide", params: { k } }, math: `\\frac{${left[0]}}{${left[1]}}=\\frac{${base.num}}{${base.den}}` },
        { message: { key: "frac.eq.step.multiply", params: { k: m } }, math: `\\frac{${base.num}}{${base.den}}=\\frac{${right[0]}}{${right[1]}}` },
      ];
    }
    value = missing === "num" ? right[0] : right[1];
    const known = missing === "num" ? right[1] : right[0];
    const shownRight = missing === "num" ? `\\frac{\\square}{${known}}` : `\\frac{${known}}{\\square}`;
    // Additive reasoning: add to one term what was added to the other.
    const additive = missing === "num" ? left[0] + (known - left[1]) : left[1] + (known - left[0]);
    const factor = missing === "num" ? R(known, left[1]) : R(known, left[0]);
    const swapped = missing === "num" ? R(left[1] * known, left[0]) : R(left[0] * known, left[1]);
    return finish(rng, {
      prompt: variant(rng, "frac.eq.prompt", 3),
      math: `\\frac{${left[0]}}{${left[1]}}=${shownRight}`,
      params: { kind, left, right: missing === "num" ? [null, known] : [known, null] },
      answer: R(value),
      fmt: "frac",
      candidates: [cand(additive, "frac-additive"), cand(factor, "frac-factor-only"), cand(swapped, "frac-cross-wrong")],
      pick: { keep: (r) => r.den === 1 && r.num > 0 },
      solution: steps,
      hint: "hint.frac.eq",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// fractions.simplify

const isPrime = (n: number) => n > 1 && Array.from({ length: Math.floor(Math.sqrt(n)) - 1 }, (_, i) => i + 2).every((d) => n % d !== 0);

/** Why a reducible fraction might pass for one in lowest terms: both terms odd, or a prime numerator that divides the denominator. */
export function reducibleTrap(a: number, b: number): string {
  if (a % 2 === 1 && b % 2 === 1) return "frac-odd-reducible";
  if (isPrime(a) && b % a === 0) return "frac-prime-numerator";
  return "frac-common-factor";
}

/** Option count and largest denominator per level; level 2 adds improper fractions. */
const LOWEST = [
  { options: 5, maxDen: 20 },
  { options: 6, maxDen: 40 },
  { options: 6, maxDen: 60 },
];

/** Multi-select: tick every fraction already in lowest terms. The wrong ones share a factor that is easy to miss. */
function selectLowestTerms(rng: Rng, level: number): InstanceBody | null {
  const { options, maxDen } = LOWEST[level]!;
  const draw = (ok: (a: number, b: number) => boolean): [number, number] | null => {
    for (let t = 0; t < 400; t++) {
      const b = rng.int(4, maxDen), a = level === 2 ? rng.int(2, 2 * b) : rng.int(2, b - 1);
      if (a !== b && ok(a, b)) return [a, b];
    }
    return null;
  };
  const right = rng.int(2, 3);
  const wanted: ((a: number, b: number) => boolean)[] = [
    ...Array<(a: number, b: number) => boolean>(right).fill((a, b) => gcd(a, b) === 1 && a > 1),
    // At least one trap of each kind a student is likely to miss, then any reducible fraction.
    (a, b) => gcd(a, b) > 1 && reducibleTrap(a, b) === "frac-odd-reducible",
    (a, b) => gcd(a, b) > 1 && reducibleTrap(a, b) === (level === 0 ? "frac-common-factor" : "frac-prime-numerator"),
    ...Array<(a: number, b: number) => boolean>(options - right - 2).fill((a, b) => gcd(a, b) > 1),
  ];
  const pairs: [number, number][] = [];
  for (const ok of wanted) {
    const f = draw((a, b) => ok(a, b) && !pairs.some(([c, d]) => c === a && d === b));
    if (!f) return null;
    pairs.push(f);
  }
  const shown = rng.shuffle(pairs);
  const opts: SelectOption[] = shown.map(([a, b]) => (gcd(a, b) === 1 ? { display: `${a}/${b}`, math: `\\frac{${a}}{${b}}`, correct: true } : { display: `${a}/${b}`, math: `\\frac{${a}}{${b}}`, correct: false, errorType: reducibleTrap(a, b) }));
  const hints: InstanceBody["hints"] = { general: { key: "hint.frac.lowest" } };
  for (const o of opts) if (o.errorType) hints[o.errorType] = { key: `hint.${o.errorType}` };
  return {
    prompt: variant(rng, "frac.lowest.prompt", 3),
    params: { kind: "select", options: shown },
    answer: { kind: "select", options: opts },
    distractors: [],
    hints,
    solution: [
      { message: { key: "frac.lowest.step.rule" } },
      ...shown.map(([a, b]): SolutionStep => {
        const g = gcd(a, b);
        return g === 1
          ? { message: { key: "frac.lowest.step.yes", params: { f: `${a}/${b}` } }, math: `\\gcd(${a}, ${b})=1` }
          : { message: { key: "frac.lowest.step.no", params: { f: `${a}/${b}`, g } }, math: `\\gcd(${a}, ${b})=${g},\\ \\frac{${a}}{${b}}=\\frac{${a / g}}{${b / g}}` };
      }),
    ],
  };
}

export const fractionSimplify = defineExercise({
  id: "fractions.simplify",
  topic: "arithmetic.fractions",
  tags: ["fractions", "simplification", "gcd"],
  curriculum: ["US.CCSS.4.NF.A.1"],
  description:
    "Simplify a fraction to lowest terms (the answer must be fully reduced). Level 0: small common factors; level 1: larger common factors; level 2: improper and negative fractions.",
  levels: 3,
  formats: [...OPEN_FIRST, "multi-select"],
  generate({ rng, level, format }) {
    if (format === "multi-select") return selectLowestTerms(rng, level);
    const q = rng.int(2, level === 0 ? 10 : level === 1 ? 15 : 20);
    const p = level === 2 ? rng.int(1, 2 * q) : rng.int(1, q - 1);
    if (gcd(p, q) !== 1 || p === q) return null;
    const g = level === 0 ? rng.int(2, 5) : rng.int(level === 1 ? 4 : 6, level === 1 ? 15 : 20);
    const sign = level === 2 && rng.chance(0.4) ? -1 : 1;
    const a = sign * p * g, b = q * g;
    const answer = R(a, b);
    const divisors = Array.from({ length: g - 2 }, (_, i) => i + 2).filter((d) => g % d === 0);
    const k = rng.int(1, Math.min(p, q) - 1 || 1);
    return finish(rng, {
      prompt: variant(rng, "frac.simp.prompt", 3),
      math: `${sign < 0 ? "-" : ""}\\frac{${Math.abs(a)}}{${b}}`,
      params: { a, b },
      answer,
      fmt: "frac",
      equivalence: "reduced",
      candidates: some([
        divisors.length ? raw(a / divisors[divisors.length - 1]!, b / divisors[divisors.length - 1]!, "frac-partial-simplify") : null,
        divisors.length ? raw(a / divisors[0]!, b / divisors[0]!, "frac-partial-simplify") : null,
        cand(R(sign * q, p), "frac-inverted"),
        Math.abs(a) - k * g > 0 ? raw(a - sign * k * g, b - k * g, "frac-subtracted") : null,
        cand(R(sign * p, b), "frac-divided-one-term"),
      ]),
      pick: { allowEquivalent: true },
      solution: [
        { message: { key: "frac.simp.step.gcd", params: { a: Math.abs(a), b, g } }, math: `\\gcd(${Math.abs(a)}, ${b})=${g}` },
        { message: { key: "frac.simp.step.divide", params: { g } }, math: `\\frac{${Math.abs(a)}\\div ${g}}{${b}\\div ${g}}=\\frac{${p}}{${q}}` },
      ],
      hint: "hint.frac.simp",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// fractions.compare

export const fractionCompare = defineExercise({
  id: "fractions.compare",
  topic: "arithmetic.fractions",
  tags: ["fractions", "order", "comparison"],
  curriculum: ["US.CCSS.4.NF.A.2"],
  description:
    "Pick the greatest or least of four fractions. Level 0: same denominator or same numerator; level 1: different denominators; level 2: negative and improper fractions; level 3: close fractions (within 0.08 of each other) with denominators from 11 to 40; level 4: close fractions with denominators up to 60, improper and negative. In the order format: put the four fractions in order, from least to greatest or the other way round.",
  levels: 5,
  formats: ["order", ...STANDARD_FORMATS],
  generate({ rng, level, format }) {
    const kind = rng.chance(0.5) ? "greatest" : "least";
    let form: string;
    const fs: Rational[] = [];
    const tryAdd = (r: Rational | null) => {
      if (r && !fs.some((f) => eq(f, r))) fs.push(r);
    };
    if (level === 0) {
      form = rng.chance(0.5) ? "same-den" : "same-num";
      const fixed = form === "same-den" ? rng.int(5, 15) : rng.int(1, 9);
      for (let t = 0; t < 40 && fs.length < 4; t++) {
        const other = form === "same-den" ? rng.int(1, fixed - 1) : rng.int(fixed + 1, fixed + 12);
        const f = form === "same-den" ? { num: other, den: fixed } : { num: fixed, den: other };
        if (!fs.some((x) => x.num === f.num && x.den === f.den)) fs.push(f);
      }
    } else if (level >= 3) {
      // Close fractions: all within 0.08 of a simple target such as 2/3, with two-digit denominators.
      form = level === 3 ? "close" : "close-signed";
      const target = R(rng.int(1, level === 3 ? 8 : 20), rng.int(2, 9));
      const t = target.num / target.den;
      if (t >= (level === 3 ? 1 : 2.5)) return null;
      for (let tries = 0; tries < 80 && fs.length < 4; tries++) {
        const d = rng.int(11, level === 3 ? 40 : 60);
        const n = Math.round(t * d) + rng.int(-1, 1);
        if (n <= 0 || gcd(n, d) !== 1 || Math.abs(n / d - t) > 0.08) continue;
        tryAdd(level === 4 && rng.chance(0.4) ? { num: -n, den: d } : { num: n, den: d });
      }
      if (level === 4 && !fs.some((f) => f.num < 0)) return null;
      // Four decimal places must tell them apart, for the worked solution.
      if (new Set(fs.map((f) => (f.num / f.den).toFixed(4))).size < fs.length) return null;
    } else {
      form = level === 1 ? "different" : "signed";
      for (let t = 0; t < 60 && fs.length < 4; t++) {
        const d = rng.int(2, 12);
        const n = level === 1 ? rng.int(1, d - 1) : rng.int(-2 * d, 2 * d);
        if (n === 0 || gcd(n, d) !== 1) continue;
        tryAdd({ num: n, den: d });
      }
      if (level === 2 && fs.filter((f) => f.num < 0).length < 1) return null;
    }
    if (fs.length < 4) return null;
    const val = (f: Rational) => f.num / f.den;
    const sorted = [...fs].sort((x, y) => val(x) - val(y));
    const answer = kind === "greatest" ? sorted[3]! : sorted[0]!;
    const by = (key: (f: Rational) => number) => [...fs].sort((x, y) => key(x) - key(y));
    const end = kind === "greatest" ? 3 : 0;
    const typed: Cand[] = [cand(sorted[3 - end]!, "frac-reversed-order")];
    if (form !== "same-den") typed.push(cand(by((f) => f.den)[end]!, "frac-bigger-denominator"));
    if (form !== "same-num") typed.push(cand(by((f) => f.num)[end]!, "frac-bigger-numerator"));
    const candidates: Cand[] = [];
    for (const c of [...typed, ...fs.map((f) => cand(f, "frac-compare-misread"))]) {
      if (eq(c.value, answer) || candidates.some((x) => eq(x.value, c.value))) continue;
      candidates.push(c);
    }
    const commonDen = fs.reduce((l, f) => lcm(l, f.den), 1);
    const close = level >= 3;
    if (commonDen > 120 && !close) return null;
    const firstStep: SolutionStep = close
      ? { message: { key: "cmp.frac.step.decimal" }, math: fs.map((f) => `${ratLatex(f)}\\approx ${(f.num / f.den).toFixed(4)}`).join(",\\quad ") }
      : form === "same-den"
        ? { message: { key: "cmp.frac.step.same-den" } }
        : form === "same-num"
          ? { message: { key: "cmp.frac.step.same-num" } }
          : { message: { key: "cmp.frac.step.common", params: { d: commonDen } }, math: fs.map((f) => sfrac((f.num * commonDen) / f.den, commonDen)).join(",\\quad ") };
    if (format === "order") {
      const direction = rng.chance(0.5) ? "asc" : "desc";
      return orderBody({
        values: fs,
        fmt: "frac",
        direction,
        prompt: variant(rng, `cmp.order.prompt.${direction}`, 3),
        params: { kind: "order", direction, form, numbers: fs.map(fracAscii) },
        solution: [firstStep, ...orderSteps({ message: { key: "cmp.frac.step.order" } }, sorted, direction, "frac")],
        hint: "hint.cmp.frac",
      });
    }
    return finish(rng, {
      prompt: variant(rng, `cmp.frac.prompt.${kind}`, 3, { list: fs.map(ratText).join(", ") }),
      math: fs.map(ratLatex).join(",\\quad "),
      params: { kind, form, numbers: fs.map(fracAscii) },
      answer,
      fmt: "frac",
      candidates: candidates.slice(0, 3),
      fallbacks: candidates.slice(3),
      solution: [
        firstStep,
        { message: { key: "cmp.frac.step.order" }, math: sorted.map(ratLatex).join("<") },
        { message: { key: `cmp.step.${kind}` }, math: ratLatex(answer) },
      ],
      hint: "hint.cmp.frac",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// fractions.mixed-numbers

export const fractionMixedNumbers = defineExercise({
  id: "fractions.mixed-numbers",
  topic: "arithmetic.fractions",
  tags: ["fractions", "mixed-numbers", "improper-fractions"],
  curriculum: ["US.CCSS.4.NF.B.3"],
  description:
    "Convert between mixed numbers and improper fractions. Level 0: mixed number to improper fraction; level 1: improper fraction to mixed number; level 2: both directions with negative numbers and larger values.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = level === 0 ? "to-improper" : level === 1 ? "to-mixed" : rng.pick(["to-improper", "to-mixed"]);
    const d = rng.int(2, level === 2 ? 15 : 9), w = rng.int(1, level === 2 ? 12 : 6), a = rng.int(1, d - 1);
    if (gcd(a, d) !== 1) return null;
    const sign = level === 2 && rng.chance(0.5) ? -1 : 1;
    const n = w * d + a;
    const value = R(sign * n, d);
    const mixedTex = `${sign < 0 ? "-" : ""}${w}\\frac{${a}}{${d}}`;
    if (kind === "to-improper") {
      return finish(rng, {
        prompt: variant(rng, "frac.mixed.prompt.to-improper", 3),
        math: mixedTex,
        params: { kind, sign, whole: w, num: a, den: d },
        answer: value,
        fmt: "frac",
        form: "fraction",
        candidates: some([
          raw(sign * (w + a), d, "mixed-added-whole"),
          raw(sign * (w * a + d), d, "mixed-wrong-product"),
          raw(sign * (w * d - a), d, "mixed-subtracted"),
          sign < 0 ? raw(-w * d + a, d, "mixed-negative-part") : raw(w * d + a, d * w, "mixed-wrong-product"),
        ]),
        solution: [
          { message: { key: "frac.mixed.step.to-improper", params: { w, d, a } }, math: `${w}\\times ${d}+${a}=${n}` },
          { message: { key: "frac.mixed.step.keep-den" }, math: `${mixedTex}=${ratLatex(value)}` },
        ],
        hint: "hint.frac.mixed",
      });
    }
    return finish(rng, {
      prompt: variant(rng, "frac.mixed.prompt.to-mixed", 3),
      math: ratLatex(value),
      params: { kind, num: sign * n, den: d },
      answer: value,
      fmt: "mixed",
      form: "mixed",
      candidates: some([
        a < d && w < d && a !== w ? cand(R(sign * (a * d + w), d), "mixed-swapped") : null,
        cand(R(sign * (w * n + a), n), "mixed-wrong-denominator"),
        cand(R(sign * ((w + 1) * d + a), d), "mixed-quotient-off"),
        cand(R(sign * ((w - 1) * d + a), d), "mixed-quotient-off"),
      ]),
      pick: { keep: (r) => Math.abs(r.num) > r.den },
      solution: [
        { message: { key: "frac.mixed.step.divide", params: { n, d, w, a } }, math: `${n}=${d}\\times ${w}+${a}` },
        { message: { key: "frac.mixed.step.write" }, math: `${ratLatex(value)}=${mixedTex}` },
      ],
      hint: "hint.frac.mixed",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// Binary operations: add-subtract, multiply, divide

type FOp = "+" | "-" | "*" | "/";
const OP_TEX: Record<FOp, string> = { "+": "+", "-": "-", "*": "\\times ", "/": "\\div " };
const fop = (x: Rational, o: FOp, y: Rational) => (o === "+" ? add(x, y) : o === "-" ? sub(x, y) : o === "*" ? mul(x, y) : div(x, y));
const chainTex = (xs: Rational[], ops: FOp[]) => xs.map((x, i) => (i === 0 ? ratLatex(x) : `${OP_TEX[ops[i - 1]!]}${fracTex(x)}`)).join("");
const chainAscii = (xs: Rational[], ops: FOp[]) => xs.map((x, i) => (i === 0 ? `(${fracAscii(x)})` : `${ops[i - 1]}(${fracAscii(x)})`)).join("");
const chainValue = (xs: Rational[], ops: FOp[]) => ops.reduce((acc, o, i) => fop(acc, o, xs[i + 1]!), xs[0]!);

const ADD_DENS: Record<number, number[]> = { 3: [6, 8, 9, 10, 12, 15, 16, 18, 20, 24], 4: [12, 14, 15, 18, 20, 21, 24, 28, 30, 36, 40, 45] };

export const fractionAddSubtract = defineExercise({
  id: "fractions.add-subtract",
  topic: "arithmetic.fractions",
  tags: ["fractions", "addition", "subtraction", "common-denominator"],
  curriculum: ["US.CCSS.5.NF.A.1"],
  description:
    "Add and subtract fractions. Level 0: same denominator; level 1: different denominators; level 2: three fractions, some negative; level 3: three fractions with denominators such as 9, 15 and 24 (common denominator from 36 to 360), improper and negative; level 4: four such fractions with denominators up to 45 (common denominator up to 720).",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const n = level === 2 || level === 3 ? 3 : level === 4 ? 4 : 2;
    const xs: Rational[] = [];
    if (level === 0) {
      const d = rng.int(3, 12);
      for (let i = 0; i < n; i++) xs.push({ num: rng.int(1, d - 1), den: d });
    } else if (level >= 3) {
      // Denominators whose least common multiple takes work (18 and 24 → 72), improper fractions, some negative.
      for (let i = 0; i < n; i++) {
        const d = rng.pick(ADD_DENS[level]!);
        let m = rng.int(1, 2 * d - 1);
        while (gcd(m, d) !== 1) m = rng.int(1, 2 * d - 1);
        xs.push(rng.chance(0.35) ? { num: -m, den: d } : { num: m, den: d });
      }
      if (new Set(xs.map((x) => x.den)).size < n - 1) return null;
    } else {
      for (let i = 0; i < n; i++) {
        const f = proper(rng, 2, level === 1 ? 12 : 10);
        if (!f) return null;
        xs.push(level === 2 && rng.chance(0.35) ? neg(f) : f);
      }
      if (xs[0]!.den === xs[1]!.den) return null;
    }
    const ops: FOp[] = Array.from({ length: n - 1 }, () => (rng.chance(0.5) ? "+" : "-"));
    const value = chainValue(xs, ops);
    if (value.num === 0) return null;
    if (level < 2 && value.num < 0 && rng.chance(0.7)) return null; // mostly non-negative results below level 2
    const L = xs.reduce((l, x) => lcm(l, x.den), 1);
    if (L > (level === 3 ? 360 : level === 4 ? 720 : 120)) return null;
    if (level >= 3 && L < 36) return null;
    const scaled = xs.map((x) => (x.num * L) / x.den);
    const top = ops.reduce((acc, o, i) => (o === "+" ? acc + scaled[i + 1]! : acc - scaled[i + 1]!), scaled[0]!);
    // Mistakes
    const nums = ops.reduce((acc, o, i) => (o === "+" ? acc + xs[i + 1]!.num : acc - xs[i + 1]!.num), xs[0]!.num);
    const dens = ops.reduce((acc, o, i) => (o === "+" ? acc + xs[i + 1]!.den : acc - xs[i + 1]!.den), xs[0]!.den);
    const flipped = chainValue(xs, ops.map((o) => (o === "+" ? "-" : "+")) as FOp[]);
    const candidates = some([
      dens !== 0 ? cand(R(nums, dens), "frac-added-across") : null,
      level === 0 ? cand(R(nums, 2 * xs[0]!.den), "frac-added-denominators") : cand(R(nums, L), "frac-kept-numerators"),
      cand(flipped, "frac-wrong-op"),
      level > 0 ? cand(R(nums, xs.reduce((p, x) => p * x.den, 1)), "frac-kept-numerators") : null,
    ]);
    const steps: SolutionStep[] =
      level === 0
        ? [{ message: { key: "frac.add.step.same-den" }, math: `\\frac{${ops.reduce((s, o, i) => `${s}${o}${xs[i + 1]!.num}`, String(xs[0]!.num))}}{${L}}=\\frac{${top}}{${L}}` }]
        : [
            { message: { key: "frac.add.step.lcd", params: { d: L } }, math: scaled.map((s, i) => (i === 0 ? sfrac(s, L) : `${ops[i - 1]}${s < 0 ? `\\left(${sfrac(s, L)}\\right)` : sfrac(s, L)}`)).join("") },
            { message: { key: "frac.add.step.combine" }, math: sfrac(top, L) },
          ];
    return finish(rng, {
      prompt: CALC(rng),
      math: chainTex(xs, ops),
      params: { expr: chainAscii(xs, ops) },
      answer: value,
      fmt: "frac",
      candidates,
      solution: [...steps, ...simplifyStep([top, L], value)],
      hint: "hint.frac.add",
    });
  },
});

/**
 * Levels 3 and 4 of fractions.multiply: two (level 3) or three (level 4) fractions with terms up to 60 that share
 * factors across (14/45 × 27/28), so simplifying before multiplying saves large products. Some are negative.
 */
function multiplyCancelling(rng: Rng, level: number): InstanceBody | null {
  const n = level === 3 ? 2 : 3;
  const xs: Rational[] = [];
  for (let i = 0; i < n; i++) {
    const hi = level === 3 ? 45 : 60, d = rng.int(4, hi);
    let m = rng.int(2, hi);
    while (gcd(m, d) !== 1) m = rng.int(2, hi);
    xs.push(rng.chance(level === 3 ? 0.3 : 0.4) ? { num: -m, den: d } : { num: m, den: d });
  }
  const ops: FOp[] = Array(n - 1).fill("*");
  const value = chainValue(xs, ops);
  const numProd = xs.reduce((p, x) => p * x.num, 1), denProd = xs.reduce((p, x) => p * x.den, 1);
  const g = gcd(numProd, denProd);
  if (g < (level === 3 ? 12 : 30) || value.den > 200 || Math.abs(value.num) > 400 || value.den === 1) return null;
  const candidates = some([
    cand(R(xs[0]!.num * xs[1]!.den, xs[0]!.den * xs[1]!.num), "frac-cross-multiplied"),
    cand(R(xs.reduce((s2, x) => s2 + x.num, 0), xs.reduce((s2, x) => s2 + x.den, 0)), "frac-added-across"),
    cand(neg(value), "frac-sign"),
    cand(div(xs[0]!, xs[1]!), "frac-divided-instead"),
  ]);
  return finish(rng, {
    prompt: CALC(rng),
    math: chainTex(xs, ops),
    params: { kind: "cancel", expr: chainAscii(xs, ops) },
    answer: value,
    fmt: "frac",
    candidates,
    solution: [
      { message: { key: "frac.mul.step.cancel", params: { g } } },
      { message: { key: "frac.mul.step.multiply" }, math: `\\frac{${xs.map((x) => (x.num < 0 ? `(${x.num})` : x.num)).join("\\times ")}}{${xs.map((x) => x.den).join("\\times ")}}=${ratLatex(value)}` },
    ],
    hint: "hint.frac.mul",
  });
}

export const fractionMultiply = defineExercise({
  id: "fractions.multiply",
  topic: "arithmetic.fractions",
  tags: ["fractions", "multiplication"],
  curriculum: ["US.CCSS.5.NF.B.4"],
  description:
    "Multiply fractions. Level 0: two proper fractions; level 1: a fraction times an integer, or with a negative factor; level 2: three factors; level 3: two fractions with terms up to 45 that simplify across before multiplying; level 4: three such fractions with terms up to 60, some negative.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    if (level >= 3) return multiplyCancelling(rng, level);
    const n = level === 2 ? 3 : 2;
    const xs: Rational[] = [];
    for (let i = 0; i < n; i++) {
      const f = proper(rng, 2, level === 0 ? 9 : 12);
      if (!f) return null;
      xs.push(f);
    }
    let kind = "fractions";
    if (level === 1) {
      if (rng.chance(0.5)) {
        kind = "integer";
        xs[1] = R(rng.int(2, 12) * (rng.chance(0.3) ? -1 : 1));
      } else xs[rng.int(0, 1)] = neg(xs[rng.int(0, 1)]!);
    }
    if (level === 2 && rng.chance(0.5)) xs[rng.int(0, 2)] = neg(xs[rng.int(0, 2)]!);
    const ops: FOp[] = Array(n - 1).fill("*");
    const value = chainValue(xs, ops);
    const numProd = xs.reduce((p, x) => p * x.num, 1), denProd = xs.reduce((p, x) => p * x.den, 1);
    const candidates = some([
      cand(R(xs[0]!.num * xs[1]!.den, xs[0]!.den * xs[1]!.num), "frac-cross-multiplied"),
      kind === "integer" ? raw(xs[0]!.num * xs[1]!.num, xs[0]!.den * Math.abs(xs[1]!.num), "frac-scaled-both") : cand(R(xs.reduce((s, x) => s + x.num, 0), xs.reduce((s, x) => s + x.den, 0)), "frac-added-across"),
      cand(neg(value), "frac-sign"),
      kind === "integer" ? cand(R(xs[0]!.num + xs[1]!.num, xs[0]!.den), "frac-added-across") : null,
    ]);
    return finish(rng, {
      prompt: CALC(rng),
      math: chainTex(xs, ops),
      params: { kind, expr: chainAscii(xs, ops) },
      answer: value,
      fmt: "frac",
      candidates,
      solution: [
        { message: { key: "frac.mul.step.multiply" }, math: `\\frac{${xs.map((x) => (x.num < 0 ? `(${x.num})` : x.num)).join("\\times ")}}{${xs.map((x) => x.den).join("\\times ")}}=${numProd < 0 ? "-" : ""}\\frac{${Math.abs(numProd)}}{${denProd}}` },
        ...simplifyStep([numProd, denProd], value),
      ],
      hint: "hint.frac.mul",
    });
  },
});

export const fractionDivide = defineExercise({
  id: "fractions.divide",
  topic: "arithmetic.fractions",
  tags: ["fractions", "division", "reciprocal"],
  curriculum: ["US.CCSS.6.NS.A.1"],
  description:
    "Divide fractions by multiplying by the reciprocal. Level 0: two proper fractions; level 1: with integers and negative numbers; level 2: mixed numbers.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let x = proper(rng, 2, 10), y = proper(rng, 2, 10);
    if (!x || !y || eq(x, y)) return null;
    let kind = "fractions";
    let tex: string | null = null;
    if (level === 1) {
      const r = rng.int(0, 2);
      if (r === 0) {
        kind = "integer-divisor";
        y = R(rng.int(2, 9));
      } else if (r === 1) {
        kind = "integer-dividend";
        x = R(rng.int(2, 9));
      }
      if (rng.chance(0.5)) {
        if (rng.chance(0.5)) x = neg(x);
        else y = neg(y);
      }
    } else if (level === 2) {
      kind = "mixed";
      x = add(R(rng.int(1, 4)), x);
      if (rng.chance(0.6)) y = add(R(rng.int(1, 3)), y);
      if (rng.chance(0.3)) x = neg(x);
      tex = `${showLatex(x, "mixed")}\\div ${y.num < 0 ? `\\left(${showLatex(y, "mixed")}\\right)` : showLatex(y, "mixed")}`;
    }
    const value = div(x, y);
    const recip = R(y.den, y.num);
    return finish(rng, {
      prompt: CALC(rng),
      math: tex ?? `${ratLatex(x)}\\div ${fracTex(y)}`,
      params: { kind, expr: `(${fracAscii(x)})/(${fracAscii(y)})` },
      answer: value,
      fmt: "frac",
      candidates: some([
        cand(div(y, x), "frac-inverted-first"),
        cand(mul(x, y), "frac-multiplied-instead"),
        cand(neg(value), "frac-sign"),
        cand(R(x.num * y.num, x.den * y.den + 1), "arithmetic"),
      ]),
      solution: [
        ...(kind === "mixed" ? [{ message: { key: "frac.div.step.improper" }, math: `${ratLatex(x)}\\div ${fracTex(y)}` }] : []),
        { message: { key: "frac.div.step.reciprocal" }, math: `${ratLatex(x)}\\times ${fracTex(recip)}` },
        { message: { key: "frac.mul.step.multiply" }, math: `=${ratLatex(value)}` },
      ],
      hint: "hint.frac.div",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// fractions.powers-roots

const powQ = (r: Rational, e: number): Rational => (e >= 0 ? R(r.num ** e, r.den ** e) : R(r.den ** -e, r.num ** -e));

export const fractionPowersRoots = defineExercise({
  id: "fractions.powers-roots",
  topic: "arithmetic.fractions",
  tags: ["fractions", "powers", "roots"],
  curriculum: ["US.CCSS.6.EE.A.1", "US.CCSS.8.EE.A.2"],
  description:
    "Powers and roots of fractions. Level 0: squares and cubes; level 1: negative bases and zero or negative exponents; level 2: square and cube roots, and roots combined with powers.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const f = proper(rng, 2, level === 0 ? 6 : 9);
    if (!f) return null;
    let value: Rational, tex: string, ascii: string, kind: string, wrong: Cand[], steps: SolutionStep[];
    if (level === 0) {
      kind = "power";
      const e = f.den <= 5 ? rng.int(2, 3) : 2;
      value = powQ(f, e);
      tex = `\\left(${fr(f)}\\right)^{${e}}`;
      ascii = `(${fracAscii(f)})^${e}`;
      wrong = [cand(R(f.num ** e, f.den), "frac-power-numerator-only"), cand(R(f.num, f.den ** e), "frac-power-numerator-only"), ...some([raw(f.num * e, f.den, "power-times-exponent")])];
      steps = [{ message: { key: "frac.pow.step.both", params: { e } }, math: `\\frac{${f.num}^{${e}}}{${f.den}^{${e}}}=${ratLatex(value)}` }];
    } else if (level === 1) {
      const r = rng.int(0, 2);
      const b = r === 2 && rng.chance(0.5) ? f : neg(f);
      if (r === 0) {
        kind = "negative-base";
        const e = rng.int(2, 3);
        value = powQ(b, e);
        tex = `\\left(${ratLatex(b)}\\right)^{${e}}`;
        ascii = `(${fracAscii(b)})^${e}`;
        wrong = [cand(neg(value), "power-sign"), cand(R(b.num ** e, b.den), "frac-power-numerator-only"), cand(R(b.num * e, b.den), "power-times-exponent")];
        steps = [{ message: { key: "frac.pow.step.both", params: { e } }, math: `\\frac{(${b.num})^{${e}}}{${b.den}^{${e}}}=${ratLatex(value)}` }];
      } else if (r === 1) {
        kind = "zero";
        value = R(1);
        tex = `\\left(${ratLatex(b)}\\right)^{0}`;
        ascii = `(${fracAscii(b)})^0`;
        wrong = [cand(0, "zero-exponent"), cand(b, "zero-exponent"), cand(-1, "power-sign")];
        steps = [{ message: { key: "pow.step.zero" }, math: `${tex}=1` }];
      } else {
        kind = "negative-exponent";
        const e = rng.int(1, 2);
        value = powQ(b, -e);
        tex = `\\left(${ratLatex(b)}\\right)^{-${e}}`;
        ascii = `(${fracAscii(b)})^(-${e})`;
        wrong = [cand(powQ(b, e), "frac-negative-exponent"), cand(neg(value), "frac-negative-exponent"), cand(R(-b.num * e, b.den), "power-times-exponent")];
        steps = [
          { message: { key: "frac.pow.step.negative" }, math: `${tex}=\\left(${ratLatex(R(b.den, b.num))}\\right)^{${e}}` },
          { message: { key: "frac.pow.step.both", params: { e } }, math: `=${ratLatex(value)}` },
        ];
      }
    } else {
      const index = rng.chance(0.6) ? 2 : 3;
      const negRad = index === 3 && rng.chance(0.5);
      const rad = R((negRad ? -1 : 1) * f.num ** index, f.den ** index);
      if (rad.den > 1000) return null;
      kind = index === 2 ? "square-root" : "cube-root";
      value = negRad ? neg(f) : f;
      const rt = index === 2 ? `\\sqrt{${ratLatex(rad)}}` : `\\sqrt[3]{${ratLatex(rad)}}`;
      tex = rt;
      ascii = index === 2 ? `sqrt(${fracAscii(rad)})` : `root(3,${fracAscii(rad)})`;
      wrong = [cand(R(rad.num, f.den), "frac-root-numerator-only"), cand(R(f.num, rad.den), "frac-root-numerator-only"), cand(neg(value), "root-sign"), cand(R(rad.num, rad.den * index), "root-divided-by-index")];
      steps = [{ message: { key: "frac.root.step.both", params: { index } }, math: `${rt}=${ratLatex(value)}` }];
    }
    return finish(rng, {
      prompt: CALC(rng),
      math: tex,
      params: { kind, expr: ascii },
      answer: value,
      fmt: "frac",
      candidates: wrong,
      solution: steps,
      hint: "hint.frac.pow",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// fractions.order-of-operations

interface FBuilt {
  tex: string;
  ascii: string;
  value: Rational;
  wrong: Cand[];
  steps: SolutionStep[];
}

const FOO: Record<number, ((rng: Rng) => FBuilt | null)[]> = {
  0: [
    (rng) => {
      const [a, b, c] = [proper(rng, 2, 6), proper(rng, 2, 6), proper(rng, 2, 6)];
      if (!a || !b || !c) return null;
      const bc = mul(b, c), value = add(a, bc);
      return {
        tex: `${fr(a)}+${fr(b)}\\times ${fr(c)}`, ascii: `(${fracAscii(a)})+(${fracAscii(b)})*(${fracAscii(c)})`, value,
        wrong: [cand(mul(add(a, b), c), "precedence")],
        steps: [{ message: { key: "oo.step.multiply" }, math: `${fr(a)}+${ratLatex(bc)}` }],
      };
    },
    (rng) => {
      const [a, b, c] = [proper(rng, 2, 6), proper(rng, 2, 6), proper(rng, 2, 6)];
      if (!a || !b || !c) return null;
      const bc = div(b, c), value = sub(add(R(1), a), bc);
      const whole = add(R(1), a);
      return {
        tex: `${ratLatex(whole)}-${fr(b)}\\div ${fr(c)}`, ascii: `(${fracAscii(whole)})-(${fracAscii(b)})/(${fracAscii(c)})`, value,
        wrong: [cand(div(sub(whole, b), c), "precedence")],
        steps: [{ message: { key: "oo.step.multiply" }, math: `${ratLatex(whole)}-${ratLatex(bc)}` }],
      };
    },
  ],
  1: [
    (rng) => {
      const [a, b, c] = [proper(rng, 2, 8), proper(rng, 2, 8), proper(rng, 2, 8)];
      if (!a || !b || !c || eq(a, b)) return null;
      const d = sub(a, b), value = div(d, c);
      return {
        tex: `\\left(${fr(a)}-${fr(b)}\\right)\\div ${fr(c)}`, ascii: `((${fracAscii(a)})-(${fracAscii(b)}))/(${fracAscii(c)})`, value,
        wrong: [cand(sub(a, div(b, c)), "ignored-parentheses"), cand(mul(d, c), "frac-multiplied-instead")],
        steps: [
          { message: { key: "oo.step.parentheses" }, math: `${ratLatex(d)}\\div ${fr(c)}` },
          { message: { key: "frac.div.step.reciprocal" }, math: `${fracTex(d)}\\times ${fr(R(c.den, c.num))}=${ratLatex(value)}` },
        ],
      };
    },
    (rng) => {
      const [a, b, c] = [proper(rng, 2, 8), proper(rng, 2, 8), proper(rng, 2, 8)];
      if (!a || !b || !c) return null;
      const s = add(b, c), value = mul(a, s);
      return {
        tex: `${fr(a)}\\times\\left(${fr(b)}+${fr(c)}\\right)`, ascii: `(${fracAscii(a)})*((${fracAscii(b)})+(${fracAscii(c)}))`, value,
        wrong: [cand(add(mul(a, b), c), "ignored-parentheses"), cand(R(a.num * (b.num + c.num), a.den * (b.den + c.den)), "frac-added-across")],
        steps: [
          { message: { key: "oo.step.parentheses" }, math: `${fr(a)}\\times ${ratLatex(s)}` },
          { message: { key: "frac.mul.step.multiply" }, math: `=${ratLatex(value)}` },
        ],
      };
    },
  ],
  2: [
    (rng) => {
      const [a, b, c] = [proper(rng, 2, 5), proper(rng, 2, 8), proper(rng, 2, 8)];
      if (!a || !b || !c) return null;
      const sq = mul(a, a), q = div(b, c), value = sub(sq, q);
      return {
        tex: `\\left(${fr(a)}\\right)^{2}-${fr(b)}\\div ${fr(c)}`, ascii: `((${fracAscii(a)}))^2-(${fracAscii(b)})/(${fracAscii(c)})`, value,
        wrong: [cand(div(sub(sq, b), c), "precedence"), cand(sub(mul(a, R(2)), q), "power-times-exponent")],
        steps: [
          { message: { key: "oo.step.power" }, math: `${ratLatex(sq)}-${fr(b)}\\div ${fr(c)}` },
          { message: { key: "oo.step.multiply" }, math: `${ratLatex(sq)}-${ratLatex(q)}` },
        ],
      };
    },
    (rng) => {
      const [a, b, c, d] = [proper(rng, 2, 6), proper(rng, 2, 6), proper(rng, 2, 6), proper(rng, 2, 6)];
      if (!a || !b || !c || !d) return null;
      const l = sub(a, b), r = add(c, d), value = mul(l, r);
      if (l.num === 0) return null;
      return {
        tex: `\\left(${fr(a)}-${fr(b)}\\right)\\times\\left(${fr(c)}+${fr(d)}\\right)`, ascii: `((${fracAscii(a)})-(${fracAscii(b)}))*((${fracAscii(c)})+(${fracAscii(d)}))`, value,
        wrong: [cand(add(sub(a, mul(b, c)), d), "ignored-parentheses"), cand(add(l, r), "int-wrong-operation")],
        steps: [
          { message: { key: "oo.step.parentheses" }, math: `${fracTex(l)}\\times ${ratLatex(r)}` },
          { message: { key: "frac.mul.step.multiply" }, math: `=${ratLatex(value)}` },
        ],
      };
    },
  ],
};

const FPa = (x: string) => `\\left(${x}\\right)`;
const FBr = (x: string) => `\\left[${x}\\right]`;
const FBc = (x: string) => `\\left\\{${x}\\right\\}`;
/** A proper fraction, negative with probability p. */
const signedProper = (rng: Rng, dHi: number, p: number): Rational | null => {
  const f = proper(rng, 2, dHi);
  return f && rng.chance(p) ? neg(f) : f;
};

// Level 3: parentheses inside square brackets. Level 4: ( ) inside [ ] inside { }, with a square.
FOO[3] = [
  (rng) => {
    const [a, b, c, d, e] = [signedProper(rng, 6, 0.3), signedProper(rng, 6, 0.3), proper(rng, 2, 6), proper(rng, 2, 6), signedProper(rng, 6, 0.3)];
    if (!a || !b || !c || !d || !e || eq(c, d)) return null;
    const cd = sub(c, d), br = mul(b, cd), value = add(sub(a, br), e);
    return {
      tex: `${ratLatex(a)}-${FBr(`${ratLatex(b)}\\times ${FPa(`${fr(c)}-${fr(d)}`)}`)}+${fracTex(e)}`,
      ascii: `(${fracAscii(a)})-((${fracAscii(b)})*((${fracAscii(c)})-(${fracAscii(d)})))+(${fracAscii(e)})`,
      value,
      wrong: [cand(add(sub(sub(a, mul(b, c)), d), e), "ignored-parentheses"), cand(add(mul(sub(a, b), cd), e), "precedence")],
      steps: [
        { message: { key: "oo.step.parentheses" }, math: `${ratLatex(a)}-${FBr(`${ratLatex(b)}\\times ${fracTex(cd)}`)}+${fracTex(e)}` },
        { message: { key: "oo.step.brackets" }, math: `${ratLatex(a)}-${fracTex(br)}+${fracTex(e)}` },
      ],
    };
  },
  (rng) => {
    const [a, b, c, d, e] = [proper(rng, 2, 6), proper(rng, 2, 6), proper(rng, 2, 6), proper(rng, 2, 6), signedProper(rng, 6, 0.4)];
    if (!a || !b || !c || !d || !e) return null;
    const ab = add(a, b), q = div(ab, c), br = sub(q, d), value = mul(br, e);
    if (br.num === 0 || eq(c, d)) return null;
    return {
      tex: `${FBr(`${FPa(`${fr(a)}+${fr(b)}`)}\\div ${fr(c)}-${fr(d)}`)}\\times ${fracTex(e)}`,
      ascii: `(((${fracAscii(a)})+(${fracAscii(b)}))/(${fracAscii(c)})-(${fracAscii(d)}))*(${fracAscii(e)})`,
      value,
      wrong: [cand(sub(add(a, div(b, c)), mul(d, e)), "ignored-parentheses"), cand(mul(div(ab, sub(c, d)), e), "precedence")],
      steps: [
        { message: { key: "oo.step.parentheses" }, math: `${FBr(`${ratLatex(ab)}\\div ${fr(c)}-${fr(d)}`)}\\times ${fracTex(e)}` },
        { message: { key: "oo.step.brackets" }, math: `${FBr(`${ratLatex(q)}-${fr(d)}`)}\\times ${fracTex(e)}=${fracTex(br)}\\times ${fracTex(e)}` },
      ],
    };
  },
];

FOO[4] = [
  (rng) => {
    const [a, b, c, d, e] = [signedProper(rng, 8, 0.3), proper(rng, 2, 8), proper(rng, 2, 6), proper(rng, 2, 6), signedProper(rng, 8, 0.4)];
    if (!a || !b || !c || !d || !e || eq(c, d)) return null;
    const cd = sub(c, d), sq = mul(cd, cd), br = add(sq, e), brace = mul(b, br), value = sub(a, brace);
    return {
      tex: `${ratLatex(a)}-${FBc(`${fr(b)}\\times ${FBr(`${FPa(`${fr(c)}-${fr(d)}`)}^{2}+${fracTex(e)}`)}`)}`,
      ascii: `(${fracAscii(a)})-((${fracAscii(b)})*(((${fracAscii(c)})-(${fracAscii(d)}))^2+(${fracAscii(e)})))`,
      value,
      wrong: [
        cand(sub(a, mul(b, add(sub(mul(c, c), mul(d, d)), e))), "power-of-difference"),
        cand(add(sub(a, mul(b, sq)), mul(b, e)), "int-distribute-minus"),
        cand(sub(a, mul(b, add(mul(cd, R(2)), e))), "power-times-exponent"),
      ],
      steps: [
        { message: { key: "oo.step.parentheses" }, math: `${ratLatex(a)}-${FBc(`${fr(b)}\\times ${FBr(`${FPa(ratLatex(cd))}^{2}+${fracTex(e)}`)}`)}` },
        { message: { key: "oo.step.power" }, math: `${ratLatex(a)}-${FBc(`${fr(b)}\\times ${FBr(`${ratLatex(sq)}+${fracTex(e)}`)}`)}` },
        { message: { key: "oo.step.brackets" }, math: `${ratLatex(a)}-${FBc(`${fr(b)}\\times ${fracTex(br)}`)}` },
        { message: { key: "oo.step.braces" }, math: `${ratLatex(a)}-${fracTex(brace)}` },
      ],
    };
  },
  (rng) => {
    const [a, b, c, d, e] = [proper(rng, 2, 6), signedProper(rng, 6, 0.4), proper(rng, 2, 8), proper(rng, 2, 8), signedProper(rng, 8, 0.4)];
    if (!a || !b || !c || !d || !e) return null;
    const ab = add(a, b), sq = mul(ab, ab), de = sub(d, e), br = sub(c, de);
    if (ab.num === 0 || br.num === 0) return null;
    const value = div(sq, br);
    const slip = sub(sub(c, d), e);
    return {
      tex: `${FBc(`${FPa(`${fr(a)}+${fracTex(b)}`)}^{2}\\div ${FBr(`${fr(c)}-${FPa(`${fr(d)}-${fracTex(e)}`)}`)}`)}`,
      ascii: `(((${fracAscii(a)})+(${fracAscii(b)}))^2)/((${fracAscii(c)})-((${fracAscii(d)})-(${fracAscii(e)})))`,
      value,
      wrong: [
        cand(div(add(mul(a, a), mul(b, b)), br), "power-of-difference"),
        ...(slip.num !== 0 ? [cand(div(sq, slip), "int-distribute-minus")] : []),
        cand(div(mul(ab, R(2)), br), "power-times-exponent"),
      ],
      steps: [
        { message: { key: "oo.step.parentheses" }, math: `${FBc(`${FPa(ratLatex(ab))}^{2}\\div ${FBr(`${fr(c)}-${fracTex(de)}`)}`)}` },
        { message: { key: "oo.step.power" }, math: `${FBc(`${ratLatex(sq)}\\div ${FBr(`${fr(c)}-${fracTex(de)}`)}`)}` },
        { message: { key: "oo.step.brackets" }, math: `${FBc(`${ratLatex(sq)}\\div ${fracTex(br)}`)}` },
        { message: { key: "oo.step.braces" }, math: `=${ratLatex(value)}` },
      ],
    };
  },
];

export const fractionOrderOfOperations = defineExercise({
  id: "fractions.order-of-operations",
  topic: "arithmetic.fractions",
  tags: ["fractions", "order-of-operations"],
  curriculum: ["US.CCSS.6.EE.A.1"],
  description:
    "Combined operations with fractions. Level 0: a product or quotient with a sum or difference; level 1: parentheses; level 2: powers and two pairs of parentheses; level 3: parentheses inside square brackets; level 4: ( ) inside [ ] inside { }, with a square.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const b = rng.pick(FOO[level]!)(rng);
    if (!b || b.value.num === 0 || b.value.den > 400) return null;
    return finish(rng, {
      prompt: CALC(rng),
      math: b.tex,
      params: { expr: b.ascii },
      answer: b.value,
      fmt: "frac",
      candidates: [...b.wrong, cand(neg(b.value), "int-sign-of-result")],
      // The last step may already end with the result.
      solution: b.steps.at(-1)?.math?.endsWith(`=${ratLatex(b.value)}`) ? b.steps : [...b.steps, { message: { key: "oo.step.result" }, math: `=${ratLatex(b.value)}` }],
      hint: level >= 3 ? "hint.grouping" : "hint.oo",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// fractions.word-problems

export const fractionWordProblems = defineExercise({
  id: "fractions.word-problems",
  topic: "arithmetic.fractions",
  tags: ["fractions", "word-problems"],
  curriculum: ["US.CCSS.5.NF.B.6", "US.CCSS.6.NS.A.1"],
  description:
    "Everyday problems with fractions. Level 0: a fraction of a quantity; level 1: the fraction left after two parts are used; level 2: the whole from the part that is left, or a fraction of what remains.",
  levels: 3,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    if (level === 0) {
      const f = proper(rng, 2, 10);
      if (!f) return null;
      const total = f.den * rng.int(2, 15);
      const value = (total / f.den) * f.num;
      return finish(rng, {
        prompt: variant(rng, "frac.word.prompt.of-quantity", 4, { a: f.num, b: f.den, total }),
        params: { kind: "of-quantity", a: f.num, b: f.den, total },
        answer: R(value),
        fmt: "frac",
        candidates: [cand(total / f.den, "frac-only-divided"), cand(total - value, "frac-complement"), cand(total * f.num, "frac-only-multiplied")],
        pick: { keep: (r) => r.den === 1 && r.num > 0 },
        solution: [
          { message: { key: "frac.word.step.unit", params: { total, b: f.den } }, math: `${total}\\div ${f.den}=${total / f.den}` },
          { message: { key: "frac.word.step.times", params: { a: f.num } }, math: `${total / f.den}\\times ${f.num}=${value}` },
        ],
        hint: "hint.frac.word.of",
      });
    }
    const a = proper(rng, 2, 8), c = proper(rng, 2, 8);
    if (!a || !c) return null;
    if (level === 1) {
      const used = add(a, c);
      const value = sub(one, used);
      if (value.num <= 0 || a.den === c.den) return null;
      return finish(rng, {
        prompt: variant(rng, "frac.word.prompt.remaining", 3, { a: ratText(a), c: ratText(c) }),
        params: { kind: "remaining", a: fracAscii(a), c: fracAscii(c) },
        answer: value,
        fmt: "frac",
        candidates: some([cand(used, "frac-used-not-left"), a.den + c.den > a.num + c.num ? cand(sub(one, R(a.num + c.num, a.den + c.den)), "frac-added-across") : null, cand(sub(one, mul(a, c)), "int-wrong-operation")]),
        pick: pos,
        solution: [
          { message: { key: "frac.word.step.used" }, math: `${fr(a)}+${fr(c)}=${ratLatex(used)}` },
          { message: { key: "frac.word.step.left" }, math: `1-${ratLatex(used)}=${ratLatex(value)}` },
        ],
        hint: "hint.frac.word.left",
      });
    }
    if (rng.chance(0.5)) {
      // Whole from what is left: left = (1 - a) * whole.
      const leftFrac = sub(one, a);
      const whole = a.den * rng.int(2, 12);
      const left = (whole / a.den) * (a.den - a.num);
      return finish(rng, {
        prompt: variant(rng, "frac.word.prompt.whole", 3, { a: ratText(a), left }),
        params: { kind: "whole", a: fracAscii(a), left },
        answer: R(whole),
        fmt: "frac",
        candidates: [cand(div(R(left), a), "frac-whole-from-spent"), cand(add(R(left), mul(R(left), a)), "frac-added-part"), cand(mul(R(left), leftFrac), "frac-only-multiplied")],
        pick: { keep: (r) => r.num > 0 },
        solution: [
          { message: { key: "frac.word.step.left-fraction" }, math: `1-${fr(a)}=${ratLatex(leftFrac)}` },
          { message: { key: "frac.word.step.whole" }, math: `${left}\\div ${ratLatex(leftFrac)}=${whole}` },
        ],
        hint: "hint.frac.word.whole",
      });
    }
    const rest = sub(one, a), second = mul(c, rest), value = sub(rest, second);
    return finish(rng, {
      prompt: variant(rng, "frac.word.prompt.of-remaining", 3, { a: ratText(a), c: ratText(c) }),
      params: { kind: "of-remaining", a: fracAscii(a), c: fracAscii(c) },
      answer: value,
      fmt: "frac",
      candidates: some([sub(rest, c).num > 0 ? cand(sub(rest, c), "frac-remainder-of-total") : null, cand(add(a, second), "frac-used-not-left"), cand(second, "frac-only-multiplied")]),
      pick: pos,
      solution: [
        { message: { key: "frac.word.step.left-fraction" }, math: `1-${fr(a)}=${ratLatex(rest)}` },
        { message: { key: "frac.word.step.of-rest" }, math: `${fr(c)}\\times ${ratLatex(rest)}=${ratLatex(second)}` },
        { message: { key: "frac.word.step.left" }, math: `${ratLatex(rest)}-${ratLatex(second)}=${ratLatex(value)}` },
      ],
      hint: "hint.frac.word.left",
    });
  },
});

export const fractions = [
  fractionEquivalent,
  fractionSimplify,
  fractionCompare,
  fractionMixedNumbers,
  fractionAddSubtract,
  fractionMultiply,
  fractionDivide,
  fractionPowersRoots,
  fractionOrderOfOperations,
  fractionWordProblems,
];
