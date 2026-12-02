/** Oracles for ordering questions ("greatest", "least", "k-th from the smallest"). Independent of generator code. */
import type { Oracle } from "@exammaker/verify";
import { Q, same } from "./exact.js";

/** The shown items are the given numbers, in the given order, and the answer lists them from least to greatest (or reversed). */
function orderCheck(inst: Parameters<Oracle>[0], xs: Q[], ordered: Q[], direction: string | undefined): string | null {
  const a = inst.answer;
  if (a.kind !== "order") return `expected an order answer, got ${a.kind}`;
  const shown = a.items.map((x) => Q.of(x.display.replace(/−/g, "-")));
  if (shown.length !== xs.length || shown.some((v, i) => !v.eq(xs[i]!))) return "items differ from the given numbers";
  const want = direction === "asc" ? ordered : direction === "desc" ? [...ordered].reverse() : null;
  if (!want) return `bad direction ${direction}`;
  return a.order.every((k, pos) => shown[k]!.eq(want[pos]!)) ? null : `wrong order ${a.order.join(",")}`;
}

/**
 * params: { kind: "greatest" | "least" | "position" | "order", numbers: (number | string)[], k?, direction? }.
 * Numbers may be "a/b" or decimals.
 */
export const compareOracle: Oracle = (inst) => {
  const p = inst.params as { kind: string; numbers: (number | string)[]; k?: number };
  const xs = p.numbers.map((v) => Q.of(v));
  // selection by repeated minimum (not a sort), to stay independent of the generator
  const pool = [...xs];
  const ordered: Q[] = [];
  while (pool.length) {
    let m = 0;
    for (let i = 1; i < pool.length; i++) if (pool[i]!.lt(pool[m]!)) m = i;
    ordered.push(pool.splice(m, 1)[0]!);
  }
  if (new Set(xs.map(String)).size !== xs.length) return "numbers are not distinct";
  if (p.kind === "order") return orderCheck(inst, xs, ordered, (p as { direction?: string }).direction);
  const expected = p.kind === "greatest" ? ordered[ordered.length - 1]! : p.kind === "least" ? ordered[0]! : ordered[(p.k ?? 0) - 1];
  if (!expected) return `bad kind/k ${p.kind}/${p.k}`;
  return same(inst, expected);
};

const qs = (v: unknown) => Q.of(String(v));

/** params: { left: [a, b], right: [x | null, y | null] }: the missing term from equal cross products. */
export const equivalentOracle: Oracle = (inst) => {
  if (inst.params.kind === "select") return selectEquivalentOracle(inst);
  const p = inst.params as { left: [number, number]; right: [number | null, number | null] };
  const [a, b] = p.left.map(qs) as [Q, Q];
  const [x, y] = p.right;
  // a/b = x/y  <=>  a*y = b*x
  const expected = x === null ? a.mul(qs(y)).div(b) : b.mul(qs(x)).div(a);
  return same(inst, expected);
};

export const simplifyOracle: Oracle = (inst) => same(inst, qs(inst.params.a).div(qs(inst.params.b)));

export const mixedOracle: Oracle = (inst) => {
  const p = inst.params as Record<string, number> & { kind: string };
  if (p.kind === "to-improper") return same(inst, qs(p.whole).mul(qs(p.den)).add(qs(p.num)).div(qs(p.den)).mul(qs(p.sign)));
  return same(inst, qs(p.num).div(qs(p.den)));
};

export const fractionWordOracle: Oracle = (inst) => {
  const p = inst.params as Record<string, string | number>;
  const one = Q.of(1);
  switch (p.kind) {
    case "of-quantity":
      return same(inst, qs(p.total).mul(qs(p.a)).div(qs(p.b)));
    case "remaining":
      return same(inst, one.sub(qs(p.a)).sub(qs(p.c)));
    case "whole":
      return same(inst, qs(p.left).div(one.sub(qs(p.a))));
    case "of-remaining":
      return same(inst, one.sub(qs(p.a)).mul(one.sub(qs(p.c))));
    default:
      return `unknown kind ${String(p.kind)}`;
  }
};

