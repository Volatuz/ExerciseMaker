/**
 * Oracles for composite areas, regular polygons and prisms. Independent of the generators: each answer is worked
 * out again from the measures, and the figure is checked too: the drawn polygon has the area computed (shoelace),
 * the measures written on it are the ones the solution needs, and the measure asked for is never written on it.
 */
import type { Oracle } from "@exammaker/verify";
import { Q, same } from "./exact.js";

type Inst = Parameters<Oracle>[0];
type El = NonNullable<Inst["figure"]>["elements"][number];
const q = (x: unknown) => Q.of(String(x));
const P = (inst: Inst) => inst.params as Record<string, unknown>;
const PI = new Q(314n, 100n);
const half = new Q(1n, 2n);

/** The measures written on the figure ("12.5 cm"), as exact numbers, sorted. */
function labels(inst: Inst): string[] {
  const els: El[] = inst.figure?.elements ?? [];
  return els
    .filter((e): e is Extract<El, { type: "text" }> => e.type === "text" && e.message?.key === "fig.len")
    .map((t) => q((t.message!.params as { x: number }).x).toString())
    .sort();
}
const sameSet = (got: string[], want: Q[]) => {
  const w = want.map((x) => x.toString()).sort();
  return got.length === w.length && got.every((x, i) => x === w[i]);
};
function shoelace(inst: Inst): number | null {
  const poly = inst.figure?.elements.find((e): e is Extract<El, { type: "polygon" }> => e.type === "polygon");
  if (!poly) return null;
  const ps = poly.points;
  return Math.abs(ps.reduce((s, p, i) => s + p.x * ps[(i + 1) % ps.length]!.y - ps[(i + 1) % ps.length]!.x * p.y, 0)) / 2;
}
const toNum = (x: Q) => Number(x.n) / Number(x.d);
/** An oracle never throws: a malformed instance is reported as a failure. */
const guard =
  (f: Oracle): Oracle =>
  (inst) => {
    try {
      return f(inst);
    } catch (e) {
      return (e as Error).message;
    }
  };

export const compositeAreaOracle: Oracle = guard((inst) => {
  const p = P(inst);
  const W = q(p.W);
  const H = p.H === undefined ? Q.of(0) : q(p.H);
  let area: Q, shown: Q[];
  switch (p.kind) {
    case "l-shape": {
      const [c, d] = [q(p.c), q(p.d)];
      area = W.mul(H).sub(c.mul(d));
      shown = [W, H, W.sub(c), H.sub(d)];
      break;
    }
    case "u-shape": {
      const [c, d] = [q(p.c), q(p.d)];
      area = W.mul(H).sub(c.mul(d));
      shown = [W, H, c, d];
      break;
    }
    case "t-shape": {
      const [t, s, h] = [q(p.t), q(p.s), q(p.h)];
      area = W.mul(t).add(s.mul(h));
      shown = [W, t, s, h];
      break;
    }
    case "house": {
      const t = q(p.t);
      area = W.mul(H).add(W.mul(t).mul(half));
      shown = [W, H, t];
      break;
    }
    case "semicircle": {
      const r = H.mul(half);
      area = W.mul(H).add(PI.mul(r).mul(r).mul(half));
      shown = [W, H];
      break;
    }
    case "quarter-cut": {
      const r = q(p.r);
      area = W.mul(H).sub(PI.mul(r).mul(r).div(Q.of(4)));
      shown = [W, H, r];
      break;
    }
    default:
      return `unknown kind ${p.kind}`;
  }
  if (!sameSet(labels(inst), shown)) return `the figure shows ${labels(inst).join(", ")}`;
  const drawn = shoelace(inst);
  if (drawn === null) return "no polygon in the figure";
  // Curved shapes are drawn with a polygon close to the arc: allow 1 %.
  const tol = p.kind === "semicircle" || p.kind === "quarter-cut" ? toNum(area) * 0.01 : 1e-6;
  if (Math.abs(drawn - toNum(area)) > tol) return `the drawn shape has area ${drawn}, not ${area}`;
  return same(inst, area);
});

