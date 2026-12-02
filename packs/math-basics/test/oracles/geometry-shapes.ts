/**
 * Oracles for faces, vertices and edges (Euler), axes of symmetry and scale factors. Independent of the
 * generators: counts are worked out again from the parameters (and, for drawn solids, from the drawing), the axes
 * of symmetry are found by reflecting the drawn figure itself, and drawn scaled copies must really be similar
 * with the scale factor of the answer.
 */
import type { Oracle } from "@exammaker/verify";
import { Q, same } from "./exact.js";

type Inst = Parameters<Oracle>[0];
type El = NonNullable<Inst["figure"]>["elements"][number];
type Pt = { x: number; y: number };
const q = (x: unknown) => Q.of(String(x));
const P = (inst: Inst) => inst.params as Record<string, unknown>;
const toNum = (x: Q) => Number(x.n) / Number(x.d);

const guard =
  (f: Oracle): Oracle =>
  (inst) => {
    try {
      return f(inst);
    } catch (e) {
      return (e as Error).message;
    }
  };

// ---- Faces, vertices, edges

/** Faces, vertices and edges of a prism and of a pyramid whose base has n sides. */
const solidCounts = (solid: string, n: number) => (solid === "prism" ? { faces: n + 2, vertices: 2 * n, edges: 3 * n } : { faces: n + 1, vertices: n + 1, edges: 2 * n });

export const solidsEulerOracle: Oracle = guard((inst) => {
  const p = P(inst);
  switch (p.kind) {
    case "prism":
    case "pyramid": {
      const n = Number(p.n);
      const c = solidCounts(String(p.kind), n);
      if (inst.figure) {
        // The drawing has the edges and the vertices of the solid.
        const segs = inst.figure.elements.filter((e): e is Extract<El, { type: "segment" }> => e.type === "segment");
        const pts = new Set(segs.flatMap((s) => [s.from, s.to]).map((v) => `${v.x.toFixed(2)},${v.y.toFixed(2)}`));
        if (segs.length !== c.edges || pts.size !== c.vertices) return `the drawing has ${segs.length} edges and ${pts.size} vertices`;
      }
      return same(inst, Q.of(c[String(p.what) as keyof typeof c]));
    }
    case "euler": {
      const [F, V, E] = [p.F, p.V, p.E];
      const known = [F, V, E].filter((x) => x !== "?").map(Number);
      if (known.length !== 2) return "two numbers must be given";
      const want = p.what === "faces" ? 2 + Number(E) - Number(V) : p.what === "vertices" ? 2 + Number(E) - Number(F) : Number(F) + Number(V) - 2;
      const all = { F: p.what === "faces" ? want : Number(F), V: p.what === "vertices" ? want : Number(V), E: p.what === "edges" ? want : Number(E) };
      // A polyhedron: at least 3 edges at each vertex and 3 at each face.
      if (2 * all.E < 3 * all.V || 2 * all.E < 3 * all.F) return "no polyhedron has these numbers";
      return same(inst, Q.of(want));
    }
    case "prism-inverse":
    case "pyramid-inverse": {
      const solid = String(p.kind).split("-")[0]!;
      const g = Number(p.g);
      const from = String(p.from) as "faces" | "vertices" | "edges";
      let n = -1;
      for (let m = 3; m <= 100; m++) if (solidCounts(solid, m)[from] === g) n = m;
      if (n < 3) return `no ${solid} has ${g} ${from}`;
      const want = p.to === "sides" ? n : solidCounts(solid, n)[String(p.to) as "faces"];
      if (want === g) return "the answer is the number given";
      return same(inst, Q.of(want));
    }
    case "faces": {
      const faces = String(p.faces).split(" ").map((f) => f.split("x").map(Number) as [number, number]);
      const F = faces.reduce((a, [c]) => a + c, 0);
      const sides = faces.reduce((a, [c, s]) => a + c * s, 0);
      if (sides % 2 !== 0) return "the edges do not pair up";
      const E = sides / 2, V = 2 - F + E;
      if (sides < 3 * V) return "fewer than three faces at a vertex";
      return same(inst, Q.of(p.what === "edges" ? E : V));
    }
    default:
      return `unknown kind ${p.kind}`;
  }
});

// ---- Axes of symmetry, by reflecting the drawing

const near = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < 0.02;
const sameSet = (a: Pt[], b: Pt[]) => a.length === b.length && a.every((p) => b.some((r) => near(p, r))) && b.every((p) => a.some((r) => near(p, r)));

