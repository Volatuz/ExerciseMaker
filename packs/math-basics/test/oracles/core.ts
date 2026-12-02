/**
 * Independent oracles. They recompute each answer from `instance.params` only, with different algorithms
 * from the generators (Pascal's triangle, brute-force counting, a real expression parser).
 * Do not import generator code here.
 */
import type { ExerciseInstance } from "@exammaker/core";
import type { Oracle } from "@exammaker/verify";

// ---- tiny exact rational arithmetic (independent of @exammaker/core) ----
type Q = [number, number];
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const q = (n: number, d = 1): Q => {
  if (d === 0) throw new Error("division by zero");
  const g = gcd(n, d) || 1;
  const s = d < 0 ? -1 : 1;
  return [(s * n) / g, (s * d) / g];
};
const qadd = (a: Q, b: Q) => q(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const qsub = (a: Q, b: Q) => q(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const qmul = (a: Q, b: Q) => q(a[0] * b[0], a[1] * b[1]);
const qdiv = (a: Q, b: Q) => q(a[0] * b[1], a[1] * b[0]);
const qeq = (a: Q, b: Q) => a[0] === b[0] && a[1] === b[1];
const parseQ = (s: string): Q => {
  const t = s.replace(/−/g, "-").trim();
  if (t.includes("/")) {
    const [n, d] = t.split("/");
    return q(Number(n), Number(d));
  }
  return q(Number(t));
};

// ---- combinations ----
function pascal(n: number): number[][] {
  const t: number[][] = [];
  for (let i = 0; i <= n; i++) {
    t[i] = [];
    for (let j = 0; j <= i; j++) t[i]![j] = j === 0 || j === i ? 1 : t[i - 1]![j - 1]! + t[i - 1]![j]!;
  }
  return t;
}
const T = pascal(40);
const Cn = (n: number, r: number) => (r < 0 || r > n ? 0 : T[n]![r]!);

export const combinationsOracle: Oracle = (inst) => {
  const p = inst.params as Record<string, number | string>;
  const n = p.n as number, r = p.r as number, a = p.a as number, b = p.b as number, x = p.x as number, y = p.y as number, v = p.v as number;
  let expected: number;
  switch (p.kind) {
    case "notation":
    case "context":
      expected = Cn(n, r);
      break;
    case "pairs": {
      expected = 0; // brute force: count unordered pairs
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) expected++;
      break;
    }
    case "groups":
      expected = Cn(a, x) * Cn(b, y);
      break;
    case "atleast": {
      // count by cases: k women, r-k men
      expected = 0;
      for (let k = 1; k <= r; k++) expected += Cn(b, k) * Cn(a, r - k);
      break;
    }
    case "diagonals": {
      expected = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (j - i !== 1 && !(i === 0 && j === n - 1)) expected++;
      break;
    }
    case "unknown": {
      let found = -1;
      for (let m = 2; m < 60; m++) if ((m * (m - 1)) / 2 === v) found = m;
      expected = found;
      break;
    }
    default:
      return `unknown kind ${String(p.kind)}`;
  }
  if (expected <= 0) return `degenerate expected value ${expected}`;
  const got = inst.answer.kind === "rational" ? inst.answer.value : null;
  if (!got || got.den !== 1 || got.num !== expected) return `answer ${JSON.stringify(got)} != expected ${expected}`;
  return null;
};

// ---- linear equations: parse and evaluate the stored equation ----
function evaluator(src: string, name: string): (x: Q) => Q {
  let i = 0;
  const peek = () => src[i];
  const parse = (x: Q): Q => {
    const expr = (): Q => {
      let v = term();
      while (peek() === "+" || peek() === "-") v = src[i++] === "+" ? qadd(v, term()) : qsub(v, term());
      return v;
    };
    const term = (): Q => {
      let v = unary();
      while (peek() === "*" || peek() === "/") v = src[i++] === "*" ? qmul(v, unary()) : qdiv(v, unary());
      return v;
    };
    const unary = (): Q => {
      if (peek() !== "-") return atom();
      i++;
      return qsub(q(0), unary());
    };
    const atom = (): Q => {
      const c = peek();
      if (c === "(") {
        i++;
        const v = expr();
        if (src[i++] !== ")") throw new Error("expected )");
        return v;
      }
      if (c === name) {
        i++;
        return x;
      }
      const m = /^\d+/.exec(src.slice(i));
      if (!m) throw new Error(`unexpected "${c}" at ${i} in ${src}`);
      i += m[0].length;
      return q(Number(m[0]));
    };
    i = 0;
    const v = expr();
    if (i !== src.length) throw new Error(`trailing input in ${src}`);
    return v;
  };
  return parse;
}

export const linearOracle: Oracle = (inst) => {
  const p = inst.params as { variable: string; left: string; right: string };
  const L = evaluator(p.left, p.variable), R = evaluator(p.right, p.variable);
  const f = (x: Q) => qsub(L(x), R(x));
  const f0 = f(q(0)), f1 = f(q(1));
  const slope = qsub(f1, f0);
  if (slope[0] === 0) return "equation is degenerate (no unique solution)";
  const root = qdiv(qsub(q(0), f0), slope);
  // Integer solutions up to level 2; from level 3 on a fraction is allowed.
  if (root[1] !== 1 && inst.level < 3) return `root ${root} is not an integer`;
  if (root[0] === 0) return "root is zero (degenerate)";
  if (inst.answer.kind !== "rational" || !qeq([inst.answer.value.num, inst.answer.value.den], root)) return `answer != recomputed root ${root}`;
  if (!qeq(f(root), q(0))) return "root does not satisfy the equation";
  for (const d of inst.distractors) {
    const val = parseQ(d.display.replace(/^\s*\w\s*=\s*/, ""));
    if (qeq(f(val), q(0))) return `distractor ${d.display} also solves the equation`;
  }
  return null;
};

// ---- slope ----
export const slopeOracle: Oracle = (inst) => {
  const p = inst.params as { case: string; a: string[]; b: string[] };
  const [x1, y1] = p.a.map(parseQ) as [Q, Q];
  const [x2, y2] = p.b.map(parseQ) as [Q, Q];
  if (qeq(x1, x2) && qeq(y1, y2)) return "points coincide";
  const vertical = qeq(x1, x2);
  if (vertical !== (p.case === "vertical")) return "case label disagrees with coordinates";
  if (!vertical && qeq(y1, y2) !== (p.case === "horizontal")) return "case label disagrees with coordinates";

  if (vertical) {
    if (inst.answer.kind !== "keyword") return "vertical line must have keyword answer";
  } else {
    const m = qdiv(qsub(y2, y1), qsub(x2, x1));
    if (inst.answer.kind !== "rational" || !qeq([inst.answer.value.num, inst.answer.value.den], m)) return `answer != recomputed slope ${m}`;
    for (const d of inst.distractors) {
      if (d.display === "undefined") continue;
      if (qeq(parseQ(d.display), m)) return `distractor ${d.display} equals slope`;
    }
  }
  if (!vertical && inst.distractors.some((d) => d.display === "undefined") && p.case !== "horizontal") return "'undefined' distractor outside horizontal case";

  // figure must show exactly these points and a line through them, all inside the viewport
  const fig = inst.figure;
  if (!fig) return "missing figure";
  const val = (x: Q) => x[0] / x[1];
  const pts = fig.elements.filter((e) => e.type === "point") as { at: { x: number; y: number }; label?: string }[];
  const A = pts.find((e) => e.label === "A"), B = pts.find((e) => e.label === "B");
  if (!A || !B) return "figure lacks labelled points A and B";
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  if (!near(A.at.x, val(x1)) || !near(A.at.y, val(y1)) || !near(B.at.x, val(x2)) || !near(B.at.y, val(y2))) return "figure points differ from params";
  const v = fig.viewport;
  for (const e of [A, B]) if (e.at.x < v.xMin || e.at.x > v.xMax || e.at.y < v.yMin || e.at.y > v.yMax) return "point outside viewport";
  if (inst.level === 0 && (v.xMin !== 0 || v.yMin !== 0)) return "level 0 must use first quadrant";
  return null;
};

// ---- means: exact rational arithmetic where possible, logarithms for the geometric mean ----
/** Data values have at most two decimal places (one below level 3); read them as exact hundredths. */
const tenths = (x: number): Q => q(Math.round(x * 100), 100);

function meanCheck(inst: ExerciseInstance, compute: (xs: number[]) => { exactInt: (k: number) => boolean; approx: number }): string | null {
  const p = inst.params as { values: number[]; rounded: boolean; places?: number };
  const xs = p.values;
  const places = p.places ?? 2;
  if ((p.places !== undefined) !== inst.level >= 3 || (inst.level >= 3 && places !== inst.level)) return `level ${inst.level} must round to ${inst.level >= 3 ? inst.level : 2} places`;
  const dataPlaces = inst.level >= 3 ? 2 : 1;
  if (!Array.isArray(xs) || xs.length < 2) return "need at least two values";
  if (xs.some((x) => !(x > 0) || Math.abs(x * 10 ** dataPlaces - Math.round(x * 10 ** dataPlaces)) > 1e-9)) return `values must be positive with at most ${dataPlaces} decimals`;
  if (inst.level >= 3 && !xs.some((x) => Math.abs(x * 10 - Math.round(x * 10)) > 1e-9)) return "levels 3 and 4 need values with hundredths";
  if (xs.every((x) => x === xs[0])) return "all values equal (degenerate)";
  if (p.rounded !== (inst.level !== 0)) return "rounding must be off at level 0 and on above it";
  if (inst.level === 0 && xs.some((x) => !Number.isInteger(x))) return "level 0 must use whole numbers";
  if (inst.level >= 2 && xs.length < [0, 0, 5, 5, 6][inst.level]!) return `level ${inst.level} needs more values`;
  if (inst.answer.kind !== "rational") return "answer must be rational";
  const a = inst.answer.value;
  const { exactInt, approx } = compute(xs);
  if (!p.rounded) {
    if (a.den !== 1) return `level 0 answer ${a.num}/${a.den} is not an integer`;
    if (!exactInt(a.num)) return `answer ${a.num} is not the exact mean`;
    return null;
  }
  if (inst.answer.equivalence !== "decimal") return "rounded answers need decimal equivalence";
  const unit = 10 ** places;
  if (unit % a.den !== 0) return `answer is not given to ${places} decimals`;
  if (inst.answer.display.split(".")[1]?.length !== places) return `answer ${inst.answer.display} is not written with ${places} decimals`;
  if (Math.abs(a.num / a.den - approx) > 0.5 / unit + 1e-9) return `answer ${a.num / a.den} is not ${approx} rounded to ${places} decimals`;
  if (Math.abs((inst.answer.tolerance ?? 0) - 1 / unit) > 1e-12) return `tolerance must be ${1 / unit}`;
  for (const d of inst.distractors) if (Math.abs(Number(d.display) - approx) <= 1 / unit) return `distractor ${d.display} is within tolerance of ${approx}`;
  return null;
}

export const geometricMeanOracle: Oracle = (inst) =>
  meanCheck(inst, (xs) => ({
    // exact check for integers: k^n equals the product, in BigInt
    exactInt: (k) => BigInt(k) ** BigInt(xs.length) === xs.reduce((acc, x) => acc * BigInt(x), 1n),
    approx: Math.exp(xs.reduce((s, x) => s + Math.log(x), 0) / xs.length),
  }));

export const harmonicMeanOracle: Oracle = (inst) =>
  meanCheck(inst, (xs) => {
    // Hundredths would overflow exact sums of reciprocals; above level 2 (never exact) use floating point.
    if (inst.level >= 3) return { exactInt: () => false, approx: xs.length / xs.reduce((s, x) => s + 1 / x, 0) };
    const recSum = xs.reduce<Q>((s, x) => qadd(s, qdiv(q(1), tenths(x))), q(0));
    const h = qdiv(q(xs.length), recSum);
    return { exactInt: (k) => qeq(h, q(k)), approx: h[0] / h[1] };
  });

export const quadraticMeanOracle: Oracle = (inst) =>
  meanCheck(inst, (xs) => {
    const ms = qdiv(xs.reduce<Q>((s, x) => qadd(s, qmul(tenths(x), tenths(x))), q(0)), q(xs.length));
    return { exactInt: (k) => qeq(q(k * k), ms), approx: Math.sqrt(ms[0] / ms[1]) };
  });

// ---- central tendency ----
/** Counting-based statistics: tallies instead of sorting, so the oracle shares no code path with the generator. */
function tally(xs: number[]): Map<number, number> {
  const t = new Map<number, number>();
  for (const x of xs) t.set(x, (t.get(x) ?? 0) + 1);
  return t;
}
/** k-th smallest (0-based) by walking the tally in increasing key order. */
function kth(xs: number[], k: number): number {
  const t = tally(xs);
  const keys = [...t.keys()].sort((a, b) => a - b);
  let seen = 0;
  for (const key of keys) {
    seen += t.get(key)!;
    if (k < seen) return key;
  }
  throw new Error("k out of range");
}

export const centralOracle: Oracle = (inst) => {
  const p = inst.params as { kind: string; data: number[]; mean?: number; places?: number };
  // Levels 3 and 4 give measurements with `places` decimals: work in whole units of 10^-places, then scale back.
  if ((p.places !== undefined) !== inst.level >= 3) return "decimal data belongs to levels 3 and 4 only";
  const unit = 10 ** (p.places ?? 0);
  if (!Array.isArray(p.data) || p.data.some((x) => Math.abs(x * unit - Math.round(x * unit)) > 1e-9)) return `data must have at most ${p.places ?? 0} decimals`;
  const xs = p.data.map((x) => Math.round(x * unit));
  const mean = p.mean === undefined ? undefined : p.mean * unit;
  if (xs.some((x) => !Number.isInteger(x) || x <= 0)) return "data must be positive";
  const total = xs.reduce((a, b) => a + b, 0);
  let expected: Q;
  switch (p.kind) {
    case "mean":
      expected = q(total, xs.length);
      break;
    case "median": {
      const n = xs.length;
      expected = n % 2 ? q(kth(xs, (n - 1) / 2)) : q(kth(xs, n / 2 - 1) + kth(xs, n / 2), 2);
      break;
    }
    case "mode": {
      const t = tally(xs);
      const top = Math.max(...t.values());
      const modes = [...t.entries()].filter(([, c]) => c === top).map(([v]) => v);
      if (modes.length !== 1 || top < 2) return `mode is not unique (${modes.join(", ")})`;
      expected = q(modes[0]!);
      break;
    }
    case "missing": {
      if (mean === undefined || Math.abs(mean - Math.round(mean)) > 1e-9) return "missing: mean must be a whole number of units";
      // brute force: the unique positive value v with (total + v) / (n + 1) = mean
      let found: number | null = null;
      for (let v = 1; v <= 1000 * unit; v++) if (total + v === Math.round(mean) * (xs.length + 1)) found = v;
      if (found === null) return "missing: no positive value gives that mean";
      expected = q(found);
      break;
    }
    default:
      return `unknown kind ${p.kind}`;
  }
  if (unit === 1 && expected[1] !== 1) return `answer ${expected[0]}/${expected[1]} is not an integer`;
  if (unit !== 1) expected = qdiv(expected, q(unit));
  if (inst.answer.kind !== "rational" || !qeq([inst.answer.value.num, inst.answer.value.den], expected)) return `answer != recomputed ${expected[0]}`;
  for (const d of inst.distractors) if (qeq(parseQ(d.display), expected)) return `distractor ${d.display} equals the answer`;
  return null;
};

// ---- range ----
export const rangeOracle: Oracle = (inst) => {
  const p = inst.params as { kind: string; data: number[]; range?: number };
  const xs = p.data;
  // one pass, no Math.max/min: track extremes by comparison
  let hi = Number.NEGATIVE_INFINITY, lo = Number.POSITIVE_INFINITY;
  for (const x of xs) {
    if (x > hi) hi = x;
    if (x < lo) lo = x;
  }
  let expected: number;
  if (p.kind === "basic" || p.kind === "temps") {
    expected = hi - lo;
    if (p.kind === "temps" && lo >= 0) return "temperature data must include a negative value";
    if (p.kind === "basic" && lo <= 0) return "basic data must be positive";
  } else {
    // brute force the extra value over a wide window and require exactly one fit that is a strict extreme
    const fits: number[] = [];
    for (let v = -500; v <= 500; v++) {
      const all = [...xs, v];
      let h = Number.NEGATIVE_INFINITY, l = Number.POSITIVE_INFINITY;
      for (const x of all) {
        if (x > h) h = x;
        if (x < l) l = x;
      }
      const strict = p.kind === "greater" ? v > hi : v < lo;
      if (strict && h - l === p.range) fits.push(v);
    }
    if (fits.length !== 1) return `expected one fitting value, found ${fits.length}`;
    expected = fits[0]!;
  }
  if (inst.answer.kind !== "rational" || !qeq([inst.answer.value.num, inst.answer.value.den], q(expected))) return `answer != recomputed ${expected}`;
  for (const d of inst.distractors) if (qeq(parseQ(d.display), q(expected))) return `distractor ${d.display} equals the answer`;
  return null;
};

// ---- probability ----
/** Enumerate the sample space explicitly and count, independent of the generator's arithmetic. */
export const probabilityOracle: Oracle = (inst) => {
  const p = inst.params as Record<string, any>;
  let space: unknown[];
  let hit: (o: any) => boolean;
  switch (p.kind) {
    case "bag":
    case "bag-not": {
      space = [];
      for (const color of ["red", "blue", "green"]) for (let i = 0; i < p.counts[color]; i++) space.push(color);
      hit = p.kind === "bag" ? (o) => o === p.color : (o) => o !== p.color;
      break;
    }
    case "die": {
      space = [1, 2, 3, 4, 5, 6];
      const primes = new Set([2, 3, 5]);
      const tests: Record<string, (x: number) => boolean> = {
        even: (x) => x % 2 === 0, odd: (x) => x % 2 !== 0, gt: (x) => x > p.k, atmost: (x) => x <= p.k, mult3: (x) => x % 3 === 0, prime: (x) => primes.has(x),
      };
      if (!tests[p.event]) return `unknown die event ${p.event}`;
      hit = tests[p.event]!;
      break;
    }
    case "cards": {
      space = Array.from({ length: p.n }, (_, i) => i + 1);
      hit = p.event === "mult" ? (x) => x % p.m === 0 : (x) => x > p.k;
      break;
    }
    case "two-dice": {
      space = [];
      for (const a of [1, 2, 3, 4, 5, 6]) for (const b of [1, 2, 3, 4, 5, 6]) space.push(a + b);
      hit = p.event === "eq" ? (x) => x === p.s : (x) => x > p.s;
      break;
    }
    default:
      return `unknown kind ${p.kind}`;
  }
  const fav = space.filter(hit).length;
  if (fav === 0 || fav === space.length) return "event is impossible or certain";
  const expected = q(fav, space.length);
  if (inst.answer.kind !== "rational" || !qeq([inst.answer.value.num, inst.answer.value.den], expected)) return `answer != recomputed ${expected.join("/")}`;
  for (const d of inst.distractors) {
    const v = parseQ(d.display);
    if (qeq(v, expected)) return `distractor ${d.display} equals the answer`;
    if (v[0] <= 0 || v[0] >= v[1]) return `distractor ${d.display} is not a probability strictly between 0 and 1`;
  }
  return null;
};

// ---- permutations ----
/** Count arrangements by explicit enumeration (small n) so no factorial formula is shared with the generator. */
function countSequences(pool: string[], len: number, reuse: boolean, accept: (seq: string[]) => boolean = () => true): number {
  let total = 0;
  const seen = new Set<string>();
  const walk = (seq: string[], left: string[]) => {
    if (seq.length === len) {
      const key = seq.join(" ");
      if (!seen.has(key) && accept(seq)) total++;
      seen.add(key);
      return;
    }
    left.forEach((x, i) => walk([...seq, x], reuse ? left : [...left.slice(0, i), ...left.slice(i + 1)]));
  };
  walk([], pool);
  return total;
}

export const permutationsOracle: Oracle = (inst) => {
  const p = inst.params as Record<string, any>;
  const items = (n: number) => Array.from({ length: n }, (_, i) => `i${i}`);
  let expected: number;
  switch (p.kind) {
    case "arrange":
      expected = countSequences(items(p.n), p.n, false);
      break;
    case "podium":
      // product of choices, cross-checked by enumeration when small enough
      expected = 1;
      for (let i = 0; i < p.r; i++) expected *= p.n - i;
      if (p.n <= 9 && countSequences(items(p.n), p.r, false) !== expected) return "podium: enumeration disagrees";
      break;
    case "codes":
      expected = countSequences(items(p.k), p.r, true);
      break;
    case "repeated": {
      const letters = String(p.letters).split(", ");
      if (letters.length !== p.n) return "repeated: letter count mismatch";
      if (new Set(letters).size === letters.length) return "repeated: no letter repeats";
      expected = countSequences(letters, letters.length, false);
      break;
    }
    case "together":
      expected = countSequences(items(p.n), p.n, false, (s) => Math.abs(s.indexOf("i0") - s.indexOf("i1")) === 1);
      break;
    case "unknown": {
      const fits: number[] = [];
      for (let n = 2; n <= 200; n++) if (n * (n - 1) === p.v) fits.push(n);
      if (fits.length !== 1) return `unknown: ${fits.length} solutions`;
      expected = fits[0]!;
      break;
    }
    default:
      return `unknown kind ${p.kind}`;
  }
  if (inst.answer.kind !== "rational" || !qeq([inst.answer.value.num, inst.answer.value.den], q(expected))) return `answer != recomputed ${expected}`;
  for (const d of inst.distractors) if (qeq(parseQ(d.display), q(expected))) return `distractor ${d.display} equals the answer`;
  return null;
};

export type { ExerciseInstance };
