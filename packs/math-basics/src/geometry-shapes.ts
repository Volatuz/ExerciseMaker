/**
 * Solids and shapes for grades 6-7: faces, vertices and edges of prisms and pyramids and Euler's formula, axes of
 * symmetry of figures, and enlargements and reductions with a scale factor (its effect on lengths, perimeters and
 * areas). Figures are drawn to scale; the oracles measure them.
 */
import { defineExercise, OPEN_FIRST, rational } from "@exammaker/core";
import type { FigureElement, FigureSpec, MessageRef, Point, Rational, Rng, SolutionStep } from "@exammaker/core";
import { type Cand, R, cand, decAscii, decLatex, decText, finish, placesOf, variant } from "@exammaker/kit-math/kit";
import { fit, lenText, letter, nearScale, pt } from "./geometry-extra.js";

const { add, sub, mul, div, eq } = rational;
const dl = (r: Rational) => decLatex(r) as string;
const dt = (r: Rational) => decText(r) as string;
const num = (r: Rational) => r.num / r.den;
const rad = (d: number) => (d * Math.PI) / 180;
const wholeOk = (r: Rational) => r.den === 1 && r.num >= 0;

// ---------------------------------------------------------------------------------------------
// geometry.solids-euler

type Solid = "prism" | "pyramid";
type What = "faces" | "vertices" | "edges";
const COUNT: Record<Solid, Record<What, (n: number) => number>> = {
  prism: { faces: (n) => n + 2, vertices: (n) => 2 * n, edges: (n) => 3 * n },
  pyramid: { faces: (n) => n + 1, vertices: (n) => n + 1, edges: (n) => 2 * n },
};
const WHATS: What[] = ["faces", "vertices", "edges"];

/** A prism or pyramid with a regular n-gon base, seen from slightly above; hidden edges dashed. */
function solidFigure(solid: Solid, n: number, rot: number): FigureSpec {
  const Rr = 3, squash = 0.36, h = 4.4;
  const ang = (i: number) => rad(rot + (360 * i) / n);
  const base = Array.from({ length: n }, (_, i) => ({ x: Rr * Math.cos(ang(i)), y: squash * Rr * Math.sin(ang(i)) }));
  const back = (t: number) => Math.sin(t) > 1e-9;
  const xs = base.map((p) => p.x);
  const edgeOfOutline = (i: number) => base[i]!.x === Math.min(...xs) || base[i]!.x === Math.max(...xs);
  const seg = (a: { x: number; y: number }, b: { x: number; y: number }, hidden: boolean): FigureElement => ({ type: "segment", from: pt(a.x, a.y), to: pt(b.x, b.y), role: "shape", ...(hidden && { dashed: true }) });
  const els: FigureElement[] = [];
  // A side of the base is hidden when it lies at the back (its middle behind the centre).
  base.forEach((p, i) => {
    const q = base[(i + 1) % n]!;
    els.push(seg(p, q, (p.y + q.y) / 2 > 1e-9));
  });
  const pts = [...base];
  if (solid === "prism") {
    const top = base.map((p) => ({ x: p.x, y: p.y + h }));
    top.forEach((p, i) => els.push(seg(p, top[(i + 1) % n]!, false)));
    base.forEach((p, i) => els.push(seg(p, top[i]!, back(ang(i)) && !edgeOfOutline(i))));
    pts.push(...top);
  } else {
    const apex = { x: 0, y: h };
    base.forEach((p, i) => els.push(seg(p, apex, back(ang(i)) && !edgeOfOutline(i))));
    pts.push(apex);
  }
  return fit(els, `solid.alt-${solid}`, pts.map((p) => pt(p.x, p.y)));
}

/** Real polyhedra given by their faces: [number of sides, how many faces]. */
function polyhedra(): { name: string; faces: [number, number][] }[] {
  const out: { name: string; faces: [number, number][] }[] = [
    { name: "dodecahedron", faces: [[5, 12]] },
    { name: "icosahedron", faces: [[3, 20]] },
    { name: "cuboctahedron", faces: [[3, 8], [4, 6]] },
    { name: "truncated-tetrahedron", faces: [[3, 4], [6, 4]] },
    { name: "truncated-octahedron", faces: [[4, 6], [6, 8]] },
    { name: "truncated-cube", faces: [[3, 8], [8, 6]] },
    { name: "icosidodecahedron", faces: [[3, 20], [5, 12]] },
    { name: "truncated-icosahedron", faces: [[5, 12], [6, 20]] },
    { name: "rhombicuboctahedron", faces: [[3, 8], [4, 18]] },
    { name: "snub-cube", faces: [[3, 32], [4, 6]] },
    { name: "truncated-cuboctahedron", faces: [[4, 12], [6, 8], [8, 6]] },
    { name: "rhombicosidodecahedron", faces: [[3, 20], [4, 30], [5, 12]] },
    { name: "truncated-dodecahedron", faces: [[3, 20], [10, 12]] },
    { name: "truncated-icosidodecahedron", faces: [[4, 30], [6, 20], [10, 12]] },
  ];
  for (let n = 3; n <= 12; n++) {
    out.push({ name: `prism-${n}`, faces: n === 4 ? [[4, 6]] : [[n, 2], [4, n]] });
    out.push({ name: `pyramid-${n}`, faces: n === 3 ? [[3, 4]] : [[n, 1], [3, n]] });
    out.push({ name: `antiprism-${n}`, faces: n === 3 ? [[3, 8]] : [[n, 2], [3, 2 * n]] });
    if (n >= 4) out.push({ name: `bipyramid-${n}`, faces: [[3, 2 * n]] });
  }
  return out;
}
const POLYHEDRA = polyhedra();
const fev = (faces: [number, number][]) => {
  const F = faces.reduce((a, [, c]) => a + c, 0);
  const E = faces.reduce((a, [s, c]) => a + s * c, 0) / 2;
  return { F, E, V: 2 - F + E };
};

