/**
 * Whole numbers and number theory (grade 6): long multiplication, multiples, divisors, prime numbers, prime
 * factorization, greatest common divisor and least common multiple (both with word problems).
 */
import { defineExercise, OPEN_FIRST, rat } from "@exammaker/core";
import type { Distractor, InstanceBody, Item, MessageRef, Rng, SelectOption, SolutionStep, ValueAnswer } from "@exammaker/core";
import { type Cand, atLevel, cand, finish, gcd, lcm, variant } from "@exammaker/kit-math/kit";

const hintsFor = (general: string, errorTypes: (string | undefined)[]): InstanceBody["hints"] => {
  const hints: InstanceBody["hints"] = { general: { key: general } };
  for (const e of errorTypes) if (e) hints[e] = { key: `hint.${e}` };
  return hints;
};
const digitsOf = (n: number) => String(n).split("").map(Number);
const big = (n: number) => String(n);

// ---------------------------------------------------------------------------------------------
// integers.long-multiplication

/** Digits of each factor per level: [digits of a], [digits of b]. */
const MULT_LEVELS: [[number, number], [number, number]][] = [
  [
    [2, 2],
    [1, 1],
  ],
  [
    [2, 2],
    [2, 2],
  ],
  [
    [3, 3],
    [2, 2],
  ],
  [
    [3, 3],
    [3, 3],
  ],
  [
    [4, 5],
    [3, 4],
  ],
];

/** A factor with `d` digits, not a multiple of 10, without too many 0s and 1s (they make the work trivial). */
function factor(rng: Rng, d: number): number | null {
  const n = rng.int(10 ** (d - 1), 10 ** d - 1);
  if (n % 10 === 0) return null;
  const easy = digitsOf(n).filter((x) => x <= 1).length;
  return d > 1 && easy > Math.floor(d / 2) ? null : n;
}

/**
 * a × b with the carries forgotten: in each row, every digit product but the leftmost keeps only its units, and the
 * leftmost is written whole (47 × 6: 7 × 6 = 42, write 2; 4 × 6 = 24 → 242 instead of 282).
 */
function noCarryProduct(a: number, b: number): number {
  const da = digitsOf(a).reverse(), db = digitsOf(b).reverse();
  let s = 0;
  for (let i = 0; i < db.length; i++) {
    let row = 0;
    for (let j = 0; j < da.length; j++) row += (j === da.length - 1 ? da[j]! * db[i]! : (da[j]! * db[i]!) % 10) * 10 ** j;
    s += row * 10 ** i;
  }
  return s;
}

