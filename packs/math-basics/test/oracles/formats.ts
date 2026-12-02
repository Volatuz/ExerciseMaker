/**
 * Oracles for the matching and multi-select variants of integers.powers and fractions.simplify.
 * Independent of generator code: the expression parser in exact.ts and BigInt gcds.
 */
import type { Oracle } from "@exammaker/verify";
import { Q, evaluate, exprOracle } from "./exact.js";
import { simplifyOracle } from "./arithmetic.js";

const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));

/** Match: each power evaluates to the value it is paired with; the extra value equals none of them. */
export const powersOracle: Oracle = (inst) => {
  if (inst.params.kind !== "match") return exprOracle(inst);
  const a = inst.answer;
  if (a.kind !== "match") return `expected a match answer, got ${a.kind}`;
  const p = inst.params as { powers: string[]; values: number[] };
  const vals = p.powers.map((x) => evaluate(x));
  const right = a.right.map((x) => Q.of(x.display));
  if (right.some((r, k) => !r.eq(Q.of(p.values[k]!)))) return "right items differ from params";
  for (const [i, v] of vals.entries()) {
    const hits = right.flatMap((r, k) => (r.eq(v) ? [k] : []));
    if (hits.length !== 1 || hits[0] !== a.pairs[i]) return `${p.powers[i]} = ${v} should pair with ${hits.join("/")}, answer says ${a.pairs[i]}`;
  }
  if (right.filter((r) => !vals.some((v) => v.eq(r))).length !== 1) return "expected exactly one value left over";
  return null;
};

/** Multi-select: an option is right exactly when its terms have no common divisor but 1; each mistake is real. */
export const simplifySelectOracle: Oracle = (inst) => {
  if (inst.params.kind !== "select") return simplifyOracle(inst);
  const a = inst.answer;
  if (a.kind !== "select") return `expected a select answer, got ${a.kind}`;
  const p = inst.params as { options: [number, number][] };
  for (const [i, o] of a.options.entries()) {
    const [n, d] = p.options[i]!.map(BigInt) as [bigint, bigint];
    if (o.display !== `${n}/${d}`) return `option ${i} shows ${o.display}`;
    const g = gcd(n, d);
    if ((g === 1n) !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"}`;
    if (o.correct) continue;
    const ok =
      o.errorType === "frac-odd-reducible" ? n % 2n === 1n && d % 2n === 1n : o.errorType === "frac-prime-numerator" ? d % n === 0n : o.errorType === "frac-common-factor";
    if (!ok) return `${o.display} does not show the mistake ${o.errorType}`;
  }
  return null;
};