const SOLID_KINDS: string[][] = [["prism", "pyramid"], ["prism", "pyramid"], ["euler"], ["prism-inverse", "pyramid-inverse"], ["faces"]];

export const solidsEuler = defineExercise({
  id: "geometry.solids-euler",
  topic: "geometry.solids",
  tags: ["solids", "polyhedra", "faces-edges-vertices", "euler-formula", "prism", "pyramid"],
  curriculum: ["CO.MEN.6.PEV", "CO.MEN.7.PEV", "US.CCSS.6.G.A.4"],
  description:
    "Faces, vertices and edges of polyhedra. Level 0: count them on a drawn prism or pyramid (base with 3 to 6 sides, hidden edges dashed); level 1: the same for a prism or pyramid named by its base, 3 to 12 sides, with no drawing; level 2: Euler's formula F + V − E = 2, two of the numbers given (real polyhedra: prisms, pyramids, antiprisms, bipyramids, Platonic and Archimedean solids); level 3: from one number of a prism or pyramid (24 edges), the number of sides of its base or another of its numbers; level 4: a polyhedron described by its faces (12 pentagons and 20 hexagons): its edges (each shared by two faces) or its vertices. Wrong options count another element, use the formula of the other solid, forget the 2 in Euler's formula or forget that each edge belongs to two faces.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = rng.pick(SOLID_KINDS[level]!);
    let answer: number;
    let given: number[];
    let figure: FigureSpec | undefined;
    let prompt: MessageRef;
    let params: Record<string, unknown>;
    let wrong: Cand[];
    let steps: SolutionStep[];
    if (kind === "prism" || kind === "pyramid") {
      const solid = kind;
      const other: Solid = solid === "prism" ? "pyramid" : "prism";
      const n = level === 0 ? rng.int(3, 6) : rng.int(3, 12);
      const what = rng.pick(WHATS);
      answer = COUNT[solid][what](n);
      given = [n];
      const rot = rng.int(0, 11) * 5 + 200;
      if (level === 0) figure = solidFigure(solid, n, rot);
      prompt = variant(rng, level === 0 ? "solid.count-drawn" : "solid.count", 3, { solid, n, what });
      params = { kind, n, what, ...(level === 0 && { rot }) };
      wrong = [...WHATS.filter((w) => w !== what).map((w) => cand(COUNT[solid][w](n), `solid-counted-${w}`)), cand(COUNT[other][what](n), "solid-other-solid"), cand(n, "solid-base-sides")];
      steps = [{ message: { key: `solid.step.${solid}-${what}`, params: { n } }, math: solidTex(solid, what, n) }];
    } else if (kind === "euler") {
      const p = rng.pick(POLYHEDRA.filter((x) => !x.name.startsWith("prism") || rng.chance(0.5)));
      const { F, V, E } = fev(p.faces);
      const what = rng.pick(WHATS);
      answer = what === "faces" ? F : what === "vertices" ? V : E;
      given = what === "faces" ? [V, E] : what === "vertices" ? [F, E] : [F, V];
      prompt = variant(rng, `solid.euler-${what}`, 3, { F, V, E });
      params = { kind, what, F: what === "faces" ? "?" : F, V: what === "vertices" ? "?" : V, E: what === "edges" ? "?" : E };
      // Unknown u from the two known numbers a and b, written the way the student might slip.
      wrong =
        what === "edges"
          ? [cand(F + V, "euler-forgot-2"), cand(F + V + 2, "euler-sign"), cand(Math.abs(F - V) + 2, "euler-subtracted")]
          : [cand(E - given[0]!, "euler-forgot-2"), cand(E - given[0]! - 2, "euler-sign"), cand(E + given[0]! - 2, "euler-added")];
      steps = [
        { message: { key: "solid.step.euler" } },
        { message: { key: `solid.step.euler-${what}` }, math: what === "edges" ? `${F}+${V}-2=${E}` : what === "faces" ? `2+${E}-${V}=${F}` : `2+${E}-${F}=${V}` },
      ];
    } else if (kind === "prism-inverse" || kind === "pyramid-inverse") {
      const solid: Solid = kind === "prism-inverse" ? "prism" : "pyramid";
      const n = rng.int(3, 20);
      const from = rng.pick(WHATS);
      const to = rng.pick<What | "sides">(["sides", ...WHATS.filter((w) => w !== from)]);
      const g = COUNT[solid][from](n);
      answer = to === "sides" ? n : COUNT[solid][to](n);
      given = [g];
      prompt = variant(rng, "solid.inverse", 3, { solid, g, from, to });
      params = { kind, from, g, to };
      const other: Solid = solid === "prism" ? "pyramid" : "prism";
      // The base read with the other solid's formula, or the number given taken as the base.
      const misN = inverseOf(other, from, g);
      const via = (m: number) => (to === "sides" ? m : COUNT[solid][to as What](m));
      wrong = [cand(via(g), "solid-given-as-base"), ...(misN !== null && misN > 2 ? [cand(via(misN), "solid-other-solid")] : []), cand(to === "sides" ? g - 2 : COUNT[other][to as What](n), to === "sides" ? "solid-minus-two" : "solid-other-solid"), cand(via(n + 1), "solid-off-by-one"), cand(via(n - 1), "solid-off-by-one")];
      steps = [
        { message: { key: "solid.step.find-n" }, math: `${solidTex(solid, from, "n")}=${g}\\ \\Rightarrow\\ n=${n}` },
        ...(to === "sides" ? [] : [{ message: { key: `solid.step.${solid}-${to}`, params: { n } }, math: solidTex(solid, to as What, n) }]),
      ];
    } else {
      const p = rng.pick(POLYHEDRA);
      const { F, V, E } = fev(p.faces);
      const what = rng.pick(["edges", "vertices"] as const);
      const sumSides = 2 * E;
      answer = what === "edges" ? E : V;
      given = p.faces.flat();
      const k = p.faces.length;
      const fp: Record<string, number> = {};
      p.faces.forEach(([s, c], i) => {
        fp[`c${i + 1}`] = c;
        fp[`s${i + 1}`] = s;
      });
      prompt = variant(rng, `solid.faces${k}-${what}`, 3, fp);
      params = { kind, what, faces: p.faces.map(([s, c]) => `${c}x${s}`).join(" ") };
      wrong =
        what === "edges"
          ? [cand(sumSides, "euler-edges-not-halved"), cand(F, "solid-counted-faces"), cand(sumSides / 3, "euler-divided-by-3"), cand(E + 2, "euler-forgot-2")]
          : [cand(sumSides, "euler-vertices-not-divided"), cand(E - F, "euler-forgot-2"), cand(E + F - 2, "euler-added"), cand(E, "solid-counted-edges")];
      steps = [
        { message: { key: "solid.step.faces-count" }, math: `${p.faces.map(([, c]) => c).join("+")}=${F}` },
        { message: { key: "solid.step.edges-shared" }, math: `\\frac{${p.faces.map(([s, c]) => `${c}\\cdot ${s}`).join("+")}}{2}=\\frac{${sumSides}}{2}=${E}` },
        ...(what === "vertices" ? [{ message: { key: "solid.step.euler-vertices" }, math: `2+${E}-${F}=${V}` }] : []),
      ];
    }
    if (answer <= 1 || given.includes(answer)) return null;
    return finish(rng, {
      prompt,
      figure,
      params,
      answer: R(answer),
      fmt: "dec",
      candidates: wrong,
      fallbacks: [1, -1, 2, -2, 4].map((d) => cand(answer + d, "arithmetic")),
      pick: { keep: (r) => r.den === 1 && r.num > 1 },
      solution: steps,
      hint: `hint.solid.${kind}`,
      minModelled: 2,
    });
  },
});

