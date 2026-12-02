/**
 * Oracles for angle pairs, parallel lines, interior angles and classifying triangles. Independent of the
 * generators: each answer is worked out again from the parameters, and every angle figure is measured. Each arc
 * must sit between two lines of the drawing, each measure written on the figure must be the size of its arc,
 * the arc marked x must be the size of the answer, and the measures written must be the ones in the parameters.
 */
import type { Oracle } from "@exammaker/verify";
import { Q, same } from "./exact.js";

type Inst = Parameters<Oracle>[0];
type El = NonNullable<Inst["figure"]>["elements"][number];
type Pt = { x: number; y: number };
const q = (x: unknown) => Q.of(String(x));
const P = (inst: Inst) => inst.params as Record<string, unknown>;
const toNum = (x: Q) => Number(x.n) / Number(x.d);
const mod = (d: number) => ((d % 360) + 360) % 360;
const dirTo = (a: Pt, b: Pt) => mod((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
const close = (a: Pt, b: Pt, e = 2e-3) => Math.hypot(a.x - b.x, a.y - b.y) < e;
/** Smallest difference between two directions, in degrees. */
const turn = (a: number, b: number) => Math.min(mod(a - b), mod(b - a));

const guard =
  (f: Oracle): Oracle =>
  (inst) => {
    try {
      return f(inst);
    } catch (e) {
      return (e as Error).message;
    }
  };

/** Directions of the lines of the figure that leave point c (segments, polygon sides; both ways through c). */
function raysFrom(els: El[], c: Pt): number[] {
  const out: number[] = [];
  const add = (a: Pt, b: Pt) => {
    if (close(a, c)) out.push(dirTo(a, b));
    else if (close(b, c)) out.push(dirTo(b, a));
    else {
      // c inside the segment?
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const cross = ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / len;
      const t = ((c.x - a.x) * (b.x - a.x) + (c.y - a.y) * (b.y - a.y)) / (len * len);
      if (Math.abs(cross) < 2e-3 && t > 0 && t < 1) out.push(dirTo(c, b), dirTo(c, a));
    }
  };
  for (const e of els) {
    if (e.type === "segment") add(e.from, e.to);
    if (e.type === "polygon") e.points.forEach((p, i) => add(p, e.points[(i + 1) % e.points.length]!));
  }
  return out;
}

/**
 * Measures the figure: every arc between two lines, every label matched to the arc it sits in. Returns the label
 * values (in degrees, "x" for the unknown) with their arcs' sizes, or an error.
 */
function measured(inst: Inst): { given: number[]; x: number } | string {
  const els = inst.figure?.elements ?? [];
  const arcs = els.filter((e): e is Extract<El, { type: "arc" }> => e.type === "arc");
  if (arcs.length === 0) return "no angle marks in the figure";
  for (const a of arcs) {
    const rays = raysFrom(els, a.center);
    for (const d of [a.from, a.to]) if (!rays.some((r) => turn(r, d) < 0.6)) return `the arc at (${a.center.x}, ${a.center.y}) does not end on a line (${d}°)`;
  }
  const texts = els.filter((e): e is Extract<El, { type: "text" }> => e.type === "text" && (e.message?.key === "fig.deg" || e.text === "x"));
  const used = new Set<number>();
  const given: number[] = [];
  let x: number | null = null;
  for (const t of texts) {
    // The arc whose sector holds the label, with the nearest centre.
    let best = -1, bestD = Number.POSITIVE_INFINITY;
    arcs.forEach((a, i) => {
      const d = Math.hypot(t.at.x - a.center.x, t.at.y - a.center.y);
      const into = mod(dirTo(a.center, t.at) - a.from);
      if (d < a.radius + 2 && into > 0 && into < mod(a.to - a.from) && d < bestD) [best, bestD] = [i, d];
    });
    if (best < 0) return `label ${t.text} is not inside any marked angle`;
    if (used.has(best)) return `two labels in one angle (${t.text})`;
    used.add(best);
    const size = mod(arcs[best]!.to - arcs[best]!.from);
    if (t.text === "x") x = size;
    else {
      const v = Number((t.message!.params as { x: number }).x);
      if (Math.abs(v - size) > 0.02) return `the angle labelled ${v}° is drawn as ${size.toFixed(3)}°`;
      given.push(v);
    }
  }
  if (x === null) return "no angle marked x";
  if (used.size !== arcs.length) return "an angle mark without a label";
  return { given: given.sort((a, b) => a - b), x };
}

/** The figure agrees with the answer and shows exactly the given measures. */
function checkFigure(inst: Inst, want: Q, given: Q[]): string | null {
  const m = measured(inst);
  if (typeof m === "string") return m;
  if (Math.abs(m.x - toNum(want)) > 0.02) return `x is drawn as ${m.x.toFixed(3)}°, the answer is ${want}`;
  const g = given.map(toNum).sort((a, b) => a - b);
  if (g.length !== m.given.length || g.some((v, i) => Math.abs(v - m.given[i]!) > 1e-9)) return `the figure shows ${m.given.join(", ")}, the parameters ${g.join(", ")}`;
  return null;
}

const N90 = Q.of(90), N180 = Q.of(180), N360 = Q.of(360);
const nums = (s: unknown) => String(s).split(" ").map((v) => Q.of(v));
const sum = (xs: Q[]) => xs.reduce((a, b) => a.add(b), Q.of(0));

export const anglePairsOracle: Oracle = guard((inst) => {
  const p = P(inst);
  let want: Q, given: Q[] | null = null;
  switch (p.kind) {
    case "complement":
      given = [q(p.a)];
      want = N90.sub(q(p.a));
      break;
    case "supplement":
      given = [q(p.a)];
      want = N180.sub(q(p.a));
      break;
    case "straight-two":
    case "three-lines":
      given = [q(p.a), q(p.b)];
      want = N180.sub(q(p.a)).sub(q(p.b));
      if (p.kind === "three-lines") {
        // The given angles and x must not all sit side by side on one straight line.
        const at = String(p.at).split("").map(Number);
        if ([0, 1, 2, 3, 4, 5].some((s) => at.every((v) => (v - s + 6) % 6 < 3))) return "no vertical angle is needed";
      }
      break;
    case "around":
      given = nums(p.given);
      want = N360.sub(sum(given));
      break;
    case "supp-of-comp":
      want = N180.sub(N90.sub(q(p.a)));
      break;
    case "comp-of-supp":
      want = N90.sub(N180.sub(q(p.a)));
      break;
    case "ratio": {
      const T = p.type === "complementary" ? N90 : N180;
      const k = p.which === "larger" ? Math.max(Number(p.p), Number(p.q)) : Math.min(Number(p.p), Number(p.q));
      want = T.mul(Q.of(k)).div(Q.of(Number(p.p) + Number(p.q)));
      break;
    }
    case "difference": {
      const T = p.type === "complementary" ? N90 : N180;
      const big = T.add(q(p.d)).div(Q.of(2));
      want = p.which === "larger" ? big : T.sub(big);
      break;
    }
    default:
      return `unknown kind ${p.kind}`;
  }
  if (toNum(want) <= 0) return "the angle is not positive";
  if (given) {
    const f = checkFigure(inst, want, given);
    if (f) return f;
  } else if (inst.figure) return "unexpected figure";
  return same(inst, want);
});

export const parallelTransversalOracle: Oracle = guard((inst) => {
  const p = P(inst);
  const els = inst.figure?.elements ?? [];
  // Lines r and s: two horizontal segments.
  const lines = els.filter((e): e is Extract<El, { type: "segment" }> => e.type === "segment" && e.role === "line");
  if (lines.length !== 2 || lines.some((l) => Math.abs(l.from.y - l.to.y) > 1e-9)) return "r and s are not two parallel lines";
  let want: Q, given: Q[];
  switch (p.kind) {
    case "supplementary": {
      // The two angles sit at different crossings in positions of different size: phi and 180 − phi.
      const a = q(p.a);
      const [g, x] = [String(p.given), String(p.x)];
      if (g[0] === x[0]) return "both angles at the same crossing";
      if (Number(g[1]) % 2 === Number(x[1]) % 2) return "the two angles are in equal positions";
      given = [a];
      want = N180.sub(a);
      break;
    }
    case "bend":
      given = [q(p.a), q(p.b)];
      want = q(p.a).add(q(p.b));
      break;
    case "bend-obtuse":
      given = [q(p.a), q(p.b)];
      want = N360.sub(q(p.a)).sub(q(p.b));
      break;
    case "bend-reverse":
      given = [q(p.a), q(p.p)];
      want = q(p.p).sub(q(p.a));
      break;
    case "triangle":
      given = [q(p.a), q(p.b)];
      want = N180.sub(q(p.a)).sub(q(p.b));
      break;
    default:
      return `unknown kind ${p.kind}`;
  }
  if (given.some((g) => g.eq(want))) return "the answer is a copy of a given angle";
  const f = checkFigure(inst, want, given);
  return f ?? same(inst, want);
});

/** Lengths of the sides of the figure's polygon that carry a tick mark. */
function tickedSides(inst: Inst): number[] {
  const els = inst.figure?.elements ?? [];
  const poly = els.find((e): e is Extract<El, { type: "polygon" }> => e.type === "polygon");
  if (!poly) return [];
  const ticks = els.filter((e): e is Extract<El, { type: "segment" }> => e.type === "segment" && e.role === "label");
  const out: number[] = [];
  poly.points.forEach((a, i) => {
    const b = poly.points[(i + 1) % poly.points.length]!;
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (ticks.some((t) => close({ x: (t.from.x + t.to.x) / 2, y: (t.from.y + t.to.y) / 2 }, m, 0.01))) out.push(Math.hypot(b.x - a.x, b.y - a.y));
  });
  return out;
}

export const interiorAnglesOracle: Oracle = guard((inst) => {
  const p = P(inst);
  let want: Q, given: Q[] | null = null;
  switch (p.kind) {
    case "triangle":
      given = [q(p.a), q(p.b)];
      want = N180.sub(q(p.a)).sub(q(p.b));
      break;
    case "iso-base":
    case "iso-apex": {
      const ts = tickedSides(inst);
      if (ts.length !== 2 || Math.abs(ts[0]! - ts[1]!) > 0.01) return "the two marked sides are not equal";
      if (p.kind === "iso-base") {
        given = [q(p.apex)];
        want = N180.sub(q(p.apex)).div(Q.of(2));
      } else {
        given = [q(p.base)];
        want = N180.sub(q(p.base).mul(Q.of(2)));
      }
      break;
    }
    case "sum":
      want = Q.of(180 * (Number(p.n) - 2));
      break;
    case "exterior":
      given = [q(p.a), q(p.c)];
      want = q(p.a).add(q(p.c));
      break;
    case "quadrilateral":
    case "pentagon": {
      given = nums(p.given);
      const n = p.kind === "quadrilateral" ? 4 : 5;
      want = Q.of(180 * (n - 2)).sub(sum(given));
      const poly = inst.figure?.elements.find((e): e is Extract<El, { type: "polygon" }> => e.type === "polygon");
      if (!poly || poly.points.length !== n) return `the figure is not a polygon with ${n} sides`;
      break;
    }
    case "regular-angle": {
      const n = Number(p.n);
      want = N180.sub(N360.div(Q.of(n)));
      break;
    }
    case "regular-sides": {
      const ext = N180.sub(q(p.a));
      want = N360.div(ext);
      if (!want.isInt()) return "the number of sides is not whole";
      break;
    }
    default:
      return `unknown kind ${p.kind}`;
  }
  if (toNum(want) <= 0) return "the angle is not positive";
  if (given) {
    const f = checkFigure(inst, want, given);
    if (f) return f;
  }
  return same(inst, want);
});

// ---- Classifying triangles

const numbersOf = (s: string) => (s.match(/\d+/g) ?? []).map(Number);
const sideKind = (s: number[]) => (new Set(s).size === 1 ? "equilateral" : new Set(s).size === 2 ? "isosceles" : "scalene");
const angleKind = (a: number[]) => (Math.max(...a) === 90 ? "right" : Math.max(...a) > 90 ? "obtuse" : "acute");

export const triangleClassifyOracle: Oracle = guard((inst) => {
  const p = P(inst);
  if (inst.answer.kind !== "select") return "expected a multi-select answer";
  const target = String(p.target);
  const kinds = new Set<string>();
  for (const o of inst.answer.options) {
    const v = numbersOf(o.display);
    let fits: boolean;
    switch (p.kind) {
      case "sides": {
        if (v.length !== 3) return `bad option ${o.display}`;
        const [a, b, c] = [...v].sort((x, y) => x - y) as [number, number, number];
        if (a + b <= c) return `${o.display} is not a triangle`;
        kinds.add(sideKind(v));
        fits = sideKind(v) === target;
        break;
      }
      case "angles":
        if (v.length !== 3 || v.reduce((x, y) => x + y, 0) !== 180 || v.some((x) => x <= 0)) return `bad angles ${o.display}`;
        fits = angleKind(v) === target;
        break;
      case "angles-two":
      case "both": {
        if (v.length !== 2 || v[0]! + v[1]! >= 180) return `bad angles ${o.display}`;
        const all = [...v, 180 - v[0]! - v[1]!];
        if (new Set(all).size === 1) return `${o.display} is equilateral`;
        const sk = new Set(all).size === 2 ? "isosceles" : "scalene";
        fits = p.kind === "both" ? `${angleKind(all)}-${sk}` === target : target === "isosceles" ? sk === "isosceles" : angleKind(all) === target;
        break;
      }
      case "inequality": {
        if (v.length !== 3) return `bad option ${o.display}`;
        const [a, b, c] = [...v].sort((x, y) => x - y) as [number, number, number];
        fits = a + b > c;
        break;
      }
      default:
        return `unknown kind ${p.kind}`;
    }
    if (fits !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"}`;
  }
  // Equilateral and isosceles are never mixed (books disagree on whether equilateral counts as isosceles).
  if (p.kind === "sides" && target === "isosceles" && kinds.has("equilateral")) return "equilateral among isosceles";
  return null;
});