export const longMultiplication = defineExercise({
  id: "integers.long-multiplication",
  topic: "arithmetic.whole-numbers",
  tags: ["whole-numbers", "multiplication", "long-multiplication"],
  curriculum: ["US.CCSS.5.NBT.B.5", "CO.MEN.6.PNS"],
  description:
    "Multiply whole numbers on paper. Level 0: two digits by one; level 1: two digits by two; level 2: three digits by two; level 3: three digits by three; level 4: four or five digits by three or four. Wrong options forget to shift a partial product, forget the carries, or leave out a partial product.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const [[a1, a2], [b1, b2]] = atLevel(MULT_LEVELS, level);
    const a = factor(rng, rng.int(a1, a2)), b = factor(rng, rng.int(b1, b2));
    if (a === null || b === null || b < 2) return null;
    const p = a * b;
    const db = digitsOf(b).reverse();
    const partials = db.map((d, i) => ({ d, i, value: a * d }));
    const cands: Cand[] = [cand(noCarryProduct(a, b), "mult-no-carry")];
    if (db.length > 1) {
      cands.push(cand(partials.reduce((s, x) => s + x.value, 0), "mult-not-shifted"));
      const k = rng.int(0, db.length - 1);
      if (db[k] !== 0) cands.push(cand(p - partials[k]!.value * 10 ** k, "mult-missing-partial"));
      cands.push(cand(partials.reduce((s, x) => s + x.value * 10 ** (x.i === 0 ? 0 : x.i + 1), 0), "mult-shifted-twice"));
    } else {
      // Only the units digit multiplied: 47 × 6 as 40 + 7 × 6.
      cands.push(cand(Math.floor(a / 10) * 10 + (a % 10) * b, "mult-partial-digit"));
    }
    const solution: SolutionStep[] = [];
    if (db.length > 1)
      solution.push({
        message: { key: "lmul.step.partials" },
        math: partials.map((x) => `${a}\\times ${x.d * 10 ** x.i}=${x.value * 10 ** x.i}`).join(",\\quad "),
      });
    solution.push(
      db.length > 1
        ? { message: { key: "lmul.step.add" }, math: `${partials.map((x) => x.value * 10 ** x.i).join("+")}=${p}` }
        : { message: { key: "lmul.step.single" }, math: `${a}\\times ${b}=${p}` },
    );
    return finish(rng, {
      prompt: variant(rng, "calc.prompt", 4),
      math: `${a}\\times ${b}`,
      params: { kind: `${String(a).length}x${String(b).length}`, a, b },
      answer: rat(p),
      fmt: "frac",
      candidates: cands,
      pick: { keep: (r) => r.den === 1 && r.num > 0 },
      solution,
      hint: "hint.lmul",
      minModelled: 1,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// integers.multiples

/** Base numbers and the multiplier k (n·k) per level. */
const MULTIPLE_LEVELS: { base: [number, number]; k: [number, number] }[] = [
  { base: [2, 9], k: [2, 10] },
  { base: [6, 15], k: [3, 12] },
  { base: [12, 30], k: [4, 15] },
  { base: [25, 75], k: [6, 25] },
  { base: [76, 200], k: [11, 50] },
];

/** Numbers that are not multiples of n but look like they could be, each with the mistake that suggests it. */
function notMultiple(rng: Rng, n: number, kLo: number, kHi: number): { v: number; errorType: string } | null {
  const tries: (() => { v: number; errorType: string } | null)[] = [
    () => ({ v: n * rng.int(kLo, kHi) + rng.int(1, n - 1), errorType: "mult-near" }),
    () => {
      // A divisor of n: confusing "multiple of n" with "divisor of n".
      const ds = [];
      for (let d = 2; d < n; d++) if (n % d === 0) ds.push(d);
      return ds.length ? { v: rng.pick(ds), errorType: "mult-divisor-confusion" } : null;
    },
    () => {
      // A multiple of a proper factor f of n that is not a multiple of n (12: 18 is a multiple of 6, not of 12).
      const fs = [];
      for (let f = 2; f < n; f++) if (n % f === 0) fs.push(f);
      if (!fs.length) return null;
      const f = rng.pick(fs);
      const v = f * rng.int(Math.ceil((n * kLo) / f), Math.floor((n * kHi) / f));
      return v % n ? { v, errorType: "mult-of-factor" } : null;
    },
  ];
  for (let t = 0; t < 20; t++) {
    const c = rng.pick(tries)();
    if (c && c.v > 1 && c.v % n !== 0) return c;
  }
  return null;
}

/** Match: four numbers, each with the one multiple on the right that belongs to it alone; one extra number belongs to none. */
function matchMultiples(rng: Rng, level: number): InstanceBody | null {
  const L = atLevel(MULTIPLE_LEVELS, level);
  const bases: number[] = [];
  for (let t = 0; t < 60 && bases.length < 4; t++) {
    const b = rng.int(L.base[0], L.base[1]);
    if (bases.every((x) => x % b !== 0 && b % x !== 0)) bases.push(b);
  }
  if (bases.length < 4) return null;
  const multiples: number[] = [];
  for (const b of bases) {
    let m = 0;
    for (let t = 0; t < 40 && !m; t++) {
      const v = b * rng.int(L.k[0], L.k[1]);
      if (bases.every((x) => x === b || v % x !== 0) && !multiples.includes(v)) m = v;
    }
    if (!m) return null;
    multiples.push(m);
  }
  let decoy = 0;
  for (let t = 0; t < 40 && !decoy; t++) {
    const v = rng.pick(bases) * rng.int(L.k[0], L.k[1]) + rng.int(1, L.base[0] - 1);
    if (bases.every((x) => v % x !== 0) && !multiples.includes(v)) decoy = v;
  }
  if (!decoy) return null;
  const right = rng.shuffle([...multiples, decoy]);
  const pairs = multiples.map((m) => right.indexOf(m));
  if (pairs.every((p, i) => p === i)) return null;
  const item = (v: number): Item => ({ display: big(v) });
  return {
    prompt: variant(rng, "mult.match.prompt", 3),
    params: { kind: "match", bases, numbers: right },
    answer: { kind: "match", left: bases.map(item), right: right.map(item), pairs },
    distractors: [],
    hints: { general: { key: "hint.mult" } },
    solution: [
      ...bases.map((b, i) => ({ message: { key: "mult.step.is", params: { m: big(multiples[i]!), n: b } }, math: `${multiples[i]}=${b}\\cdot ${multiples[i]! / b}` })),
      { message: { key: "mult.step.decoy", params: { m: big(decoy) } } },
    ],
  };
}

/** Multi-select: tick every multiple of n. */
function selectMultiples(rng: Rng, level: number): InstanceBody | null {
  const L = atLevel(MULTIPLE_LEVELS, level);
  const n = rng.int(L.base[0], L.base[1]);
  const right = rng.int(2, 3);
  const rights: number[] = [];
  for (let t = 0; t < 40 && rights.length < right; t++) {
    const v = n * rng.int(L.k[0], L.k[1]);
    if (!rights.includes(v)) rights.push(v);
  }
  if (rights.length < right) return null;
  const wrongs: { v: number; errorType: string }[] = [];
  for (let t = 0; t < 40 && wrongs.length < 6 - right; t++) {
    const w = notMultiple(rng, n, L.k[0], L.k[1]);
    if (w && !rights.includes(w.v) && !wrongs.some((x) => x.v === w.v) && !(w.errorType === "mult-divisor-confusion" && wrongs.some((x) => x.errorType === w.errorType))) wrongs.push(w);
  }
  if (wrongs.length < 6 - right || (!isPrime(n) && !wrongs.some((w) => w.errorType !== "mult-near"))) return null;
  const options: SelectOption[] = rng.shuffle([...rights.map((v) => ({ display: big(v), correct: true }) as SelectOption), ...wrongs.map((w) => ({ display: big(w.v), correct: false, errorType: w.errorType }))]);
  const step = (o: SelectOption): SolutionStep => {
    const v = Number(o.display);
    if (v % n === 0) return { message: { key: "mult.step.is", params: { m: o.display, n } }, math: `${v}=${n}\\cdot ${v / n}` };
    if (v < n) return { message: { key: "mult.step.divisor", params: { m: o.display, n } }, math: `${n}=${v}\\cdot ${n / v}` };
    return { message: { key: "mult.step.not", params: { m: o.display, n } }, math: `${v}=${n}\\cdot ${Math.floor(v / n)}+${v % n}` };
  };
  return {
    prompt: variant(rng, "mult.select.prompt", 3, { n }),
    params: { kind: "select", n, numbers: options.map((o) => Number(o.display)) },
    answer: { kind: "select", options },
    distractors: [],
    hints: hintsFor("hint.mult", options.map((o) => o.errorType)),
    solution: [{ message: { key: "mult.step.rule", params: { n } } }, ...options.map(step)],
  };
}

export const multiples = defineExercise({
  id: "integers.multiples",
  topic: "arithmetic.number-theory",
  tags: ["multiples", "number-theory", "whole-numbers"],
  curriculum: ["US.CCSS.4.OA.B.4", "US.CCSS.6.NS.B.4", "CO.MEN.6.PNS"],
  description:
    "Multiples of a number. Match each number with its multiple (one extra number on the right is a multiple of none of them), or tick every multiple of a number. Level 0: numbers 2 to 9; level 1: 6 to 15; level 2: 12 to 30; level 3: 25 to 75; level 4: 76 to 200. Wrong options are near misses, divisors of the number, or multiples of one of its factors.",
  levels: 5,
  formats: ["match", "multi-select"],
  generate({ rng, level, format }) {
    return format === "match" ? matchMultiples(rng, level) : selectMultiples(rng, level);
  },
});

// ---------------------------------------------------------------------------------------------
// integers.divisors

export const divisorsOf = (n: number) => {
  const out: number[] = [];
  for (let d = 1; d * d <= n; d++)
    if (n % d === 0) {
      out.push(d);
      if (d * d !== n) out.push(n / d);
    }
  return out.sort((a, b) => a - b);
};

/** The number and how many divisors it must have, per level. */
const DIVISOR_LEVELS: { lo: number; hi: number; minDivisors: number }[] = [
  { lo: 12, hi: 40, minDivisors: 6 },
  { lo: 40, hi: 120, minDivisors: 6 },
  { lo: 120, hi: 400, minDivisors: 8 },
  { lo: 400, hi: 1500, minDivisors: 10 },
  { lo: 1500, hi: 10_000, minDivisors: 12 },
];

function selectDivisors(rng: Rng, level: number): InstanceBody | null {
  const L = atLevel(DIVISOR_LEVELS, level);
  const n = rng.int(L.lo, L.hi);
  const ds = divisorsOf(n);
  if (ds.length < L.minDivisors) return null;
  const inner = ds.slice(1, -1);
  const right = rng.int(3, 4);
  const rights = rng.shuffle(inner).slice(0, right);
  const wrongs: { v: number; errorType: string }[] = [];
  const makers: (() => { v: number; errorType: string })[] = [
    () => ({ v: rng.pick(inner) + rng.pick([-1, 1]), errorType: "divs-near" }),
    () => ({ v: n * rng.int(2, 3), errorType: "divs-multiple-confusion" }),
    () => {
      // Shares a factor with n but does not divide it (36: 8 shares the factor 2).
      const f = rng.pick(inner);
      return { v: f * rng.int(2, 7), errorType: "divs-shares-factor" };
    },
  ];
  for (let t = 0; t < 60 && wrongs.length < 7 - right; t++) {
    const w = rng.pick(makers)();
    if (w.v > 1 && n % w.v !== 0 && !wrongs.some((x) => x.v === w.v) && (w.errorType !== "divs-shares-factor" || (gcd(w.v, n) > 1 && w.v < n))) wrongs.push(w);
  }
  if (wrongs.length < 7 - right) return null;
  const options: SelectOption[] = rng.shuffle([...rights.map((v) => ({ display: big(v), correct: true }) as SelectOption), ...wrongs.map((w) => ({ display: big(w.v), correct: false, errorType: w.errorType }))]);
  return {
    prompt: variant(rng, "divs.select.prompt", 3, { n: big(n) }),
    params: { kind: "select", n, numbers: options.map((o) => Number(o.display)) },
    answer: { kind: "select", options },
    distractors: [],
    hints: hintsFor("hint.divs", options.map((o) => o.errorType)),
    solution: [
      { message: { key: "divs.step.pairs", params: { n: big(n) } }, math: ds.filter((d) => d * d <= n).map((d) => `${n}=${d}\\cdot ${n / d}`).join(",\\quad ") },
      { message: { key: "divs.step.list" }, math: `D(${n})=\\{${ds.join(",")}\\}` },
    ],
  };
}

/** Match: four numbers, each with a divisor on the right that divides it and none of the others; one extra divides none. */
function matchDivisors(rng: Rng, level: number): InstanceBody | null {
  const L = atLevel(DIVISOR_LEVELS, level);
  const lo = Math.max(10, Math.floor(L.lo / 2)), hi = L.hi;
  const nums: number[] = [];
  for (let t = 0; t < 40 && nums.length < 4; t++) {
    const v = rng.int(lo, hi);
    if (!nums.includes(v) && divisorsOf(v).length >= 4) nums.push(v);
  }
  if (nums.length < 4) return null;
  const chosen: number[] = [];
  for (const v of nums) {
    const own = divisorsOf(v).filter((d) => d > 1 && d < v && nums.every((x) => x === v || x % d !== 0) && !chosen.includes(d));
    if (!own.length) return null;
    chosen.push(rng.pick(own));
  }
  let decoy = 0;
  for (let t = 0; t < 40 && !decoy; t++) {
    const d = rng.int(3, Math.max(4, Math.floor(hi / 4)));
    if (nums.every((x) => x % d !== 0) && !chosen.includes(d)) decoy = d;
  }
  if (!decoy) return null;
  const right = rng.shuffle([...chosen, decoy]);
  const pairs = chosen.map((d) => right.indexOf(d));
  if (pairs.every((p, i) => p === i)) return null;
  const item = (v: number): Item => ({ display: big(v) });
  return {
    prompt: variant(rng, "divs.match.prompt", 3),
    params: { kind: "match", numbers: nums, divisors: right },
    answer: { kind: "match", left: nums.map(item), right: right.map(item), pairs },
    distractors: [],
    hints: { general: { key: "hint.divs" } },
    solution: [
      ...nums.map((v, i) => ({ message: { key: "divs.step.is", params: { d: big(chosen[i]!), n: big(v) } }, math: `${v}=${chosen[i]}\\cdot ${v / chosen[i]!}` })),
      { message: { key: "divs.step.decoy", params: { d: big(decoy) } } },
    ],
  };
}

export const divisors = defineExercise({
  id: "integers.divisors",
  topic: "arithmetic.number-theory",
  tags: ["divisors", "factors", "number-theory", "whole-numbers"],
  curriculum: ["US.CCSS.4.OA.B.4", "US.CCSS.6.NS.B.4", "CO.MEN.6.PNS"],
  description:
    "Divisors of a number. Tick every divisor of a number among seven options, or match four numbers with a divisor that belongs to only one of them. Level 0: 12 to 40; level 1: 40 to 120; level 2: 120 to 400; level 3: 400 to 1500; level 4: 1500 to 10 000, with many divisors. Wrong options are one away from a divisor, multiples of the number, or share a factor with it without dividing it.",
  levels: 5,
  formats: ["multi-select", "match"],
  generate({ rng, level, format }) {
    return format === "match" ? matchDivisors(rng, level) : selectDivisors(rng, level);
  },
});

// ---------------------------------------------------------------------------------------------
// integers.primes

export const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};
const smallestFactor = (n: number) => {
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return d;
  return n;
};
const nextPrime = (n: number) => {
  let p = n + 1;
  while (!isPrime(p)) p++;
  return p;
};
const prevPrime = (n: number) => {
  let p = n - 1;
  while (p >= 2 && !isPrime(p)) p--;
  return p;
};

const PRIME_LEVELS: [number, number][] = [
  [3, 30],
  [30, 100],
  [100, 400],
  [400, 2000],
  [2000, 10_000],
];

/** Next or previous prime of n (typed); the wrong options are the composite odd number that looks prime, the prime after it, and the one on the other side. */
function primeNeighbour(rng: Rng, level: number): InstanceBody | null {
  const [lo, hi] = atLevel(PRIME_LEVELS, level);
  const n = rng.int(lo, hi);
  const dir = rng.chance(0.5) ? "next" : "previous";
  const p = dir === "next" ? nextPrime(n) : prevPrime(n);
  if (p < 2 || Math.abs(p - n) < (level >= 2 ? 2 : 1)) return null;
  const step = dir === "next" ? 1 : -1;
  const cands: Cand[] = [];
  // The first odd composite met on the way, which a quick check may take for a prime.
  const odd: number[] = [];
  for (let m = n + step; m !== p; m += step) if (m % 2 !== 0 && m > 1) odd.push(m);
  if (odd.length) cands.push(cand(rng.pick(odd), "prime-odd-composite"));
  cands.push(cand(dir === "next" ? nextPrime(p) : prevPrime(p), "prime-skipped"));
  const other = dir === "next" ? prevPrime(n) : nextPrime(n);
  if (other >= 2) cands.push(cand(other, "prime-wrong-direction"));
  if (isPrime(n)) cands.push(cand(n, "prime-included-start"));
  const between: number[] = [];
  for (let m = n + step; m !== p; m += step) between.push(m);
  return finish(rng, {
    prompt: variant(rng, `prime.${dir}.prompt`, 3, { n: big(n) }),
    params: { kind: dir, n },
    answer: rat(p),
    fmt: "frac",
    candidates: cands,
    pick: { keep: (r) => r.den === 1 && r.num >= 2 },
    solution: [
      ...(between.length
        ? [{ message: { key: "prime.step.skip" }, math: between.slice(0, 8).map((m) => `${m}=${smallestFactor(m)}\\cdot ${m / smallestFactor(m)}`).join(",\\quad ") + (between.length > 8 ? ",\\ \\dots" : "") }]
        : []),
      { message: { key: "prime.step.found", params: { p: big(p), r: Math.floor(Math.sqrt(p)), r1: Math.floor(Math.sqrt(p)) + 1 } } },
    ],
    hint: "hint.prime",
    minModelled: 2,
  });
}

/** Tick every prime among six numbers; the composites look prime (odd, often with no factor 2, 3 or 5). */
function selectPrimes(rng: Rng, level: number): InstanceBody | null {
  const [lo, hi] = atLevel(PRIME_LEVELS, level);
  const right = rng.int(2, 3);
  const rights: number[] = [];
  for (let t = 0; t < 200 && rights.length < right; t++) {
    const v = rng.int(lo, hi);
    if (isPrime(v) && !rights.includes(v)) rights.push(v);
  }
  if (rights.length < right) return null;
  const wrongs: { v: number; errorType: string }[] = [];
  for (let t = 0; t < 400 && wrongs.length < 6 - right; t++) {
    const v = rng.int(lo, hi);
    if (v % 2 === 0 || isPrime(v) || wrongs.some((w) => w.v === v) || v === 1) continue;
    const f = smallestFactor(v);
    const errorType = f >= 7 ? "prime-looks-prime" : "prime-odd-composite";
    // Keep at least one composite with no small factor once the numbers are big enough to have them.
    wrongs.push({ v, errorType });
  }
  if (wrongs.length < 6 - right) return null;
  if (level >= 1 && !wrongs.some((w) => w.errorType === "prime-looks-prime")) return null;
  const options: SelectOption[] = rng.shuffle([...rights.map((v) => ({ display: big(v), correct: true }) as SelectOption), ...wrongs.map((w) => ({ display: big(w.v), correct: false, errorType: w.errorType }))]);
  return {
    prompt: variant(rng, "prime.select.prompt", 3),
    params: { kind: "select", numbers: options.map((o) => Number(o.display)) },
    answer: { kind: "select", options },
    distractors: [],
    hints: hintsFor("hint.prime", options.map((o) => o.errorType)),
    solution: options.map((o): SolutionStep => {
      const v = Number(o.display), f = smallestFactor(v);
      return o.correct
        ? { message: { key: "prime.step.is", params: { p: o.display, r: Math.floor(Math.sqrt(v)), r1: Math.floor(Math.sqrt(v)) + 1 } } }
        : { message: { key: "prime.step.not", params: { m: o.display } }, math: `${v}=${f}\\cdot ${v / f}` };
    }),
  };
}

export const primes = defineExercise({
  id: "integers.primes",
  topic: "arithmetic.number-theory",
  tags: ["primes", "number-theory", "whole-numbers"],
  curriculum: ["US.CCSS.4.OA.B.4", "CO.MEN.6.PNS"],
  description:
    "Prime numbers: the next or previous prime of a number (typed), or tick every prime among six numbers. Level 0: up to 30; level 1: 30 to 100; level 2: 100 to 400; level 3: 400 to 2000; level 4: 2000 to 10 000. The wrong options are odd composites, often with no factor 2, 3 or 5 (91 = 7·13), a prime too far, or one on the wrong side.",
  levels: 5,
  formats: [...OPEN_FIRST, "multi-select"],
  generate({ rng, level, format }) {
    return format === "multi-select" ? selectPrimes(rng, level) : primeNeighbour(rng, level);
  },
});

// ---------------------------------------------------------------------------------------------
// integers.prime-factorization

/** Primes asked about (one exponent each in the typed answer), number range and at least how many prime factors (with repetition). */
const PF_LEVELS: { primes: number[]; lo: number; hi: number; omega: number }[] = [
  { primes: [2, 3, 5], lo: 12, hi: 100, omega: 3 },
  { primes: [2, 3, 5, 7], lo: 60, hi: 500, omega: 4 },
  { primes: [2, 3, 5, 7], lo: 300, hi: 3000, omega: 5 },
  { primes: [2, 3, 5, 7, 11], lo: 1000, hi: 20_000, omega: 6 },
  { primes: [2, 3, 5, 7, 11, 13], lo: 10_000, hi: 200_000, omega: 7 },
];

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (e: number) => String(e).split("").map((c) => SUP[Number(c)]).join("");
type Factors = [number, number][];
const factorText = (fs: Factors) => fs.filter(([, e]) => e > 0).map(([p, e]) => (e === 1 ? `${p}` : `${p}${sup(e)}`)).join(" · ");
const factorTex = (fs: Factors) => fs.filter(([, e]) => e > 0).map(([p, e]) => (e === 1 ? `${p}` : `${p}^{${e}}`)).join("\\cdot ");
const productOf = (fs: Factors) => fs.reduce((v, [p, e]) => v * p ** e, 1);

function drawFactorization(rng: Rng, level: number): { n: number; fs: Factors } | null {
  const L = atLevel(PF_LEVELS, level);
  const fs: Factors = L.primes.map((p) => [p, p <= 3 ? rng.int(0, level + 3) : rng.int(0, p <= 7 ? 2 : 1)]);
  const n = productOf(fs);
  const omega = fs.reduce((s, [, e]) => s + e, 0);
  const distinct = fs.filter(([, e]) => e > 0).length;
  if (n < L.lo || n > L.hi || omega < L.omega || distinct < Math.min(level + 2, 3)) return null;
  return { n, fs };
}

/** Prime-factorization steps: divide by the smallest prime each time. */
function pfSteps(n: number, fs: Factors): SolutionStep[] {
  const rows: string[] = [];
  let m = n;
  for (const [p, e] of fs)
    for (let i = 0; i < e; i++) {
      rows.push(`${m}\\div ${p}=${m / p}`);
      m /= p;
    }
  return [
    { message: { key: "pf.step.divide" }, math: rows.length <= 8 ? rows.join(",\\quad ") : `${rows.slice(0, 5).join(",\\quad ")},\\ \\dots,\\ ${rows.slice(-2).join(",\\quad ")}` },
    { message: { key: "pf.step.result" }, math: `${n}=${factorTex(fs)}` },
  ];
}

const expOption = (fs: Factors, errorType: string, text?: { display: string; math: string }): Distractor => ({ display: text?.display ?? factorText(fs), math: text?.math ?? factorTex(fs), errorType });

export const primeFactorization = defineExercise({
  id: "integers.prime-factorization",
  topic: "arithmetic.number-theory",
  tags: ["primes", "prime-factorization", "number-theory", "whole-numbers"],
  curriculum: ["US.CCSS.6.NS.B.4", "CO.MEN.6.PNS"],
  description:
    "Write a number as a product of primes. Typed: the exponent of each listed prime (0 when it does not appear). Choice: pick the prime factorization. Level 0: up to 100, primes 2, 3, 5; level 1: up to 500, adds 7; level 2: up to 3000; level 3: up to 20 000, adds 11; level 4: up to 200 000, adds 13. Wrong options keep a composite factor, miss a factor, or have an exponent off by one.",
  levels: 5,
  formats: ["open", "choice", "true-false"],
  generate({ rng, level, format }) {
    const drawn = drawFactorization(rng, level);
    if (!drawn) return null;
    const { n, fs } = drawn;
    const primesAsked = fs.map(([p]) => p);
    if (format === "open") {
      const part = (p: number, e: number) => ({
        label: { key: "pf.part.exponent", params: { p } } as MessageRef,
        answer: { kind: "rational", value: rat(e), display: String(e), math: String(e), equivalence: "value" } as ValueAnswer,
      });
      return {
        prompt: variant(rng, "pf.open.prompt", 3, { n: big(n), primes: primesAsked.join(", ") }),
        math: `${n}=${primesAsked.map((p, i) => `${p}^{${"abcdef"[i]}}`).join("\\cdot ")}`,
        params: { kind: "exponents", n, primes: primesAsked },
        answer: { kind: "multi", parts: fs.map(([p, e]) => part(p, e)) },
        distractors: [],
        hints: { general: { key: "hint.pf" } },
        solution: pfSteps(n, fs),
      };
    }
    // Choice: the factorization against three that are not.
    const wrong: Distractor[] = [];
    const present = fs.filter(([, e]) => e > 0);
    const sq = present.filter(([, e]) => e >= 2);
    if (sq.length) {
      // Same product, but one factor is composite: p² left as a number (2 · 4 · 5 for 40).
      const [p, e] = rng.pick(sq);
      const text: string[] = [], tex: string[] = [];
      for (const [q, f] of fs) {
        const k = q === p ? e - 2 : f;
        if (k > 0) {
          text.push(factorText([[q, k]]));
          tex.push(factorTex([[q, k]]));
        }
        if (q === p) {
          text.push(String(p * p));
          tex.push(String(p * p));
        }
      }
      wrong.push(expOption(fs, "pf-composite-factor", { display: text.join(" · "), math: tex.join("\\cdot ") }));
    }
    {
      const [p] = rng.pick(present);
      wrong.push(expOption(fs.map(([q, f]) => [q, q === p ? f + 1 : f] as [number, number]), "pf-exponent-off"));
    }
    {
      const [p] = rng.pick(present);
      const less = fs.map(([q, f]) => [q, q === p ? f - 1 : f] as [number, number]);
      if (less.some(([, e]) => e > 0)) wrong.push(expOption(less, "pf-missing-factor"));
    }
    {
      // Exponent and base swapped in one power (2³ written 3²).
      const sw = present.filter(([p, e]) => e >= 2 && e !== p && isPrime(e) && !fs.some(([q, f]) => q === e && f > 0));
      if (sw.length) {
        const [p, e] = rng.pick(sw);
        const swapped = fs.filter(([q]) => q !== p).concat([[e, p]]).sort((a, b) => a[0] - b[0]) as Factors;
        wrong.push(expOption(swapped, "pf-base-exponent-swapped"));
      }
    }
    const answerText = factorText(fs);
    const picked: Distractor[] = [];
    for (const d of rng.shuffle(wrong)) if (picked.length < 3 && d.display !== answerText && !picked.some((x) => x.display === d.display)) picked.push(d);
    if (picked.length < 3) return null;
    return {
      prompt: variant(rng, "pf.choice.prompt", 3, { n: big(n) }),
      params: { kind: "choice", n },
      answer: { kind: "expression", canonical: answerText, display: answerText, math: factorTex(fs), equivalence: "normalized-string" },
      distractors: picked,
      hints: hintsFor("hint.pf", picked.map((d) => d.errorType)),
      solution: pfSteps(n, fs),
    };
  },
});

// ---------------------------------------------------------------------------------------------
// integers.gcd and integers.lcm

type Ctx = { key: string };
const GCD_CONTEXTS = ["ribbons", "groups", "tiles"] as const;
const LCM_CONTEXTS = ["lights", "bells", "buses", "training"] as const;

/** Numbers sharing a factor g: g·a, g·b(, g·c) with the cofactors coprime as a whole and none dividing another. */
function withCommonFactor(rng: Rng, count: number, gLo: number, gHi: number, cLo: number, cHi: number): { g: number; xs: number[] } | null {
  const g = rng.int(gLo, gHi);
  const cs: number[] = [];
  for (let t = 0; t < 40 && cs.length < count; t++) {
    const c = rng.int(cLo, cHi);
    if (!cs.includes(c) && cs.every((x) => x % c !== 0 && c % x !== 0)) cs.push(c);
  }
  if (cs.length < count || cs.reduce((a, b) => gcd(a, b)) !== 1) return null;
  return { g, xs: cs.map((c) => g * c) };
}

/** The numbers as message params a, b (and c). */
const named = (xs: number[]) => Object.fromEntries(xs.map((x, i) => ["abc"[i]!, big(x)]));
/** Prime factorization in LaTeX with powers: 2^{3}\\cdot 3^{2}\\cdot 5. */
const factorsTex = (n: number) => {
  const fs: string[] = [];
  let m = n;
  for (let p = 2; p * p <= m; p++) {
    let e = 0;
    while (m % p === 0) {
      e++;
      m /= p;
    }
    if (e) fs.push(e === 1 ? String(p) : `${p}^{${e}}`);
  }
  if (m > 1) fs.push(String(m));
  return fs.join("\\cdot ");
};

/** gcd per level: [count of numbers, g range, cofactor range, word problem?]. */
const GCD_LEVELS: { count: number; g: [number, number]; c: [number, number]; word?: boolean }[] = [
  { count: 2, g: [2, 12], c: [2, 7] },
  { count: 2, g: [4, 30], c: [2, 9] },
  { count: 2, g: [6, 40], c: [2, 11], word: true },
  { count: 3, g: [6, 60], c: [2, 15] },
  { count: 2, g: [12, 250], c: [7, 60] },
];

export const greatestCommonDivisor = defineExercise({
  id: "integers.gcd",
  topic: "arithmetic.number-theory",
  tags: ["gcd", "greatest-common-divisor", "number-theory", "whole-numbers"],
  curriculum: ["US.CCSS.6.NS.B.4", "CO.MEN.6.PNS"],
  description:
    "Greatest common divisor. Level 0: two numbers up to 84; level 1: two numbers up to 270; level 2: word problems (equal pieces of ribbon, equal groups, square tiles); level 3: three numbers; level 4: two numbers up to 15 000 (Euclid's algorithm). The GCD is never 1 nor one of the numbers.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = atLevel(GCD_LEVELS, level);
    const drawn = withCommonFactor(rng, L.count, L.g[0], L.g[1], L.c[0], L.c[1]);
    if (!drawn) return null;
    const { g, xs } = drawn;
    if (xs.some((x) => x === g) || Math.max(...xs) < 12) return null;
    const l = xs.reduce(lcm);
    const cands: Cand[] = [];
    if (l <= 10_000_000) cands.push(cand(l, "gcd-gave-lcm"));
    for (let p = 2; p <= g; p++) if (g % p === 0 && g / p > 1) cands.push(cand(g / p, "gcd-not-greatest"));
    cands.push(cand(Math.min(...xs), "gcd-smallest-number"));
    if (L.count === 2) cands.push(cand(Math.abs(xs[1]! - xs[0]!), "gcd-difference"));
    const ctx: Ctx | null = L.word ? { key: `gcd.word.${rng.pick(GCD_CONTEXTS)}` } : null;
    const prompt = ctx ? { key: `${ctx.key}.prompt`, params: named(xs) } : variant(rng, `gcd.prompt.${L.count}`, 3, named(xs));
    return finish(rng, {
      prompt,
      params: { kind: ctx ? "word" : L.count === 3 ? "three" : "two", numbers: xs },
      answer: rat(g),
      fmt: "frac",
      candidates: cands,
      pick: { keep: (r) => r.den === 1 && r.num > 1 },
      solution: [
        { message: { key: "gcd.step.factor" }, math: xs.map((x) => `${x}=${factorsTex(x)}`).join(",\\quad ") },
        { message: { key: "gcd.step.common", params: { g } }, ...(isPrime(g) ? {} : { math: `${factorsTex(g)}=${g}` }) },
        ...(ctx ? [{ message: { key: `${ctx.key}.answer`, params: { g } } }] : []),
      ],
      hint: "hint.gcd",
      minModelled: 2,
    });
  },
});

/** lcm per level: count, factor ranges, word problem?, upper bound of the lcm. */
const LCM_LEVELS: { count: number; g: [number, number]; c: [number, number]; word?: boolean; max: number }[] = [
  { count: 2, g: [2, 4], c: [2, 6], max: 60 },
  { count: 2, g: [2, 6], c: [2, 9], word: true, max: 240 },
  { count: 2, g: [3, 12], c: [2, 11], word: true, max: 800 },
  { count: 3, g: [2, 6], c: [2, 9], word: true, max: 2000 },
  { count: 2, g: [6, 40], c: [5, 30], max: 20_000 },
];

export const leastCommonMultiple = defineExercise({
  id: "integers.lcm",
  topic: "arithmetic.number-theory",
  tags: ["lcm", "least-common-multiple", "number-theory", "whole-numbers"],
  curriculum: ["US.CCSS.6.NS.B.4", "CO.MEN.6.PNS"],
  description:
    "Least common multiple. Level 0: two small numbers; level 1: two events that repeat (lights, bells, buses, training), when do they coincide again; level 2: the same with larger periods; level 3: three events; level 4: two numbers whose LCM is in the thousands. The LCM is never the product when the numbers share a factor, nor one of the numbers.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const L = atLevel(LCM_LEVELS, level);
    const drawn = withCommonFactor(rng, L.count, L.g[0], L.g[1], L.c[0], L.c[1]);
    if (!drawn) return null;
    const { xs } = drawn;
    const l = xs.reduce(lcm);
    if (l > L.max || xs.includes(l)) return null;
    const g = xs.reduce(gcd);
    const prod = xs.reduce((a, b) => a * b, 1);
    const cands: Cand[] = [cand(prod, "lcm-product"), cand(2 * l, "lcm-not-least"), cand(xs.reduce((a, b) => a + b, 0), "lcm-sum")];
    if (g > 1) cands.push(cand(g, "lcm-gave-gcd"));
    const ctx: Ctx | null = L.word ? { key: `lcm.word${L.count === 3 ? "3" : ""}.${rng.pick(LCM_CONTEXTS)}` } : null;
    const prompt = ctx ? { key: `${ctx.key}.prompt`, params: named(xs) } : variant(rng, `lcm.prompt.${L.count}`, 3, named(xs));
    return finish(rng, {
      prompt,
      params: { kind: ctx ? "word" : L.count === 3 ? "three" : "two", numbers: xs },
      answer: rat(l),
      fmt: "frac",
      candidates: cands,
      pick: { keep: (r) => r.den === 1 && r.num > 1 },
      solution: [
        { message: { key: "lcm.step.factor" }, math: xs.map((x) => `${x}=${factorsTex(x)}`).join(",\\quad ") },
        { message: { key: "lcm.step.all" }, math: `${factorsTex(l)}=${l}` },
        ...(ctx ? [{ message: { key: `${ctx.key.replace(/^lcm\.word3?/, "lcm.word")}.answer`, params: { l: big(l) } } }] : []),
      ],
      hint: "hint.lcm",
      minModelled: 2,
    });
  },
});

export const numberTheory = [longMultiplication, multiples, divisors, primes, primeFactorization, greatestCommonDivisor, leastCommonMultiple];
