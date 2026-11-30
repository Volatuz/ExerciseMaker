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
    const unary = (): Q => (peek() === "-" ? (i++, qsub(q(0), unary())) : atom());
    const atom = (): Q => {
      const c = peek();
      if (c === "(") {
        i++;
        const v = expr();
        if (src[i++] !== ")") throw new Error("expected )");
        return v;
      }
      if (c === name) return i++, x;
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
  if (root[1] !== 1) return `root ${root} is not an integer`;
  if (root[0] === 0) return "root is zero (degenerate)";
  if (inst.answer.kind !== "rational" || !qeq([inst.answer.value.num, inst.answer.value.den], root)) return `answer != recomputed root ${root}`;
  if (!qeq(f(q(root[0])), q(0))) return "root does not satisfy the equation";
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
/** Data values have at most one decimal place; read them as exact tenths. */
const tenths = (x: number): Q => q(Math.round(x * 10), 10);

function meanCheck(inst: ExerciseInstance, compute: (xs: number[]) => { exactInt: (k: number) => boolean; approx: number }): string | null {
  const p = inst.params as { values: number[]; rounded: boolean };
  const xs = p.values;
  if (!Array.isArray(xs) || xs.length < 2) return "need at least two values";
  if (xs.some((x) => !(x > 0) || Math.abs(x * 10 - Math.round(x * 10)) > 1e-9)) return "values must be positive with at most one decimal";
  if (xs.every((x) => x === xs[0])) return "all values equal (degenerate)";
  if (p.rounded !== (inst.level !== 0)) return "rounding must be off at level 0 and on above it";
  if (inst.level === 0 && xs.some((x) => !Number.isInteger(x))) return "level 0 must use whole numbers";
  if (inst.level === 2 && xs.length < 5) return "level 2 needs at least five values";
  if (inst.answer.kind !== "rational") return "answer must be rational";
  const a = inst.answer.value;
  const { exactInt, approx } = compute(xs);
  if (!p.rounded) {
    if (a.den !== 1) return `level 0 answer ${a.num}/${a.den} is not an integer`;
    if (!exactInt(a.num)) return `answer ${a.num} is not the exact mean`;
    return null;
  }
  if (inst.answer.equivalence !== "decimal") return "rounded answers need decimal equivalence";
  if (a.den !== 100 && 100 % a.den !== 0) return "answer is not given to hundredths";
  if (Math.abs(a.num / a.den - approx) > 0.005 + 1e-9) return `answer ${a.num / a.den} is not ${approx} rounded to 2 decimals`;
  for (const d of inst.distractors) if (Math.abs(Number(d.display) - approx) <= 0.01) return `distractor ${d.display} is within tolerance of ${approx}`;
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
    const recSum = xs.reduce<Q>((s, x) => qadd(s, qdiv(q(1), tenths(x))), q(0));
    const h = qdiv(q(xs.length), recSum);
    return { exactInt: (k) => qeq(h, q(k)), approx: h[0] / h[1] };
  });

export const quadraticMeanOracle: Oracle = (inst) =>
  meanCheck(inst, (xs) => {
    const ms = qdiv(xs.reduce<Q>((s, x) => qadd(s, qmul(tenths(x), tenths(x))), q(0)), q(xs.length));
    return { exactInt: (k) => qeq(q(k * k), ms), approx: Math.sqrt(ms[0] / ms[1]) };
  });

export type { ExerciseInstance };
