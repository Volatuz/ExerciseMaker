/**
 * Exact rational arithmetic and an expression evaluator for the independent oracles.
 * Deliberately shares no code with @exammaker/core or the generators: BigInt fractions and a recursive-descent parser.
 *
 * Grammar (ASCII, as generators store it in params.expr):
 *   expr   := term (("+" | "-") term)*
 *   term   := unary (("*" | "/") unary)*
 *   unary  := "-" unary | power
 *   power  := atom ("^" unary)?          (right-associative; -2^2 = -(2^2))
 *   atom   := number | "(" expr ")" | fn "(" expr ("," expr)? ")"
 *   fn     := abs | sqrt | root(n, x) | log(b, x)
 * Numbers may be decimals ("2.75"). Roots and logarithms must come out exact, or evaluation throws.
 */

export class Q {
  readonly n: bigint;
  readonly d: bigint;
  constructor(n: bigint, d = 1n) {
    if (d === 0n) throw new Error("division by zero");
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    const g = bgcd(n < 0n ? -n : n, d);
    this.n = n / g;
    this.d = d / g;
  }
  static of(x: number | string): Q {
    const s = String(x).replace(/−/g, "-").trim();
    const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
    if (m) {
      const frac = m[3] ?? "";
      return new Q(BigInt(`${m[1]}${m[2]}${frac}`), 10n ** BigInt(frac.length));
    }
    const f = /^(-?\d+)\/(\d+)$/.exec(s);
    if (f) return new Q(BigInt(f[1]!), BigInt(f[2]!));
    throw new Error(`not a number: ${s}`);
  }
  add(o: Q) {
    return new Q(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  sub(o: Q) {
    return new Q(this.n * o.d - o.n * this.d, this.d * o.d);
  }
  mul(o: Q) {
    return new Q(this.n * o.n, this.d * o.d);
  }
  div(o: Q) {
    return new Q(this.n * o.d, this.d * o.n);
  }
  neg() {
    return new Q(-this.n, this.d);
  }
  abs() {
    return new Q(this.n < 0n ? -this.n : this.n, this.d);
  }
  pow(e: number): Q {
    if (!Number.isInteger(e)) throw new Error("non-integer exponent");
    if (e < 0) return new Q(1n).div(this.pow(-e));
    return new Q(this.n ** BigInt(e), this.d ** BigInt(e));
  }
  eq(o: Q) {
    return this.n === o.n && this.d === o.d;
  }
  lt(o: Q) {
    return this.n * o.d < o.n * this.d;
  }
  isInt() {
    return this.d === 1n;
  }
  num() {
    return Number(this.n) / Number(this.d);
  }
  toString() {
    return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`;
  }
}

function bgcd(a: bigint, b: bigint): bigint {
  while (b !== 0n) [a, b] = [b, a % b];
  return a === 0n ? 1n : a;
}

/** Exact integer k-th root of a non-negative bigint, or null. Binary search, no floating point. */
function iroot(x: bigint, k: number): bigint | null {
  let lo = 0n, hi = 1n;
  while (hi ** BigInt(k) < x) hi *= 2n;
  while (lo < hi) {
    const mid = (lo + hi) / 2n;
    if (mid ** BigInt(k) < x) lo = mid + 1n;
    else hi = mid;
  }
  return lo ** BigInt(k) === x ? lo : null;
}

export function qroot(x: Q, k: number): Q {
  if (x.n < 0n) {
    if (k % 2 === 0) throw new Error("even root of a negative number");
    return qroot(x.neg(), k).neg();
  }
  const n = iroot(x.n, k), d = iroot(x.d, k);
  if (n === null || d === null) throw new Error(`root ${k} of ${x} is not exact`);
  return new Q(n, d);
}

/** Exact logarithm: the integer e with b^e = x, searched in [-60, 60]. */
export function qlog(b: Q, x: Q): Q {
  for (let e = -60; e <= 60; e++) if (b.pow(e).eq(x)) return new Q(BigInt(e));
  throw new Error(`log of ${x} in base ${b} is not an integer`);
}

export function evaluate(src: string): Q {
  const s = src.replace(/\s+/g, "").replace(/−/g, "-");
  let i = 0;
  const peek = () => s[i];
  const expect = (c: string) => {
    if (s[i] !== c) throw new Error(`expected "${c}" at ${i} in ${src}`);
    i++;
  };
  const expr = (): Q => {
    let v = term();
    while (peek() === "+" || peek() === "-") {
      const op = s[i++];
      const r = term();
      v = op === "+" ? v.add(r) : v.sub(r);
    }
    return v;
  };
  const term = (): Q => {
    let v = unary();
    while (peek() === "*" || peek() === "/") {
      const op = s[i++];
      const r = unary();
      v = op === "*" ? v.mul(r) : v.div(r);
    }
    return v;
  };
  const unary = (): Q => {
    if (peek() === "-") {
      i++;
      return unary().neg();
    }
    return power();
  };
  const power = (): Q => {
    const base = atom();
    if (peek() !== "^") return base;
    i++;
    const e = unary();
    if (!e.isInt()) throw new Error("non-integer exponent");
    return base.pow(Number(e.n));
  };
  const atom = (): Q => {
    if (peek() === "(") {
      i++;
      const v = expr();
      expect(")");
      return v;
    }
    const fn = /^[a-z]+/.exec(s.slice(i))?.[0];
    if (fn) {
      i += fn.length;
      expect("(");
      const a = expr();
      let b: Q | null = null;
      if (peek() === ",") {
        i++;
        b = expr();
      }
      expect(")");
      switch (fn) {
        case "abs":
          return a.abs();
        case "sqrt":
          return qroot(a, 2);
        case "root":
          return qroot(b!, Number(a.n));
        case "log":
          return qlog(a, b!);
        default:
          throw new Error(`unknown function ${fn}`);
      }
    }
    const m = /^\d+(\.\d+)?/.exec(s.slice(i));
    if (!m) throw new Error(`unexpected "${s.slice(i, i + 5)}" at ${i} in ${src}`);
    i += m[0].length;
    return Q.of(m[0]);
  };
  const v = expr();
  if (i !== s.length) throw new Error(`trailing input at ${i} in ${src}`);
  return v;
}

/** The instance's rational answer as a Q. */
export function answerQ(inst: { answer: { kind: string; value?: { num: number; den: number } } }): Q {
  if (inst.answer.kind !== "rational" || !inst.answer.value) throw new Error("not a rational answer");
  return new Q(BigInt(inst.answer.value.num), BigInt(inst.answer.value.den));
}

/** null if the answer equals `expected`, else a message. */
export function same(inst: Parameters<typeof answerQ>[0], expected: Q): string | null {
  const got = answerQ(inst);
  return got.eq(expected) ? null : `expected ${expected}, generator says ${got}`;
}

/** Oracle for generators that store the whole computation in params.expr. */
export const exprOracle = (inst: { params: Record<string, unknown>; answer: { kind: string; value?: { num: number; den: number } } }) => {
  try {
    return same(inst, evaluate(String(inst.params.expr)));
  } catch (e) {
    return `could not evaluate ${String(inst.params.expr)}: ${(e as Error).message}`;
  }
};