/** The number of lines that reflect the drawing (filled shapes and dots) onto itself. */
export function axesOf(els: El[]): number {
  const polys = els.filter((e): e is Extract<El, { type: "polygon" }> => e.type === "polygon");
  const dots = els.filter((e): e is Extract<El, { type: "point" }> => e.type === "point");
  const all = polys.flatMap((p) => p.points);
  // Every symmetry keeps the centre of mass of all the corners.
  const G = { x: all.reduce((a, p) => a + p.x, 0) / all.length, y: all.reduce((a, p) => a + p.y, 0) / all.length };
  // An axis of a polygon goes through a vertex or the middle of a side.
  const through = polys.flatMap((p) => p.points.flatMap((a, i) => {
    const b = p.points[(i + 1) % p.points.length]!;
    return [a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }];
  }));
  const dirs: number[] = [];
  for (const t of through) {
    if (Math.hypot(t.x - G.x, t.y - G.y) < 1e-6) continue;
    const d = ((Math.atan2(t.y - G.y, t.x - G.x) % Math.PI) + Math.PI) % Math.PI;
    if (!dirs.some((e) => Math.abs(e - d) < 0.01 || Math.abs(Math.abs(e - d) - Math.PI) < 0.01)) dirs.push(d);
  }
  let count = 0;
  for (const d of dirs) {
    const [c, s] = [Math.cos(2 * d), Math.sin(2 * d)];
    const f = (p: Pt): Pt => {
      const x = p.x - G.x, y = p.y - G.y;
      return { x: G.x + c * x + s * y, y: G.y + s * x - c * y };
    };
    const polyOk = polys.every((p) => polys.some((r) => r.role === p.role && (r.fill ?? 0) === (p.fill ?? 0) && sameSet(p.points.map(f), r.points)));
    const dotOk = dots.every((p) => dots.some((r) => near(f(p.at), r.at)));
    if (polyOk && dotOk) count++;
  }
  return count;
}

export const symmetryAxesOracle: Oracle = guard((inst) => {
  if (!inst.figure) return "no figure";
  const n = axesOf(inst.figure.elements);
  const p = P(inst);
  if (p.kind === "pinwheel" && n !== 0) return "a pinwheel with an axis";
  return same(inst, Q.of(n));
});

// ---- Scale factor

const shoelace = (ps: Pt[]) => Math.abs(ps.reduce((s, p, i) => s + p.x * ps[(i + 1) % ps.length]!.y - ps[(i + 1) % ps.length]!.x * p.y, 0)) / 2;
function lengthsShown(inst: Inst): string[] {
  return (inst.figure?.elements ?? [])
    .filter((e): e is Extract<El, { type: "text" }> => e.type === "text" && e.message?.key === "fig.len")
    .map((t) => q((t.message!.params as { x: number }).x).toString())
    .sort();
}

export const scaleFactorOracle: Oracle = guard((inst) => {
  const p = P(inst);
  const k = p.k === undefined ? null : q(p.k);
  switch (p.kind) {
    case "find-side":
    case "find-factor": {
      const [a, b] = [q(p.a), q(p.b)];
      const k = q(p.ka).div(a);
      const polys = (inst.figure?.elements ?? []).filter((e): e is Extract<El, { type: "polygon" }> => e.type === "polygon");
      if (polys.length !== 2) return "expected two shapes";
      const ratio = shoelace(polys[1]!.points) / shoelace(polys[0]!.points);
      if (Math.abs(ratio - toNum(k!.mul(k!))) > 1e-3 * ratio) return `the copy is not drawn at scale ${k}`;
      if (Math.abs(shoelace(polys[0]!.points) - toNum(a.mul(b)) / (polys[0]!.points.length === 3 ? 2 : 1)) > 1e-2) return "the original is not drawn to its measures";
      const shown = p.kind === "find-side" ? [a, b, a.mul(k!)] : [a, a.mul(k!)];
      const want = shown.map((x) => x.toString()).sort();
      const got = lengthsShown(inst);
      if (got.join() !== want.join()) return `the figure shows ${got.join(", ")}`;
      return same(inst, p.kind === "find-side" ? b.mul(k!) : a.mul(k!).div(a));
    }
    case "perimeter":
      return same(inst, q(p.P).mul(k!));
    case "perimeter-original":
      return same(inst, q(p.P).div(k!));
    case "area":
      return same(inst, q(p.A).mul(k!).mul(k!));
    case "area-original":
      return same(inst, q(p.A).div(k!.mul(k!)));
    case "factor-from-area":
    case "perimeter-from-area": {
      const r = q(p.B).div(q(p.A));
      // k is the exact square root of the ratio of the areas.
      const root = Math.sqrt(toNum(r));
      const kk = Q.of(String(Math.round(root * 1000) / 1000));
      if (!kk.mul(kk).eq(r)) return `the ratio ${r} is not a perfect square`;
      return same(inst, p.kind === "factor-from-area" ? kk : q(p.P).mul(kk));
    }
    default:
      return `unknown kind ${p.kind}`;
  }
});