export const regularPolygonAreaOracle: Oracle = guard((inst) => {
  const p = P(inst);
  const n = Number(p.n);
  if (!Number.isInteger(n) || n < 5 || n > 10) return `bad number of sides ${n}`;
  const N = Q.of(n);
  let s: Q, a: Q, want: Q, shown: Q[];
  switch (p.kind) {
    case "area":
    case "area-decimal":
    case "from-perimeter":
      [s, a] = [q(p.s), q(p.a)];
      want = N.mul(s).mul(a).mul(half);
      if (p.kind === "from-perimeter" && !q(p.P).eq(N.mul(s))) return "the perimeter is not n times the side";
      shown = p.kind === "from-perimeter" ? [a] : [s, a];
      break;
    case "find-apothem":
      s = q(p.s);
      want = a = q(p.A).mul(Q.of(2)).div(N.mul(s));
      shown = [s];
      break;
    case "find-side":
      a = q(p.a);
      want = s = q(p.A).mul(Q.of(2)).div(a.mul(N));
      shown = [a];
      break;
    default:
      return `unknown kind ${p.kind}`;
  }
  // The apothem must be the real one for that side, as rounded in textbooks.
  const real = toNum(s) / (2 * Math.tan(Math.PI / n));
  if (Math.abs(real - toNum(a)) > 0.051) return `apothem ${a} does not fit a side of ${s} (it should be about ${real.toFixed(3)})`;
  if (!sameSet(labels(inst), shown)) return `the figure shows ${labels(inst).join(", ")}`;
  return same(inst, want);
});

export const prismVolumeOracle: Oracle = guard((inst) => {
  const p = P(inst);
  switch (p.kind) {
    case "box":
    case "cube":
    case "box-decimal": {
      const [l, w, h] = [q(p.l), q(p.w), q(p.h)];
      if (p.kind === "cube" && !(l.eq(w) && w.eq(h))) return "a cube needs equal edges";
      if (!sameSet(labels(inst), [l, w, h])) return `the figure shows ${labels(inst).join(", ")}`;
      return same(inst, l.mul(w).mul(h));
    }
    case "triangular":
      return same(inst, q(p.b).mul(q(p.th)).mul(half).mul(q(p.L)));
    case "cube-edge": {
      const V = Number(p.V);
      const e = Math.round(Math.cbrt(V));
      if (e ** 3 !== V) return `${V} is not a cube`;
      return same(inst, Q.of(e));
    }
    case "missing-height": {
      const [l, w] = [q(p.l), q(p.w)];
      if (!sameSet(labels(inst), [l, w])) return `the figure shows ${labels(inst).join(", ")}`;
      return same(inst, q(p.V).div(l.mul(w)));
    }
    case "hollow":
      return same(inst, q(p.L).mul(q(p.W)).mul(q(p.H)).sub(q(p.l).mul(q(p.w)).mul(q(p.h))));
    case "l-prism": {
      const [W, H, c, d] = [q(p.W), q(p.H), q(p.c), q(p.d)];
      const base = W.mul(H).sub(c.mul(d));
      const drawn = shoelace(inst);
      if (drawn === null || Math.abs(drawn - toNum(base)) > 1e-6) return "the drawn base does not have the base area";
      if (!sameSet(labels(inst), [W, H, W.sub(c), H.sub(d)])) return `the figure shows ${labels(inst).join(", ")}`;
      return same(inst, base.mul(q(p.h)));
    }
    default:
      return `unknown kind ${p.kind}`;
  }
});

export const prismSurfaceOracle: Oracle = guard((inst) => {
  const p = P(inst);
  const two = Q.of(2);
  switch (p.kind) {
    case "cube": {
      const a = q(p.a);
      return same(inst, Q.of(6).mul(a).mul(a));
    }
    case "box":
    case "box-decimal":
    case "lateral":
    case "open-box": {
      const [l, w, h] = [q(p.l), q(p.w), q(p.h)];
      if (!sameSet(labels(inst), [l, w, h])) return `the figure shows ${labels(inst).join(", ")}`;
      const bottom = l.mul(w), sides = two.mul(l.mul(h)).add(two.mul(w.mul(h)));
      const want = p.kind === "lateral" ? sides : p.kind === "open-box" ? bottom.add(sides) : two.mul(bottom).add(sides);
      return same(inst, want);
    }
    case "triangular": {
      const [a, b, c, L] = [q(p.a), q(p.b), q(p.c), q(p.L)];
      if (!a.mul(a).add(b.mul(b)).eq(c.mul(c))) return "the base is not a right triangle";
      return same(inst, a.mul(b).add(a.add(b).add(c).mul(L)));
    }
    default:
      return `unknown kind ${p.kind}`;
  }
});
