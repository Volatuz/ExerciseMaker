/**
 * Oracles for equations, rule of three, length conversions and plane measures. Each recomputes the answer from
 * params with exact rationals and its own formulas, never with generator code.
 */
import type { Oracle } from "@exammaker/verify";
import { Q, answerQ, qroot, same } from "./exact.js";

const q = (v: unknown) => Q.of(String(v));
type P = Record<string, string | number>;

/** Substitute the answer into the equation instead of solving it. */
export const oneStepOracle: Oracle = (inst) => {
  const p = inst.params as P;
  const a = q(p.a), b = q(p.b), x = answerQ(inst);
  const lhs = p.kind === "add" ? x.add(a) : p.kind === "sub" ? x.sub(a) : p.kind === "mul" ? a.mul(x) : p.kind === "div" ? x.div(a) : null;
  if (!lhs) return `unknown kind ${String(p.kind)}`;
  return lhs.eq(b) ? null : `x = ${x} gives ${lhs}, not ${b}`;
};

export const ruleOfThreeOracle: Oracle = (inst) => {
  const p = inst.params as P;
  switch (p.kind) {
    case "direct": // a ↔ b, c ↔ x with x/c = b/a
      return same(inst, q(p.b).div(q(p.a)).mul(q(p.c)));
    case "inverse": // a·b = c·x
      return same(inst, q(p.a).mul(q(p.b)).div(q(p.c)));
    case "direct-direct": // metres ∝ workers · days
      return same(inst, q(p.m1).div(q(p.w1).mul(q(p.d1))).mul(q(p.w2)).mul(q(p.d2)));
    case "direct-inverse": // days ∝ metres / workers
      return same(inst, q(p.d1).mul(q(p.w1)).div(q(p.m1)).mul(q(p.m2)).div(q(p.w2)));
    case "inverse-inverse": // workers · hours · days constant
      return same(inst, q(p.w1).mul(q(p.h1)).mul(q(p.d1)).div(q(p.w2).mul(q(p.h2))));
    default:
      return `unknown kind ${String(p.kind)}`;
  }
};

/** Millimetres per unit. */
const MM: Record<string, Q> = { km: Q.of(1000000), hm: Q.of(100000), dam: Q.of(10000), m: Q.of(1000), dm: Q.of(100), cm: Q.of(10), mm: Q.of(1) };
const mm = (u: unknown) => {
  const f = MM[String(u)];
  if (!f) throw new Error(`unknown unit ${String(u)}`);
  return f;
};

export const metricOracle: Oracle = (inst) => {
  const p = inst.params as P;
  if (p.kind === "convert") return same(inst, q(p.x).mul(mm(p.from)).div(mm(p.to)));
  if (p.kind === "sum") return same(inst, q(p.x1).mul(mm(p.u1)).add(q(p.x2).mul(mm(p.u2))).div(mm(p.to)));
  if (p.kind === "sum3") return same(inst, q(p.x1).mul(mm(p.u1)).add(q(p.x2).mul(mm(p.u2))).add(q(p.x3).mul(mm(p.u3))).div(mm(p.to)));
  return `unknown kind ${String(p.kind)}`;
};

/** Centimetres per unit, from the legal definitions (1 in = 2.54 cm, 1 ft = 12 in, 1 yd = 3 ft). */
const CM: Record<string, Q> = { in: Q.of("2.54"), ft: Q.of("30.48"), yd: Q.of("91.44"), cm: Q.of(1), m: Q.of(100) };
const cm = (u: unknown) => {
  const f = CM[String(u)];
  if (!f) throw new Error(`unknown unit ${String(u)}`);
  return f;
};

export const imperialOracle: Oracle = (inst) => {
  const p = inst.params as P;
  if (p.kind === "convert") return same(inst, q(p.x).mul(cm(p.from)).div(cm(p.to)));
  if (p.kind === "feet-inches") return same(inst, q(p.ft).mul(cm("ft")).add(q(p.inch).mul(cm("in"))));
  return `unknown kind ${String(p.kind)}`;
};

/**
 * A square root asked rounded to `places` decimals: the root must be irrational (exact roots belong to the lower
 * levels), the answer A must satisfy (A − h)² < S < (A + h)² with h half a unit in the last place, it must be
 * written with exactly `places` decimals, accepted within one unit, and every distractor must lie outside that.
 */