function solidTex(solid: Solid, what: What, n: number | string): string {
  const f = { prism: { faces: `${n}+2`, vertices: `2\\cdot ${n}`, edges: `3\\cdot ${n}` }, pyramid: { faces: `${n}+1`, vertices: `${n}+1`, edges: `2\\cdot ${n}` } }[solid][what];
  return typeof n === "number" ? `${f}=${COUNT[solid][what](n)}` : f;
}
/** The base n that gives count g of `what` for this solid, if any. */
function inverseOf(solid: Solid, what: What, g: number): number | null {
  for (let n = 3; n <= 40; n++) if (COUNT[solid][what](n) === g) return n;
  return null;
}

// ---------------------------------------------------------------------------------------------
// geometry.symmetry-axes

type XY = [number, number];
const rotXY = ([x, y]: XY, deg: number): XY => [x * Math.cos(rad(deg)) - y * Math.sin(rad(deg)), x * Math.sin(rad(deg)) + y * Math.cos(rad(deg))];

/** The named shapes of level 0 with their axes and their order of rotational symmetry. */
const BASIC: Record<string, { axes: number; rot: number; sides: number; draw: (rng: Rng) => XY[] }> = {
  square: { axes: 4, rot: 4, sides: 4, draw: () => [[0, 0], [4, 0], [4, 4], [0, 4]] },
  rectangle: { axes: 2, rot: 2, sides: 4, draw: (rng) => rect(rng.int(5, 7), rng.int(2, 4)) },
  rhombus: { axes: 2, rot: 2, sides: 4, draw: (rng) => { const a = rng.int(3, 4), b = rng.int(1, 2) + 0.5; return [[a, 0], [0, b], [-a, 0], [0, -b]]; } },
  parallelogram: { axes: 0, rot: 2, sides: 4, draw: (rng) => { const w = rng.int(4, 6), s = rng.int(1, 2), h = rng.int(2, 3); return [[0, 0], [w, 0], [w + s, h], [s, h]]; } },
  "iso-trapezoid": { axes: 1, rot: 1, sides: 4, draw: (rng) => { const w = rng.int(5, 7), t = rng.int(2, 3), h = rng.int(2, 3); return [[0, 0], [w, 0], [(w + t) / 2, h], [(w - t) / 2, h]]; } },
  kite: { axes: 1, rot: 1, sides: 4, draw: (rng) => { const a = rng.int(2, 3), t = rng.int(1, 2), b = rng.int(4, 5); return [[0, -t], [a, 0], [0, b], [-a, 0]]; } },
  equilateral: { axes: 3, rot: 3, sides: 3, draw: () => regularXY(3, 3) },
  isosceles: { axes: 1, rot: 1, sides: 3, draw: (rng) => { const w = rng.int(3, 5), h = rng.int(4, 6); return [[-w / 2, 0], [w / 2, 0], [0, h]]; } },
  scalene: {
    axes: 0,
    rot: 1,
    sides: 3,
    draw: (rng) => {
      // Three different sides (5, 0 with 1, 3 would be isosceles: 4² + 3² = 5²).
      for (;;) {
        const w = rng.int(5, 7), a = rng.int(1, 2), h = rng.int(3, 4);
        const s = [w * w, a * a + h * h, (w - a) * (w - a) + h * h];
        if (new Set(s).size === 3) return [[0, 0], [w, 0], [a, h]];
      }
    },
  },
  "right-trapezoid": { axes: 0, rot: 1, sides: 4, draw: (rng) => { const w = rng.int(5, 7), t = rng.int(2, 4), h = rng.int(2, 4); return [[0, 0], [w, 0], [t, h], [0, h]]; } },
  pentagon: { axes: 5, rot: 5, sides: 5, draw: () => regularXY(5, 3) },
  hexagon: { axes: 6, rot: 6, sides: 6, draw: () => regularXY(6, 3) },
};
function rect(w: number, h: number): XY[] {
  return [[0, 0], [w, 0], [w, h], [0, h]];
}
function regularXY(n: number, r: number, start = 90): XY[] {
  return Array.from({ length: n }, (_, i) => [r * Math.cos(rad(start + (360 * i) / n)), r * Math.sin(rad(start + (360 * i) / n))] as XY);
}
function starXY(n: number, r: number): XY[] {
  return Array.from({ length: 2 * n }, (_, i) => {
    const rr = i % 2 === 0 ? r : r * 0.45;
    return [rr * Math.cos(rad(90 + (180 * i) / n)), rr * Math.sin(rad(90 + (180 * i) / n))] as XY;
  });
}

