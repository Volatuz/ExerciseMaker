/**
 * Oracles for ratios, scales, proportional sharing, simple interest, percentage change and the kind of variation.
 * Independent of the generators: each answer is worked out again from the numbers the question shows, in exact
 * BigInt fractions, with the textbook formula (fundamental property, I = C · r · t / 100, change ÷ original × 100...).
 */
import type { Oracle } from "@exammaker/verify";
import { Q, same } from "./exact.js";

type Inst = Parameters<Oracle>[0];
const q = (x: unknown) => Q.of(String(x));
const P = (inst: Inst) => inst.params as Record<string, unknown>;
const ONE = Q.of(1), HUNDRED = Q.of(100);

const qgcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : qgcd(b, a % b));

/** Reads "p:q" and checks it is a ratio of whole numbers in lowest terms equal to a : b. */
function checkRatio(text: string, a: Q, b: Q): string | null {
  const m = /^(\d+):(\d+)$/.exec(text);
  if (!m) return `cannot read ratio ${text}`;
  const x = BigInt(m[1]!), y = BigInt(m[2]!);
  if (x === 0n || y === 0n) return "a term is zero";
  if (qgcd(x, y) !== 1n) return `${text} is not in lowest terms`;
  return new Q(x).mul(b).eq(new Q(y).mul(a)) ? null : `${text} is not equal to ${a}:${b}`;
}

// ---- Ratios and proportions

export const ratiosOracle: Oracle = (inst) => {
  const p = P(inst);
  const kind = String(p.kind);
  if (kind === "simplify" || kind === "simplify-decimal" || kind === "simplify-fraction") {
    if (inst.answer.kind !== "expression") return "expected an expression answer";
    const err = checkRatio(inst.answer.canonical, q(p.a), q(p.b));
    if (err) return err;
    for (const d of inst.distractors) {
      const m = /^(\d+):(\d+)$/.exec(d.display);
      if (m && checkRatio(d.display, q(p.a), q(p.b)) === null) return `distractor ${d.display} is also right`;
    }
    return null;
  }
  if (kind === "missing" || kind === "missing-decimal") {
    // a : b = c : d, so a · d = b · c.
    const t = (p.terms as (string | null)[]).map((x) => (x === null ? null : q(x)));
    const hide = t.findIndex((x) => x === null);
    if (hide < 0 || t.filter((x) => x === null).length !== 1) return "exactly one term must be missing";
    const [a, b, c, d] = t;
    let x: Q;
    if (hide === 0) x = b!.mul(c!).div(d!);
    else if (hide === 1) x = a!.mul(d!).div(c!);
    else if (hide === 2) x = a!.mul(d!).div(b!);
    else x = b!.mul(c!).div(a!);
    return same(inst, x);
  }
  if (kind === "other-part") {
    // given is the first quantity, p parts; the second is q parts.
    return same(inst, q(p.given).div(q(p.p)).mul(q(p.q)));
  }
  if (kind === "from-difference") {
    const pp = q(p.p), qq = q(p.q);
    const parts = pp.sub(qq).abs();
    if (parts.n === 0n) return "equal parts";
    const one = q(p.diff).div(parts);
    return same(inst, one.mul(p.ask === "first" ? pp : qq));
  }
  return `unknown kind ${kind}`;
};

// ---- Scales

export const scaleOracle: Oracle = (inst) => {
  const p = P(inst);
  const CM_PER_M = HUNDRED, CM_PER_KM = Q.of(100000);
  switch (p.kind) {
    case "plan-to-real":
      return same(inst, q(p.cm).mul(q(p.n)).div(CM_PER_M));
    case "real-to-map":
      return same(inst, q(p.km).mul(CM_PER_KM).div(q(p.n)));
    case "find-scale-map":
      return same(inst, q(p.real).mul(CM_PER_KM).div(q(p.cm)));
    case "find-scale-plan":
      return same(inst, q(p.real).mul(CM_PER_M).div(q(p.cm)));
    case "map-to-real-km":
      return same(inst, q(p.cm).mul(q(p.n)).div(CM_PER_KM));
    case "real-area": {
      const side = (x: unknown) => q(x).mul(q(p.n)).div(CM_PER_M);
      return same(inst, side(p.a).mul(side(p.b)));
    }
    case "rescale":
      return same(inst, q(p.cm).mul(q(p.n1)).div(q(p.n2)));
    default:
      return `unknown kind ${p.kind}`;
  }
};

// ---- Proportional sharing

export const sharingOracle: Oracle = (inst) => {
  const p = P(inst);
  const data = (p.data as number[]).map(q);
  const inverse = String(p.kind).startsWith("inverse");
  if (data.some((x) => x.n <= 0n)) return "data must be positive";
  const w = inverse ? data.map((x) => ONE.div(x)) : data;
  const sum = w.reduce((s, x) => s.add(x), Q.of(0));
  const shares = w.map((x) => q(p.total).mul(x).div(sum));
  if (!shares.every((s) => s.isInt())) return "a share is not a whole number";
  const total = shares.reduce((s, x) => s.add(x), Q.of(0));
  if (!total.eq(q(p.total))) return "the shares do not add up to the total";
  return same(inst, shares[Number(p.who)]!);
};