/** Multi-select: an option is right exactly when it has the value of the given fraction (cross products). */
function selectEquivalentOracle(inst: Parameters<Oracle>[0]): string | null {
  const p = inst.params as { given: [number, number]; options: [number, number][] };
  const a = inst.answer;
  if (a.kind !== "select") return `expected a select answer, got ${a.kind}`;
  if (a.options.length !== p.options.length) return "options differ from params";
  for (const [i, o] of a.options.entries()) {
    const [c, d] = p.options[i]!;
    if (o.display !== `${c}/${d}`) return `option ${i} shows ${o.display}, params say ${c}/${d}`;
    const equal = BigInt(c) * BigInt(p.given[1]) === BigInt(d) * BigInt(p.given[0]);
    if (o.correct !== equal) return `option ${o.display} is marked ${o.correct ? "right" : "wrong"}`;
  }
  return null;
}

/** Match: each fraction is paired with the decimal equal to it; the one decimal left over equals none. */
function matchDecimalsOracle(inst: Parameters<Oracle>[0]): string | null {
  const p = inst.params as { fractions: string[]; decimals: string[] };
  const a = inst.answer;
  if (a.kind !== "match") return `expected a match answer, got ${a.kind}`;
  const fs = p.fractions.map(qs), ds = p.decimals.map(qs);
  if (a.left.some((x, i) => !Q.of(x.display).eq(fs[i]!)) || a.right.some((x, i) => !Q.of(x.display).eq(ds[i]!))) return "items differ from params";
  for (const [i, f] of fs.entries()) {
    const hits = ds.flatMap((d, k) => (d.eq(f) ? [k] : []));
    if (hits.length !== 1 || hits[0] !== a.pairs[i]) return `fraction ${p.fractions[i]} should pair with decimal ${hits.join("/")}, answer says ${a.pairs[i]}`;
  }
  if (ds.filter((d) => !fs.some((f) => f.eq(d))).length !== ds.length - fs.length) return "the decoy equals a fraction";
  return null;
}

export const fractionToDecimalOracle: Oracle = (inst) => (inst.params.kind === "match" ? matchDecimalsOracle(inst) : same(inst, qs(inst.params.n).div(qs(inst.params.d))));
export const decimalToFractionOracle: Oracle = (inst) => same(inst, qs(inst.params.x));

/** Place value read off the digit string. */
export const placeValueOracle: Oracle = (inst) => {
  const p = inst.params as { kind: string; n: string; d?: number; place?: number };
  const [whole, frac = ""] = p.n.split(".");
  const all = `${whole}${frac}`;
  if (p.kind === "value") {
    const i = all.indexOf(String(p.d));
    if (i < 0 || all.lastIndexOf(String(p.d)) !== i) return "digit not found exactly once";
    const exp = whole!.length - 1 - i;
    return same(inst, Q.of(p.d!).mul(Q.of(10).pow(exp)));
  }
  const i = whole!.length - 1 - p.place!;
  if (i < 0 || i >= all.length) return "place out of range";
  return same(inst, Q.of(all[i]!));
};

/** Round half up / truncate, with exact integer arithmetic. */
export const roundingOracle: Oracle = (inst) => {
  const p = inst.params as { kind: string; x: string; places: number };
  const x = qs(p.x);
  if (x.n < 0n) return "negative input not expected";
  const scale = 10n ** BigInt(p.places);
  const scaled = x.n * scale;
  let q = scaled / x.d;
  const r = scaled % x.d;
  if (p.kind === "round" && 2n * r >= x.d) q += 1n;
  return same(inst, new Q(q, scale));
};

export const unitPriceOracle: Oracle = (inst) => {
  const p = inst.params as Record<string, string | number>;
  switch (p.kind) {
    case "unit":
      return same(inst, qs(p.total).div(qs(p.n)));
    case "scale":
      return same(inst, qs(p.total).div(qs(p.n)).mul(qs(p.m)));
    case "best": {
      const a = qs(p.t1).div(qs(p.n1)), b = qs(p.t2).div(qs(p.n2));
      return same(inst, a.lt(b) ? a : b);
    }
    case "unit-dec":
      return same(inst, qs(p.total).div(qs(p.w)));
    case "best-dec": {
      const a = qs(p.t1).div(qs(p.w1)), b = qs(p.t2).div(qs(p.w2));
      if (a.eq(b)) return "both packs have the same unit price";
      // The better buy per unit must cost more in total than the other pack, or comparing totals would be enough.
      const [cheap, dear] = a.lt(b) ? [qs(p.t1), qs(p.t2)] : [qs(p.t2), qs(p.t1)];
      if (!dear.lt(cheap)) return "the better buy is also the cheaper pack overall";
      return same(inst, a.lt(b) ? a : b);
    }
    default:
      return `unknown kind ${String(p.kind)}`;
  }
};