type Cell = XY;
const key = ([x, y]: Cell) => `${x},${y}`;
/** Reflection axes and rotation order of a set of grid cells (only the symmetries of the square grid are possible). */
function gridSymmetry(cells: Cell[]): { axes: number; rot: number } {
  const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const set = new Set(cells.map(key));
  const maps: ((c: Cell) => Cell)[] = [
    ([x, y]) => [2 * cx - x, y],
    ([x, y]) => [x, 2 * cy - y],
    ([x, y]) => [cx + (y - cy), cy + (x - cx)],
    ([x, y]) => [cx - (y - cy), cy - (x - cx)],
  ];
  const rots: ((c: Cell) => Cell)[] = [([x, y]) => [cx - (y - cy), cy + (x - cx)], ([x, y]) => [2 * cx - x, 2 * cy - y]];
  const keeps = (f: (c: Cell) => Cell) => cells.every((c) => set.has(key(f(c))));
  const axes = maps.filter(keeps).length;
  const rot = keeps(rots[0]!) ? 4 : keeps(rots[1]!) ? 2 : 1;
  return { axes, rot };
}
const connected = (cells: Cell[]) => {
  const set = new Set(cells.map(key));
  const seen = new Set([key(cells[0]!)]);
  const stack = [cells[0]!];
  while (stack.length) {
    const [x, y] = stack.pop()!;
    for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]] as XY[]) {
      const k = key([x + d[0], y + d[1]]);
      if (set.has(k) && !seen.has(k)) {
        seen.add(k);
        stack.push([x + d[0], y + d[1]]);
      }
    }
  }
  return seen.size === set.size;
};
/** Grid cells with exactly `axes` axes; `pinwheel` asks for turning symmetry without any axis. */
function gridShape(rng: Rng, axes: 0 | 1 | 2 | 4, N: number, pinwheel = false): Cell[] | null {
  const c = N - 1;
  const seeds = Array.from({ length: rng.int(2, N) }, () => [rng.int(0, c), rng.int(0, c)] as Cell);
  let cells: Cell[];
  const orbit = (fs: ((p: Cell) => Cell)[]) => seeds.flatMap((s) => fs.map((f) => f(s)));
  const id = (p: Cell): Cell => p, fx = ([x, y]: Cell): Cell => [c - x, y], fy = ([x, y]: Cell): Cell => [x, c - y], r2 = ([x, y]: Cell): Cell => [c - x, c - y];
  const r1 = ([x, y]: Cell): Cell => [c - y, x], r3 = ([x, y]: Cell): Cell => [y, c - x], tr = ([x, y]: Cell): Cell => [y, x], at = ([x, y]: Cell): Cell => [c - y, c - x];
  if (pinwheel) cells = orbit(rng.chance(0.6) ? [id, r1, r2, r3] : [id, r2]);
  else if (axes === 4) cells = orbit([id, fx, fy, r2, tr, at, r1, r3]);
  else if (axes === 2) cells = orbit([id, fx, fy, r2]);
  else if (axes === 1) cells = orbit(rng.chance(0.7) ? [id, fx] : [id, tr]);
  else {
    // A random connected shape grown from one cell.
    cells = [[rng.int(1, c - 1), rng.int(1, c - 1)]];
    const target = rng.int(5, Math.min(9, N * 2));
    for (let tries = 0; cells.length < target && tries < 60; tries++) {
      const [x, y] = rng.pick(cells);
      const d = rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]] as XY[]);
      const nc: Cell = [x + d[0], y + d[1]];
      if (nc[0] >= 0 && nc[1] >= 0 && nc[0] <= c && nc[1] <= c && !cells.some((q) => key(q) === key(nc))) cells.push(nc);
    }
  }
  const uniq = [...new Map(cells.map((p) => [key(p), p])).values()];
  if (uniq.length < 4 || uniq.length > N * N * 0.6 || !connected(uniq)) return null;
  const s = gridSymmetry(uniq);
  if (s.axes !== axes || (pinwheel && s.rot === 1)) return null;
  return uniq.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}