function roundedRoot(inst: Parameters<Oracle>[0], S: Q, places: number): string | null {
  let exact = true;
  try {
    qroot(S, 2);
  } catch {
    exact = false;
  }
  if (exact) return `the root of ${S} is exact; rounded levels need an irrational one`;
  const A = answerQ(inst), unit = Q.of(10 ** places), h = Q.of(`1/${2 * 10 ** places}`);
  if (A.mul(unit).d !== 1n) return `answer ${A} has more than ${places} decimals`;
  const lo = A.sub(h), hi = A.add(h);
  if (!(lo.mul(lo).lt(S) && S.lt(hi.mul(hi)))) return `${A} is not √${S} rounded to ${places} decimals`;
  const ans = inst.answer as { display: string; equivalence?: string; tolerance?: number };
  if (ans.display.split(".")[1]?.length !== places) return `answer ${ans.display} is not written with ${places} decimals`;
  if (ans.equivalence !== "decimal" || ans.tolerance !== 10 ** -places) return "a rounded answer needs decimal equivalence within one unit";
  for (const d of inst.distractors) if (Q.of(d.display.replace("−", "-")).sub(A).abs().lt(Q.of(`2/${10 ** places}`))) return `distractor ${d.display} is too close to ${A}`;
  return null;
}

export const pythagoreanOracle: Oracle = (inst) => {
  const p = inst.params as P;
  const a = q(p.a);
  const S = p.b !== undefined ? a.mul(a).add(q(p.b).mul(q(p.b))) : q(p.c).mul(q(p.c)).sub(a.mul(a));
  if ((p.places !== undefined) !== inst.level >= 3) return "only levels 3 and 4 round";
  if (p.places !== undefined) return roundedRoot(inst, S, Number(p.places));
  return same(inst, qroot(S, 2));
};

export const distanceOracle: Oracle = (inst) => {
  const { a, b, places } = inst.params as { a: [number, number]; b: [number, number]; places?: number };
  const dx = q(b[0] - a[0]), dy = q(b[1] - a[1]);
  const S = dx.mul(dx).add(dy.mul(dy));
  if ((places !== undefined) !== inst.level >= 3) return "only levels 3 and 4 round";
  if (places !== undefined) return roundedRoot(inst, S, places);
  return same(inst, qroot(S, 2));
};

const half = Q.of("0.5");

export const triangleAreaOracle: Oracle = (inst) => {
  const p = inst.params as P;
  if (p.kind === "base-height" || p.kind === "right") return same(inst, q(p.b).mul(q(p.h)).mul(half));
  if (p.kind === "find-height" || p.kind === "find-base") return same(inst, q(p.area).mul(Q.of(2)).div(q(p.known)));
  return `unknown kind ${String(p.kind)}`;
};

export const quadrilateralAreaOracle: Oracle = (inst) => {
  const p = inst.params as P;
  switch (p.kind) {
    case "square":
      return same(inst, q(p.s).mul(q(p.s)));
    case "rectangle":
    case "parallelogram":
      return same(inst, q(p.b).mul(q(p.h)));
    case "rhombus":
      return same(inst, q(p.D).mul(q(p.d)).mul(half));
    case "trapezoid":
      return same(inst, q(p.B).add(q(p.b)).mul(q(p.h)).mul(half));
    case "rectangle-side":
      return same(inst, q(p.area).div(q(p.b)));
    default:
      return `unknown kind ${String(p.kind)}`;
  }
};

const PI = Q.of("3.14");

export const circleAreaOracle: Oracle = (inst) => {
  const p = inst.params as P;
  const r = p.r !== undefined ? q(p.r) : p.d !== undefined ? q(p.d).mul(half) : null;
  switch (p.kind) {
    case "radius":
    case "diameter":
      return r ? same(inst, PI.mul(r).mul(r)) : "missing r/d";
    case "semicircle":
      return r ? same(inst, PI.mul(r).mul(r).mul(half)) : "missing r";
    case "find-radius":
      return same(inst, qroot(q(p.area).div(PI), 2));
    default:
      return `unknown kind ${String(p.kind)}`;
  }
};

export const circumferenceOracle: Oracle = (inst) => {
  const p = inst.params as P;
  switch (p.kind) {
    case "radius":
      return same(inst, PI.mul(Q.of(2)).mul(q(p.r)));
    case "diameter":
      return same(inst, PI.mul(q(p.d)));
    case "semicircle": // half the circle plus the diameter that closes it
      return same(inst, PI.mul(q(p.d)).mul(half).add(q(p.d)));
    case "find-diameter":
      return same(inst, q(p.C).div(PI));
    default:
      return `unknown kind ${String(p.kind)}`;
  }
};