// ---- Simple interest

export const simpleInterestOracle: Oracle = (inst) => {
  const p = P(inst);
  const interest = (C: Q, r: Q, years: Q) => C.mul(r).mul(years).div(HUNDRED);
  switch (p.kind) {
    case "interest":
      return same(inst, interest(q(p.C), q(p.r), q(p.t)));
    case "amount":
      return same(inst, q(p.C).add(interest(q(p.C), q(p.r), q(p.t))));
    case "months":
      return same(inst, interest(q(p.C), q(p.r), q(p.m).div(Q.of(12))));
    case "monthly-rate":
      // Rate per month and time in months: the units agree.
      return same(inst, interest(q(p.C), q(p.r), q(p.m)));
    case "find-rate":
      return same(inst, q(p.I).mul(HUNDRED).div(q(p.C).mul(q(p.t))));
    case "find-time":
      return same(inst, q(p.I).mul(HUNDRED).div(q(p.C).mul(q(p.r))));
    case "capital-from-interest":
      return same(inst, q(p.I).mul(HUNDRED).div(q(p.r).mul(q(p.t))));
    case "capital-from-amount":
      // M = C (1 + r t / 100)
      return same(inst, q(p.M).div(ONE.add(q(p.r).mul(q(p.t)).div(HUNDRED))));
    default:
      return `unknown kind ${p.kind}`;
  }
};

// ---- Percentage change

/** Rounds |x| to tenths, halves up; a value exactly halfway is an error (the prompt gives no rule for it). */
function roundTenths(x: Q): Q | null {
  const t = x.abs().mul(Q.of(10));
  const fl = t.n / t.d;
  const rest = t.sub(new Q(fl));
  if (rest.eq(new Q(1n, 2n))) return null;
  return new Q(rest.lt(new Q(1n, 2n)) ? fl : fl + 1n, 10n);
}

export const percentChangeOracle: Oracle = (inst) => {
  const p = P(inst);
  const kind = String(p.kind);
  if (kind === "successive") {
    const f = (x: unknown, dir: unknown) => ONE.add((dir === "up" ? q(x) : q(x).neg()).div(HUNDRED));
    return same(inst, f(p.p, p.dp).mul(f(p.q, p.dq)).sub(ONE).mul(HUNDRED));
  }
  const before = q(p.before), after = q(p.after);
  const up = before.lt(after);
  if ((p.dir === "up") !== up) return "the direction does not match the numbers";
  if (kind === "increase" && !up) return "an increase must go up";
  if (kind === "decrease" && up) return "a decrease must go down";
  const change = after.sub(before).abs().div(before).mul(HUNDRED);
  if (kind === "increase" || kind === "decrease") return same(inst, change);
  if (kind === "rounded-increase" || kind === "rounded-decrease") {
    if (change.mul(Q.of(10)).isInt()) return "the change is exact to tenths; nothing to round";
    const r = roundTenths(change);
    return r ? same(inst, r) : "the change is exactly halfway between two tenths";
  }
  return `unknown kind ${kind}`;
};

// ---- Direct, inverse or neither: test every pair in the table.

export const variationTypeOracle: Oracle = (inst) => {
  const p = P(inst);
  const xs = (p.xs as number[]).map(q), ys = (p.ys as string[]).map(q);
  if (xs.length !== ys.length || xs.length < 3) return "bad table";
  const quotients = xs.map((x, i) => ys[i]!.div(x)), products = xs.map((x, i) => ys[i]!.mul(x));
  const allEq = (v: Q[]) => v.every((x) => x.eq(v[0]!));
  let truth: string;
  if (allEq(quotients)) truth = `direct ${quotients[0]}`;
  else if (allEq(products)) truth = `inverse ${products[0]}`;
  else truth = "neither";
  const read = (display: string): string => {
    if (display === "neither") return "neither";
    const m = /^(direct|inverse), k = (.+)$/.exec(display);
    if (!m) return `?${display}`;
    try {
      return `${m[1]} ${q(m[2]!)}`;
    } catch {
      return `?${display}`;
    }
  };
  if (inst.answer.kind !== "keyword") return "expected a keyword answer";
  const got = read(inst.answer.display);
  if (got !== truth) return `expected ${truth}, generator says ${got}`;
  const kind = String(p.kind);
  if (!truth.startsWith(kind.split("-")[0]!)) return `params say ${kind}, the table says ${truth}`;
  for (const d of inst.distractors) if (read(d.display) === truth) return `distractor ${d.display} is also right`;
  return null;
};