/** Axes of a regular n-gon (vertex i at angle 90° + 360°·i/n) that keep a set of marked vertices, or of shaded sectors. */
function markedSymmetry(n: number, marked: number[], sectors: boolean): { axes: number; rot: number } {
  const set = new Set(marked);
  // Reflection k sends vertex i to k − i and sector i (between vertices i and i + 1) to k − i − 1.
  const refl = (k: number) => marked.every((i) => set.has((((sectors ? k - i - 1 : k - i) % n) + n) % n));
  const turn = (k: number) => marked.every((i) => set.has((i + k) % n));
  let rot = 1;
  for (let k = 1; k < n; k++) if (turn(k)) {
    rot = n / k;
    break;
  }
  return { axes: Array.from({ length: n }, (_, k) => k).filter(refl).length, rot };
}

const SYM_KINDS: string[][] = [["basic"], ["regular", "star"], ["grid", "marked"], ["grid", "pinwheel", "marked"], ["sectors"]];

export const symmetryAxes = defineExercise({
  id: "geometry.symmetry-axes",
  topic: "geometry.transformations",
  tags: ["symmetry", "axis-of-symmetry", "reflection", "regular-polygon"],
  curriculum: ["CO.MEN.6.PEV", "CO.MEN.7.PEV", "US.CCSS.4.G.A.3"],
  description:
    "How many axes of symmetry a drawn figure has. Level 0: squares, rectangles, rhombuses, parallelograms, trapezoids, kites, triangles, the regular pentagon and hexagon, turned at random; level 1: regular polygons (3 to 12 sides) and stars (5 to 8 points); level 2: shapes made of squares on a grid (0, 1, 2 or 4 axes), and regular polygons with some vertices marked; level 3: bigger grid shapes, including pinwheels that turn onto themselves but have no axis, and marked polygons up to 12 sides; level 4: regular polygons cut into triangles from the centre, some shaded. Wrong options count the sides, give the order of rotational symmetry (the parallelogram's trap), take the diagonals of a rectangle as axes, or count each axis twice. A count of 0 or 1 is a real answer here.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = rng.pick(SYM_KINDS[level]!);
    const rot = rng.int(0, 23) * 15;
    let polys: { pts: XY[]; role: string; fill: number }[] = [];
    let points: XY[] = [];
    let segs: [XY, XY][] = [];
    let axes: number, rotation: number, sides: number;
    let params: Record<string, unknown>;
    if (kind === "basic") {
      const name = rng.pick(Object.keys(BASIC));
      const b = BASIC[name]!;
      polys = [{ pts: b.draw(rng), role: "shape", fill: 0.2 }];
      [axes, rotation, sides] = [b.axes, b.rot, b.sides];
      const pts = polys[0]!.pts;
      // The measures of the drawn shape (the regular ones need none).
      params = { kind, shape: name, rot, ...(pts.every(([x, y]) => Number.isInteger(2 * x) && Number.isInteger(2 * y)) && { pts: pts.map(([x, y]) => `${x},${y}`).join(" ") }) };
    } else if (kind === "regular" || kind === "star") {
      const n = kind === "regular" ? rng.int(3, 12) : rng.int(5, 8);
      polys = [{ pts: kind === "regular" ? regularXY(n, 3) : starXY(n, 3.2), role: "shape", fill: 0.2 }];
      [axes, rotation, sides] = [n, n, kind === "regular" ? n : 2 * n];
      params = { kind, n, rot };
    } else if (kind === "grid" || kind === "pinwheel") {
      const N = level === 2 ? rng.int(4, 5) : rng.int(5, 7);
      const t = kind === "pinwheel" ? 0 : rng.pick([0, 1, 1, 2, 2, 4] as const);
      const cells = gridShape(rng, t, N, kind === "pinwheel");
      if (!cells) return null;
      const s = gridSymmetry(cells);
      polys = cells.map(([x, y]) => ({ pts: [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]] as XY[], role: "shape", fill: 0.35 }));
      [axes, rotation, sides] = [s.axes, s.rot, cells.length];
      params = { kind, cells: cells.map(key).join(" "), rot: rot % 90 === 0 ? rot : 0 };
    } else {
      const n = kind === "sectors" ? rng.int(4, 12) : level === 2 ? rng.pick([4, 6, 8]) : rng.int(5, 12);
      const k = rng.int(2, n - 2);
      const marked = rng.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, k).sort((a, b) => a - b);
      const s = markedSymmetry(n, marked, kind === "sectors");
      const vs = regularXY(n, 3.4);
      polys = [{ pts: vs, role: "shape", fill: 0.08 }];
      if (kind === "sectors") {
        polys.push(...marked.map((i) => ({ pts: [[0, 0], vs[i]!, vs[(i + 1) % n]!] as XY[], role: "a", fill: 0.45 })));
        segs = vs.map((v) => [[0, 0], v] as [XY, XY]);
      } else points = marked.map((i) => vs[i]!);
      [axes, rotation, sides] = [s.axes, s.rot, n];
      params = { kind, n, marked: marked.join(" "), rot };
    }
    // The drawing is turned (grid shapes only by right angles, so that their squares stay on the grid).
    const turnBy = kind === "grid" || kind === "pinwheel" ? Number(params.rot) : rot;
    const P = (p: XY): Point => {
      const [x, y] = rotXY(p, turnBy);
      return pt(x, y);
    };
    const els: FigureElement[] = [
      ...polys.map((p): FigureElement => ({ type: "polygon", points: p.pts.map(P), role: p.role, fill: p.fill })),
      ...segs.map(([a, b]): FigureElement => ({ type: "segment", from: P(a), to: P(b), role: "label" })),
      ...points.map((p): FigureElement => ({ type: "point", at: P(p), role: "a" })),
    ];
    const figure = fit(els, `sym.alt-${kind}`, polys.flatMap((p) => p.pts.map(P)));
    const wrong: Cand[] = [cand(rotation, "sym-rotation"), cand(2 * axes, "sym-doubled")];
    if (kind !== "grid" && kind !== "pinwheel") wrong.push(cand(sides, "sym-counted-sides"));
    if (kind === "basic" && (params.shape === "rectangle" || params.shape === "rhombus")) wrong.unshift(cand(4, "sym-diagonals"));
    if (axes > 0) wrong.push(cand(axes - 1, "sym-missed-one"));
    if (axes % 2 === 0 && axes > 0) wrong.push(cand(axes / 2, "sym-halved"));
    if (kind === "regular" || kind === "star") wrong.push(cand(axes % 2 === 0 ? axes / 2 : (axes - 1) / 2, "sym-only-vertices"));
    return finish(rng, {
      prompt: variant(rng, kind === "marked" || kind === "sectors" ? "sym.count-whole" : "sym.count", 3),
      figure,
      params,
      answer: R(axes),
      fmt: "dec",
      candidates: wrong,
      fallbacks: [1, 2, -1, 3, -2, 4].map((d) => cand(axes + d, "arithmetic")),
      pick: { keep: (r) => wholeOk(r) && r.num <= 24 },
      solution: [{ message: { key: `sym.step.${kind}`, params: { a: axes, r: rotation } } }],
      hint: `hint.sym.${kind}`,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// geometry.scale-factor

/** Scale factors by level: whole enlargements first, then halves and quarters, reductions included. */
const FACTORS: Rational[][] = [
  [R(2), R(3), R(4)],
  [R(1, 2), R(3, 2), R(5, 2), R(3), R(1, 4), R(3, 4)],
  [R(2), R(3), R(1, 2), R(3, 2), R(5, 2)],
  [R(2), R(3), R(4), R(1, 2), R(3, 2), R(5)],
  [R(3, 2), R(2), R(5, 2), R(3), R(4), R(1, 2)],
];
const tidyPos = (max: number) => (r: Rational) => r.num > 0 && decText(r) !== null && placesOf(r) <= max;

type ShapeKind = "rectangle" | "right-triangle";
/** The original shape at the left and its image at the right, both to scale, with their labels. */
function pairFigure(shape: ShapeKind, a: Rational, b: Rational, k: Rational, labels: { a: boolean; b: boolean; ka: boolean; kb: "x" | boolean }, u: string): FigureSpec {
  const [A, B, K] = [num(a), num(b), num(k)];
  const poly = (w: number, h: number, x0: number): Point[] => (shape === "rectangle" ? [pt(x0, 0), pt(x0 + w, 0), pt(x0 + w, h), pt(x0, h)] : [pt(x0, 0), pt(x0 + w, 0), pt(x0, h)]);
  const gap = Math.max(A, A * K) * 0.35 + 1.5;
  const p1 = poly(A, B, 0), p2 = poly(A * K, B * K, A + gap);
  const g = Math.max(B, B * K, A + gap + A * K) * 0.05;
  const els: FigureElement[] = [
    { type: "polygon", points: p1, role: "shape", fill: 0.14 },
    { type: "polygon", points: p2, role: "b", fill: 0.14 },
  ];
  if (labels.a) els.push(lenText(a, u, pt(A / 2, -g * 1.6)));
  if (labels.b) els.push(lenText(b, u, pt(-g, B / 2), "end"));
  if (labels.ka) els.push(lenText(mul(a, k), u, pt(A + gap + (A * K) / 2, -g * 1.6)));
  if (labels.kb === "x") els.push(letter("x", pt(A + gap - g, (B * K) / 2), "end"));
  else if (labels.kb) els.push(lenText(mul(b, k), u, pt(A + gap - g, (B * K) / 2), "end"));
  return fit(els, `sfac.alt-${shape}`, [...p1, ...p2]);
}

const SCALE_KINDS: string[][] = [["find-side"], ["find-factor", "find-side"], ["perimeter", "perimeter-original"], ["area", "area-original"], ["factor-from-area", "perimeter-from-area"]];

export const scaleFactor = defineExercise({
  id: "geometry.scale-factor",
  topic: "geometry.transformations",
  tags: ["sfac-factor", "enlargement", "reduction", "similar-figures", "perimeter", "area"],
  curriculum: ["CO.MEN.7.PEM", "US.CCSS.7.G.A.1"],
  description:
    "Enlargements and reductions with a scale factor k. Level 0: a rectangle or right triangle and its enlargement (k = 2, 3 or 4) drawn side by side; find a missing side; level 1: the scale factor from a pair of sides, or a missing side, with factors like 1/2, 3/2, 5/2, 1/4, 3/4 (reductions too); level 2: the perimeter of the image (lengths are multiplied by k), or the original perimeter from the image; level 3: the area of the image (areas are multiplied by k²), or the original area; level 4: the scale factor from the two areas, or the image's perimeter from the areas and the original perimeter. Wrong options add instead of multiply, use k for areas instead of k², use k² for perimeters, invert the factor, or forget the square root.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const kind = rng.pick(SCALE_KINDS[level]!);
    const k = rng.pick(FACTORS[level]!);
    const u = rng.pick(["cm", "m"]);
    const k2 = mul(k, k);
    const kt = dt(k);
    let x: Rational;
    let given: Rational[];
    let figure: FigureSpec | undefined;
    let prompt: MessageRef;
    let params: Record<string, unknown>;
    let wrong: Cand[];
    let steps: SolutionStep[];
    // Side lengths that stay whole (or with one decimal) once scaled.
    const side = () => mul(R(rng.int(2, 9)), R(num(k) < 1 || k.den > 1 ? 4 : 1));
    if (kind === "find-side" || kind === "find-factor") {
      const shape = rng.pick(["rectangle", "right-triangle"] as const);
      const a = side(), b = side();
      if (eq(a, b)) return null;
      const ka = mul(a, k), kb = mul(b, k);
      params = { kind, shape, a: decAscii(a), b: decAscii(b), ka: decAscii(ka) };
      if (kind === "find-side") {
        x = kb;
        given = [a, b, ka];
        figure = pairFigure(shape, a, b, k, { a: true, b: true, ka: true, kb: "x" }, u);
        prompt = variant(rng, "sfac.find-side", 3, { u, dir: num(k) > 1 ? "up" : "down" });
        wrong = [cand(add(b, sub(ka, a)), "sfac-added-difference"), cand(div(b, k), "sfac-divided"), cand(add(b, k), "sfac-added-factor"), cand(mul(b, k2), "sfac-squared")];
        steps = [
          { message: { key: "sfac.step.factor" }, math: `k=\\frac{${dl(ka)}}{${dl(a)}}=${dl(k)}` },
          { message: { key: "sfac.step.side" }, math: `x=${dl(b)}\\cdot ${dl(k)}=${dl(x)}` },
        ];
      } else {
        x = k;
        given = [a, ka];
        figure = pairFigure(shape, a, b, k, { a: true, b: false, ka: true, kb: false }, u);
        prompt = variant(rng, "sfac.find-factor", 3);
        wrong = [cand(div(a, ka), "sfac-inverted"), cand(sub(ka, a), "sfac-difference"), cand(mul(k, R(2)), "sfac-doubled"), cand(add(k, R(1)), "arithmetic")];
        steps = [{ message: { key: "sfac.step.factor" }, math: `k=\\frac{${dl(ka)}}{${dl(a)}}=${dl(k)}` }];
      }
    } else if (kind === "perimeter" || kind === "perimeter-original") {
      const P = mul(R(rng.int(6, 60)), R(num(k) < 1 || k.den > 1 ? 2 : 1));
      const kP = mul(P, k);
      params = { kind, k: decAscii(k), P: decAscii(kind === "perimeter" ? P : kP) };
      if (kind === "perimeter") {
        x = kP;
        given = [P, k];
        prompt = variant(rng, "sfac.perimeter", 3, { P: dt(P), k: kt, u });
        wrong = [cand(mul(P, k2), "sfac-squared-perimeter"), cand(add(P, k), "sfac-added-factor"), cand(div(P, k), "sfac-divided"), cand(mul(P, mul(k, R(4))), "sfac-times-sides")];
        steps = [{ message: { key: "sfac.step.perimeter" }, math: `${dl(P)}\\cdot ${dl(k)}=${dl(x)}` }];
      } else {
        x = P;
        given = [kP, k];
        prompt = variant(rng, "sfac.perimeter-original", 3, { P: dt(kP), k: kt, u });
        wrong = [cand(mul(kP, k), "sfac-multiplied-back"), cand(div(kP, k2), "sfac-squared-perimeter"), cand(sub(kP, k), "sfac-added-factor"), cand(mul(kP, k2), "sfac-squared")];
        steps = [{ message: { key: "sfac.step.perimeter-back" }, math: `${dl(kP)}\\div ${dl(k)}=${dl(x)}` }];
      }
    } else if (kind === "area" || kind === "area-original") {
      const A = mul(R(rng.int(3, 80)), R(k.den * k.den));
      const kA = mul(A, k2);
      params = { kind, k: decAscii(k), A: decAscii(kind === "area" ? A : kA) };
      if (kind === "area") {
        x = kA;
        given = [A, k];
        prompt = variant(rng, "sfac.area", 3, { A: dt(A), k: kt, u });
        wrong = [cand(mul(A, k), "sfac-area-linear"), cand(mul(A, mul(k, R(2))), "sfac-area-doubled-k"), cand(add(A, k2), "sfac-added-factor"), cand(mul(A, mul(k2, k)), "sfac-cubed")];
        steps = [
          { message: { key: "sfac.step.area-factor" }, math: `k^2=${dl(k)}^2=${dl(k2)}` },
          { message: { key: "sfac.step.area" }, math: `${dl(A)}\\cdot ${dl(k2)}=${dl(x)}` },
        ];
      } else {
        x = A;
        given = [kA, k];
        prompt = variant(rng, "sfac.area-original", 3, { A: dt(kA), k: kt, u });
        wrong = [cand(div(kA, k), "sfac-area-linear"), cand(mul(kA, k2), "sfac-multiplied-back"), cand(div(kA, mul(k, R(2))), "sfac-area-doubled-k"), cand(sub(kA, k2), "sfac-added-factor")];
        steps = [
          { message: { key: "sfac.step.area-factor" }, math: `k^2=${dl(k)}^2=${dl(k2)}` },
          { message: { key: "sfac.step.area-back" }, math: `${dl(kA)}\\div ${dl(k2)}=${dl(x)}` },
        ];
      }
    } else {
      const A = mul(R(rng.int(2, 40)), R(k.den * k.den));
      const kA = mul(A, k2);
      if (kind === "factor-from-area") {
        x = k;
        given = [A, kA];
        params = { kind, A: decAscii(A), B: decAscii(kA) };
        prompt = variant(rng, "sfac.factor-from-area", 3, { A: dt(A), B: dt(kA), u });
        wrong = [cand(k2, "sfac-no-root"), cand(div(k2, R(2)), "sfac-halved"), cand(div(R(1), k), "sfac-inverted"), cand(sub(kA, A), "sfac-difference")];
        steps = [
          { message: { key: "sfac.step.area-ratio" }, math: `\\frac{${dl(kA)}}{${dl(A)}}=${dl(k2)}` },
          { message: { key: "sfac.step.root" }, math: `k=\\sqrt{${dl(k2)}}=${dl(k)}` },
        ];
      } else {
        const P = mul(R(rng.int(6, 50)), R(k.den));
        x = mul(P, k);
        given = [A, kA, P];
        params = { kind, A: decAscii(A), B: decAscii(kA), P: decAscii(P) };
        prompt = variant(rng, "sfac.perimeter-from-area", 3, { A: dt(A), B: dt(kA), P: dt(P), u });
        wrong = [cand(mul(P, k2), "sfac-no-root"), cand(add(P, sub(kA, A)), "sfac-added-difference"), cand(div(P, k), "sfac-inverted"), cand(mul(P, div(k2, R(2))), "sfac-halved")];
        steps = [
          { message: { key: "sfac.step.area-ratio" }, math: `\\frac{${dl(kA)}}{${dl(A)}}=${dl(k2)}` },
          { message: { key: "sfac.step.root" }, math: `k=\\sqrt{${dl(k2)}}=${dl(k)}` },
          { message: { key: "sfac.step.perimeter" }, math: `${dl(P)}\\cdot ${dl(k)}=${dl(x)}` },
        ];
      }
    }
    if (!tidyPos(3)(x) || given.some((g) => eq(g, x)) || given.some((g) => !tidyPos(3)(g))) return null;
    return finish(rng, {
      prompt,
      figure,
      params,
      answer: x,
      fmt: "dec",
      candidates: wrong,
      fallbacks: nearScale(x),
      pick: { keep: tidyPos(4) },
      solution: steps,
      hint: `hint.sfac.${kind}`,
      minModelled: 2,
    });
  },
});

export const geometryShapes = [solidsEuler, symmetryAxes, scaleFactor];
