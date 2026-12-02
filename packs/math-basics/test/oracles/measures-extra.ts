/**
 * Oracles for units of area, volume and capacity, mass, and time and angles in base 60. Independent of the
 * generators: each keeps its own table of units (as exact powers of ten), and time works in whole seconds.
 */
import type { Oracle } from "@exammaker/verify";
import { Q, same } from "./exact.js";

type Inst = Parameters<Oracle>[0];
const q = (x: unknown) => Q.of(String(x));
const P = (inst: Inst) => inst.params as Record<string, unknown>;
const ten = (e: number) => Q.of(10).pow(e);

/** Square units in m² and cubic or capacity units in m³, as powers of ten. */
const SQ: Record<string, number> = { "km²": 6, "hm²": 4, "dam²": 2, "m²": 0, "dm²": -2, "cm²": -4, "mm²": -6, ha: 4, a: 2, ca: 0 };
const LEN: Record<string, number> = { km: 3, hm: 2, dam: 1, m: 0, dm: -1, cm: -2, mm: -3 };
// 1 L = 1 dm³ = 10^-3 m³.
const CU: Record<string, number> = { "m³": 0, "dm³": -3, "cm³": -6, "mm³": -9, kL: 0, hL: -1, daL: -2, L: -3, dL: -4, cL: -5, mL: -6 };
const G: Record<string, number> = { t: 6, kg: 3, hg: 2, dag: 1, g: 0, dg: -1, cg: -2, mg: -3 };

function unit(table: Record<string, number>, u: unknown): number {
  const e = table[String(u)];
  if (e === undefined) throw new Error(`unknown unit ${String(u)}`);
  return e;
}
const conv = (table: Record<string, number>, x: Q, from: unknown, to: unknown) => x.mul(ten(unit(table, from) - unit(table, to)));

function guard(f: Oracle): Oracle {
  return (inst) => {
    try {
      return f(inst);
    } catch (e) {
      return (e as Error).message;
    }
  };
}

export const areaUnitsOracle: Oracle = guard((inst) => {
  const p = P(inst);
  switch (p.kind) {
    case "adjacent":
    case "multi-step":
    case "agrarian":
      return same(inst, conv(SQ, q(p.x), p.from, p.to));
    case "sum":
      return same(inst, conv(SQ, q(p.x1), p.u1, p.to).add(conv(SQ, q(p.x2), p.u2, p.to)));
    case "rectangle": {
      const m2 = q(p.a).mul(ten(unit(LEN, p.la))).mul(q(p.b).mul(ten(unit(LEN, p.lb))));
      return same(inst, m2.div(ten(unit(SQ, p.to))));
    }
    default:
      return `unknown kind ${p.kind}`;
  }
});

export const volumeCapacityOracle: Oracle = guard((inst) => {
  const p = P(inst);
  const litresPer = (u: unknown) => ten(unit(CU, `${String(u)}³`) - CU.L!);
  switch (p.kind) {
    case "capacity":
    case "volume":
    case "volume-capacity":
      return same(inst, conv(CU, q(p.x), p.from, p.to));
    case "tank":
      return same(inst, q(p.l).mul(q(p.w)).mul(q(p.h)).mul(litresPer(p.unit)));
    case "fill-time": {
      const litres = q(p.l).mul(q(p.w)).mul(q(p.h)).mul(litresPer("m"));
      const t = litres.div(q(p.rate));
      if (!t.isInt()) return "the time is not a whole number of minutes";
      return same(inst, t);
    }
    case "bottles": {
      const ml = q(p.l).mul(q(p.w)).mul(q(p.h)); // cm³ = mL
      const n = ml.div(q(p.bottle));
      if (!n.isInt()) return "the bottles do not come out whole";
      return same(inst, n);
    }
    default:
      return `unknown kind ${p.kind}`;
  }
});

/** 1 libra = 500 g and 1 arroba = 25 libras, as the prompts say. */
const LIBRA_KG = new Q(1n, 2n);
const ARROBA_LB = Q.of(25);

export const massOracle: Oracle = guard((inst) => {
  const p = P(inst);
  const x = () => q(p.x);
  switch (p.kind) {
    case "metric-common":
    case "metric":
      return same(inst, conv(G, x(), p.from, p.to));
    case "libra": {
      const kgOf: Record<string, (v: Q) => Q> = {
        "lb_kg": (v) => v.mul(LIBRA_KG),
        "lb_g": (v) => v.mul(LIBRA_KG).mul(Q.of(1000)),
        "kg_lb": (v) => v.div(LIBRA_KG),
        "g_lb": (v) => v.div(Q.of(1000)).div(LIBRA_KG),
      };
      const f = kgOf[String(p.dir)];
      return f ? same(inst, f(x())) : `unknown direction ${p.dir}`;
    }
    case "arroba": {
      const arrobaKg = ARROBA_LB.mul(LIBRA_KG);
      const fs: Record<string, (v: Q) => Q> = {
        "arroba_kg": (v) => v.mul(arrobaKg),
        "arroba_lb": (v) => v.mul(ARROBA_LB),
        "kg_arroba": (v) => v.div(arrobaKg),
        "lb_arroba": (v) => v.div(ARROBA_LB),
      };
      const f = fs[String(p.dir)];
      return f ? same(inst, f(x())) : `unknown direction ${p.dir}`;
    }
    case "price":
      return same(inst, q(p.kg).div(LIBRA_KG).mul(q(p.price)));
    case "mixed":
      return same(inst, q(p.ar).mul(ARROBA_LB).add(q(p.lb)).mul(LIBRA_KG));
    default:
      return `unknown kind ${p.kind}`;
  }
});

// ---- Time and angles: everything in seconds (or arc seconds).

const secs = (s: unknown) => {
  const parts = String(s).split(":").map(Number);
  if (parts.length !== 3 || parts.some((v) => !Number.isInteger(v) || v < 0)) throw new Error(`bad time ${String(s)}`);
  if (parts[1]! > 59 || parts[2]! > 59) throw new Error(`minutes or seconds over 59 in ${String(s)}`);
  return parts[0]! * 3600 + parts[1]! * 60 + parts[2]!;
};
const split = (s: number) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
/** The three numbers of "2 h 5 min 30 s" or "35° 12′ 40″". */
const readParts = (display: string) => (display.match(/\d+/g) ?? []).map(Number);

export const timeSexagesimalOracle: Oracle = guard((inst) => {
  const p = P(inst);
  let total: number;
  switch (p.kind) {
    case "to-minutes":
    case "to-seconds":
      return same(inst, Q.of(Number(p.a) * 60 + Number(p.b)));
    case "split":
      total = Number(p.s);
      break;
    case "add":
    case "angle-add":
      total = secs(p.a) + secs(p.b);
      break;
    case "subtract":
    case "angle-subtract":
      total = secs(p.a) - secs(p.b);
      break;
    case "clock":
      total = secs(p.end) - secs(p.start);
      break;
    case "angle-multiply":
      total = secs(p.a) * Number(p.n);
      break;
    default:
      return `unknown kind ${p.kind}`;
  }
  if (total <= 0) return "the result is not positive";
  const want = split(total).join(",");
  const a = inst.answer;
  let got: string;
  if (a.kind === "multi") got = a.parts.map((x) => (x.answer.kind === "rational" ? String(x.answer.value.num / x.answer.value.den) : "?")).join(",");
  else if (a.kind === "keyword") {
    got = readParts(a.display).join(",");
    for (const d of inst.distractors) if (readParts(d.display).join(",") === want) return `distractor ${d.display} is also right`;
  } else return "unexpected answer kind";
  return got === want ? null : `expected ${want}, generator says ${got}`;
});
