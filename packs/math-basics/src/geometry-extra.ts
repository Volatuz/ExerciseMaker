/**
 * Areas and solids for grades 6-7: the area of composite figures (made of rectangles, triangles and parts of
 * circles), the area of regular polygons from side and apothem, and the volume and surface area of prisms.
 * Composite figures and regular polygons are drawn with their measures; boxes are drawn in oblique perspective.
 */
import { defineExercise, OPEN_FIRST, rational } from "@exammaker/core";
import type { FigureElement, FigureSpec, Point, Rational, SolutionStep } from "@exammaker/core";
import { type Cand, R, cand, decAscii, decLatex, decText, decimal, finish, placesOf, variant } from "@exammaker/kit-math/kit";

const { add, sub, mul, div, eq } = rational;
const dl = (r: Rational) => decLatex(r) as string;
const dt = (r: Rational) => decText(r) as string;
const n = (r: Rational) => r.num / r.den;
const PI = R(314, 100);
export const tidy = (max: number) => (r: Rational) => r.num > 0 && decText(r) !== null && placesOf(r) <= max;
const p10 = (k: number): Rational => (k >= 0 ? R(10 ** k) : R(1, 10 ** -k));
export function nearScale(a: Rational): Cand[] {
  const unit = p10(-placesOf(a));
  const step = (k: number) => add(a, mul(unit, R(k)));
  return [step(1), step(-1), step(2), step(-2), mul(a, R(2)), step(10), step(-10)].map((v) => cand(v, "arithmetic"));
}
export const r2 = (v: number) => Math.round(v * 1000) / 1000;
export const pt = (x: number, y: number): Point => ({ x: r2(x), y: r2(y) });

/** A length written on the figure ("12.5 cm"), with the reader's decimal separator. */
export function lenText(x: Rational, u: string, at: Point, anchor?: "start" | "middle" | "end"): FigureElement {
  return { type: "text", at, text: `${dt(x)} ${u}`, message: { key: "fig.len", params: { x: n(x), u } }, role: "label", size: 12, bold: false, ...(anchor && { anchor }) };
}
/** A letter on the figure for an unknown measure. */
export const letter = (t: string, at: Point, anchor?: "start" | "middle" | "end"): FigureElement => ({ type: "text", at, text: t, role: "a", size: 13, ...(anchor && { anchor }) });
/** A plain figure that fits the elements' points, with a margin for the labels. */
export function fit(elements: FigureElement[], alt: string, pts: Point[]): FigureSpec {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  const m = Math.max(w, h) * 0.16 + 0.5;
  return { kind: "plain", viewport: { xMin: r2(Math.min(...xs) - m), xMax: r2(Math.max(...xs) + m), yMin: r2(Math.min(...ys) - m), yMax: r2(Math.max(...ys) + m) }, gridStep: 1, alt: { key: alt }, elements };
}
/** Twice the signed area of a polygon (shoelace), for a self-check of a drawn shape. */
export const shoelace = (ps: Point[]) => Math.abs(ps.reduce((s, p, i) => s + p.x * ps[(i + 1) % ps.length]!.y - ps[(i + 1) % ps.length]!.x * p.y, 0)) / 2;

// ---------------------------------------------------------------------------------------------
// geometry.composite-area

type Shape = { kind: string; params: Record<string, string>; area: Rational; pts: Point[]; extra: FigureElement[]; labels: FigureElement[]; wrong: Cand[]; steps: SolutionStep[]; curved: boolean };

function lShape(W: Rational, H: Rational, c: Rational, d: Rational, u: string): Shape {
  const [w, h, cc, dd] = [W, H, c, d].map(n) as [number, number, number, number];
  const pts = [pt(0, 0), pt(w, 0), pt(w, h - dd), pt(w - cc, h - dd), pt(w - cc, h), pt(0, h)];
  const top = sub(W, c), right = sub(H, d);
  const area = sub(mul(W, H), mul(c, d));
  const g = Math.max(w, h) * 0.07;
  return {
    kind: "l-shape",
    params: { W: decAscii(W), H: decAscii(H), c: decAscii(c), d: decAscii(d) },
    area,
    pts,
    extra: [],
    labels: [lenText(W, u, pt(w / 2, -g * 1.3)), lenText(H, u, pt(-g, h / 2), "end"), lenText(top, u, pt((w - cc) / 2, h + g)), lenText(right, u, pt(w + g, (h - dd) / 2), "start")],
    wrong: [cand(mul(W, H), "comp-no-cut"), cand(add(mul(W, H), mul(c, d)), "comp-added-cut"), cand(add(mul(top, H), mul(W, right)), "comp-overlap"), cand(mul(R(2), add(W, H)), "comp-perimeter"), cand(mul(top, right), "comp-one-part")],
    steps: [
      { message: { key: "comp.step.cut", params: { c: dt(c), d: dt(d) } }, math: `${dl(W)}-${dl(top)}=${dl(c)},\\quad ${dl(H)}-${dl(right)}=${dl(d)}` },
      { message: { key: "comp.step.big-minus-cut" }, math: `${dl(W)}\\cdot ${dl(H)}-${dl(c)}\\cdot ${dl(d)}=${dl(mul(W, H))}-${dl(mul(c, d))}=${dl(area)}` },
    ],
    curved: false,
  };
}

function uShape(W: Rational, H: Rational, p: Rational, c: Rational, d: Rational, u: string): Shape {
  const [w, h, pp, cc, dd] = [W, H, p, c, d].map(n) as [number, number, number, number, number];
  const pts = [pt(0, 0), pt(w, 0), pt(w, h), pt(pp + cc, h), pt(pp + cc, h - dd), pt(pp, h - dd), pt(pp, h), pt(0, h)];
  const area = sub(mul(W, H), mul(c, d));
  const g = Math.max(w, h) * 0.07;
  return {
    kind: "u-shape",
    params: { W: decAscii(W), H: decAscii(H), c: decAscii(c), d: decAscii(d) },
    area,
    pts,
    extra: [],
    labels: [lenText(W, u, pt(w / 2, -g * 1.3)), lenText(H, u, pt(-g, h / 2), "end"), lenText(c, u, pt(pp + cc / 2, h - dd - g)), lenText(d, u, pt(pp + cc + g * 0.4, h - dd / 2), "start")],
    wrong: [cand(mul(W, H), "comp-no-cut"), cand(add(mul(W, H), mul(c, d)), "comp-added-cut"), cand(mul(R(2), add(W, H)), "comp-perimeter"), cand(mul(sub(W, c), sub(H, d)), "comp-one-part")],
    steps: [{ message: { key: "comp.step.big-minus-cut" }, math: `${dl(W)}\\cdot ${dl(H)}-${dl(c)}\\cdot ${dl(d)}=${dl(mul(W, H))}-${dl(mul(c, d))}=${dl(area)}` }],
    curved: false,
  };
}

function tShape(W: Rational, t: Rational, s: Rational, h: Rational, u: string): Shape {
  const [w, tt, ss, hh] = [W, t, s, h].map(n) as [number, number, number, number];
  const x0 = (w - ss) / 2;
  const pts = [pt(x0, 0), pt(x0 + ss, 0), pt(x0 + ss, hh), pt(w, hh), pt(w, hh + tt), pt(0, hh + tt), pt(0, hh), pt(x0, hh)];
  const area = add(mul(W, t), mul(s, h));
  const g = Math.max(w, hh + tt) * 0.07;
  return {
    kind: "t-shape",
    params: { W: decAscii(W), t: decAscii(t), s: decAscii(s), h: decAscii(h) },
    area,
    pts,
    extra: [],
    labels: [lenText(W, u, pt(w / 2, hh + tt + g)), lenText(t, u, pt(w + g, hh + tt / 2), "start"), lenText(s, u, pt(w / 2, -g * 1.3)), lenText(h, u, pt(x0 + ss + g * 0.4, hh / 2), "start")],
    wrong: [cand(mul(W, add(t, h)), "comp-no-cut"), cand(add(mul(W, t), mul(s, add(h, t))), "comp-overlap"), cand(mul(R(2), add(add(W, t), h)), "comp-perimeter"), cand(mul(W, t), "comp-one-part")],
    steps: [{ message: { key: "comp.step.add-parts" }, math: `${dl(W)}\\cdot ${dl(t)}+${dl(s)}\\cdot ${dl(h)}=${dl(mul(W, t))}+${dl(mul(s, h))}=${dl(area)}` }],
    curved: false,
  };
}

function house(W: Rational, H: Rational, t: Rational, apex: number, u: string): Shape {
  const [w, hh, tt] = [W, H, t].map(n) as [number, number, number];
  const ax = w * apex;
  const pts = [pt(0, 0), pt(w, 0), pt(w, hh), pt(ax, hh + tt), pt(0, hh)];
  const tri = div(mul(W, t), R(2));
  const area = add(mul(W, H), tri);
  const g = Math.max(w, hh + tt) * 0.07;
  return {
    kind: "house",
    params: { W: decAscii(W), H: decAscii(H), t: decAscii(t) },
    area,
    pts,
    extra: [{ type: "segment", from: pt(0, hh), to: pt(w, hh), role: "shape", dashed: true }, { type: "segment", from: pt(ax, hh), to: pt(ax, hh + tt), role: "a", dashed: true }],
    labels: [lenText(W, u, pt(w / 2, -g * 1.3)), lenText(H, u, pt(-g, hh / 2), "end"), apex > 0.5 ? lenText(t, u, pt(ax - g * 0.5, hh + tt * 0.3), "end") : lenText(t, u, pt(ax + g * 0.5, hh + tt * 0.3), "start")],
    wrong: [cand(add(mul(W, H), mul(W, t)), "comp-triangle-no-half"), cand(mul(W, add(H, t)), "comp-one-rectangle"), cand(mul(W, H), "comp-one-part"), cand(add(mul(R(2), add(W, H)), t), "comp-perimeter")],
    steps: [
      { message: { key: "comp.step.rectangle" }, math: `${dl(W)}\\cdot ${dl(H)}=${dl(mul(W, H))}` },
      { message: { key: "comp.step.triangle" }, math: `\\frac{${dl(W)}\\cdot ${dl(t)}}{2}=${dl(tri)}` },
      { message: { key: "comp.step.sum" }, math: `${dl(mul(W, H))}+${dl(tri)}=${dl(area)}` },
    ],
    curved: false,
  };
}

/** A rectangle with a half circle on its right side (diameter = the height), or with a quarter circle cut from a corner. */
function curved(W: Rational, H: Rational, r: Rational | null, u: string): Shape {
  const [w, h] = [W, H].map(n) as [number, number];
  const g = Math.max(w, h) * 0.07;
  if (r === null) {
    const rad = div(H, R(2));
    const half = div(mul(PI, mul(rad, rad)), R(2));
    const area = add(mul(W, H), half);
    const arc = Array.from({ length: 25 }, (_, i) => {
      const a = -Math.PI / 2 + (Math.PI * i) / 24;
      return pt(w + (h / 2) * Math.cos(a), h / 2 + (h / 2) * Math.sin(a));
    });
    const pts = [pt(0, 0), ...arc, pt(0, h)];
    return {
      kind: "semicircle",
      params: { W: decAscii(W), H: decAscii(H) },
      area,
      pts,
      extra: [{ type: "segment", from: pt(w, 0), to: pt(w, h), role: "shape", dashed: true }],
      labels: [lenText(W, u, pt(w / 2, -g * 1.3)), lenText(H, u, pt(-g, h / 2), "end")],
      wrong: [cand(add(mul(W, H), mul(PI, mul(rad, rad))), "comp-full-circle"), cand(add(mul(W, H), div(mul(PI, mul(H, H)), R(2))), "comp-diameter-as-radius"), cand(mul(W, H), "comp-one-part"), cand(add(mul(W, H), mul(PI, rad)), "comp-circumference")],
      steps: [
        { message: { key: "comp.step.rectangle" }, math: `${dl(W)}\\cdot ${dl(H)}=${dl(mul(W, H))}` },
        { message: { key: "comp.step.half-circle", params: { r: dt(rad) } }, math: `\\frac{3.14\\cdot ${dl(rad)}^2}{2}=${dl(half)}` },
        { message: { key: "comp.step.sum" }, math: `${dl(mul(W, H))}+${dl(half)}=${dl(area)}` },
      ],
      curved: true,
    };
  }
  const rr = n(r);
  const quarter = div(mul(PI, mul(r, r)), R(4));
  const area = sub(mul(W, H), quarter);
  // The quarter circle is cut at the top right corner.
  const arc = Array.from({ length: 13 }, (_, i) => {
    const a = -Math.PI / 2 - (Math.PI / 2) * (i / 12);
    return pt(w + rr * Math.cos(a), h + rr * Math.sin(a));
  });
  const pts = [pt(0, 0), pt(w, 0), ...arc, pt(0, h)];
  return {
    kind: "quarter-cut",
    params: { W: decAscii(W), H: decAscii(H), r: decAscii(r) },
    area,
    pts,
    extra: [{ type: "segment", from: pt(w, h), to: pt(w - rr * Math.SQRT1_2, h - rr * Math.SQRT1_2), role: "a", dashed: true }],
    labels: [lenText(W, u, pt(w / 2, -g * 1.3)), lenText(H, u, pt(-g, h / 2), "end"), lenText(r, u, pt(w - rr * 0.35 + g * 0.4, h - rr * 0.35 + g * 0.6), "start")],
    wrong: [cand(add(mul(W, H), quarter), "comp-added-cut"), cand(sub(mul(W, H), mul(PI, mul(r, r))), "comp-full-circle"), cand(mul(W, H), "comp-no-cut"), cand(sub(mul(W, H), div(mul(PI, r), R(2))), "comp-circumference")],
    steps: [
      { message: { key: "comp.step.rectangle" }, math: `${dl(W)}\\cdot ${dl(H)}=${dl(mul(W, H))}` },
      { message: { key: "comp.step.quarter-circle", params: { r: dt(r) } }, math: `\\frac{3.14\\cdot ${dl(r)}^2}{4}=${dl(quarter)}` },
      { message: { key: "comp.step.difference" }, math: `${dl(mul(W, H))}-${dl(quarter)}=${dl(area)}` },
    ],
    curved: true,
  };
}

export const compositeArea = defineExercise({
  id: "geometry.composite-area",
  topic: "geometry.polygon-areas",
  tags: ["area", "composite-figures", "rectangle", "triangle", "circle"],
  curriculum: ["CO.MEN.6.PEM", "CO.MEN.7.PEM", "US.CCSS.6.G.A.1", "US.CCSS.7.G.B.6"],
  description:
    "The area of a composite figure, drawn with its measures. Level 0: an L shape (whole numbers; two of the inner measures must be found by subtracting); level 1: a U shape (a notch cut out of a rectangle) or a T shape; level 2: a rectangle with a triangle on top (a house); level 3: L shapes and houses with decimal measures; level 4: a rectangle with a half circle on one side, or with a quarter circle cut from a corner, using π ≈ 3.14. Wrong options forget to subtract the cut, add it instead, count an overlap twice, forget the ½ of the triangle, use the whole circle, or give the perimeter.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const u = rng.pick(["cm", "m"]);
    const whole = (lo: number, hi: number) => R(rng.int(lo, hi));
    const dec = (lo: number, hi: number) => decimal(rng, lo, hi, 1);
    let s: Shape;
    if (level === 0 || (level === 3 && rng.chance(0.5))) {
      const pick = level === 0 ? whole : dec;
      const W = pick(6, 20), H = pick(6, 20);
      const c = pick(2, Math.floor(n(W)) - 2), d = pick(2, Math.floor(n(H)) - 2);
      if (!(n(c) < n(W) - 1 && n(d) < n(H) - 1)) return null;
      s = lShape(W, H, c, d, u);
    } else if (level === 1) {
      if (rng.chance(0.5)) {
        const W = whole(8, 24), H = whole(6, 18), c = whole(2, Math.floor(n(W) / 2)), d = whole(2, n(H) - 2);
        const p = R(rng.int(1, n(W) - n(c) - 1));
        if (n(p) + n(c) >= n(W)) return null;
        s = uShape(W, H, p, c, d, u);
      } else {
        const W = whole(8, 24), t = whole(2, 6), sw = whole(2, Math.floor(n(W) / 2)), h = whole(4, 16);
        if (n(sw) >= n(W) - 1) return null;
        s = tShape(W, t, sw, h, u);
      }
    } else if (level === 2 || level === 3) {
      const pick = level === 2 ? whole : dec;
      const W = pick(4, 20), H = pick(3, 14), t = pick(2, 9);
      // A roof wide enough for its height label.
      if (n(W) < 0.8 * n(H) || n(t) > 0.8 * n(W)) return null;
      s = house(W, H, t, rng.pick([0.5, 0.5, 0.35, 0.65]), u);
    } else {
      const W = R(rng.int(4, 20)), H = R(rng.int(2, 10) * 2);
      if (rng.chance(0.5)) s = curved(W, H, null, u);
      else {
        const r = R(rng.int(2, Math.min(n(W), n(H)) - 1));
        if (n(r) < 2) return null;
        s = curved(W, H, r, u);
      }
    }
    if (!tidy(4)(s.area)) return null;
    // Self-check: the drawn polygon has the area computed (straight shapes only).
    if (!s.curved && Math.abs(shoelace(s.pts) - n(s.area)) > 1e-6) return null;
    const figure = fit([{ type: "polygon", points: s.pts, role: "shape", fill: 0.14 }, ...s.extra, ...s.labels], "comp.alt", s.pts);
    return finish(rng, {
      prompt: variant(rng, s.curved ? "comp.prompt-pi" : "comp.prompt", 3, { u }),
      figure,
      params: { kind: s.kind, unit: u, ...s.params },
      answer: s.area,
      fmt: "dec",
      candidates: s.wrong,
      fallbacks: nearScale(s.area),
      pick: { keep: tidy(5) },
      solution: s.steps,
      hint: `hint.comp.${s.kind}`,
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// geometry.regular-polygon-area

/** The apothem of a regular n-gon of side s, rounded to `places` decimals as textbooks give it. */
function apothem(nSides: number, s: number, places: number): Rational {
  const a = s / (2 * Math.tan(Math.PI / nSides));
  const k = 10 ** places;
  return R(Math.round(a * k), k);
}
/** The polygon with its apothem; the measure the question asks for is marked with a letter instead of a number. */
function polygonFigure(nSides: number, s: Rational, a: Rational, u: string, unknown: "s" | "a" | null = null): FigureSpec {
  const ss = n(s);
  const Rr = ss / (2 * Math.sin(Math.PI / nSides));
  // One side lies flat at the bottom; the centre is at the origin.
  const start = -Math.PI / 2 - Math.PI / nSides;
  const pts = Array.from({ length: nSides }, (_, i) => pt(Rr * Math.cos(start + (2 * Math.PI * i) / nSides), Rr * Math.sin(start + (2 * Math.PI * i) / nSides)));
  const ap = ss / (2 * Math.tan(Math.PI / nSides));
  const g = Rr * 0.12;
  const els: FigureElement[] = [
    { type: "polygon", points: pts, role: "shape", fill: 0.14 },
    { type: "segment", from: pt(0, 0), to: pt(0, -ap), role: "a", dashed: true },
    { type: "point", at: pt(0, 0), role: "a" },
    unknown === "s" ? letter("s", pt(0, -ap - g * 1.4)) : lenText(s, u, pt(0, -ap - g * 1.4)),
    unknown === "a" ? letter("a", pt(g * 0.5, -ap / 2), "start") : lenText(a, u, pt(g * 0.5, -ap / 2), "start"),
  ];
  return fit(els, "rpoly.alt", pts);
}

export const regularPolygonArea = defineExercise({
  id: "geometry.regular-polygon-area",
  topic: "geometry.polygon-areas",
  tags: ["area", "regular-polygon", "apothem", "perimeter"],
  curriculum: ["CO.MEN.7.PEM", "US.CCSS.7.G.B.6"],
  description:
    "The area of a regular polygon, A = perimeter × apothem ÷ 2, with the polygon drawn and the apothem marked; the apothem is the true one, rounded to tenths or hundredths. Level 0: pentagons, hexagons and octagons with a whole side; level 1: any regular polygon from 5 to 10 sides, sides with decimals; level 2: from the perimeter and the apothem; level 3: the apothem, from the area and the side; level 4: the side, from the area and the apothem. Wrong options forget to halve, use one side instead of the perimeter, or miscount the sides.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const u = rng.pick(["cm", "m"]);
    const nSides = level === 0 ? rng.pick([5, 6, 8]) : rng.int(5, 10);
    const s = level === 1 ? decimal(rng, 2, 15, 1) : R(rng.int(level === 0 ? 2 : 3, 40));
    const a = apothem(nSides, n(s), n(s) < 6 ? 2 : 1);
    if (a.num <= 0) return null;
    const P = mul(R(nSides), s);
    const A = div(mul(P, a), R(2));
    if (!tidy(4)(A)) return null;
    const base = { fmt: "dec" as const, minModelled: 2 };
    if (level <= 2) {
      const fromP = level === 2;
      return finish(rng, {
        ...base,
        figure: polygonFigure(nSides, s, a, u, fromP ? "s" : null),
        prompt: variant(rng, fromP ? "rpoly.from-perimeter" : "rpoly.area", 3, { n: nSides, P: dt(P), u }),
        params: { kind: fromP ? "from-perimeter" : level === 0 ? "area" : "area-decimal", n: nSides, s: decAscii(s), a: decAscii(a), ...(fromP && { P: decAscii(P) }) },
        answer: A,
        candidates: [cand(mul(P, a), "rpoly-no-half"), cand(div(mul(s, a), R(2)), "rpoly-side-not-perimeter"), cand(div(mul(mul(R(nSides - 1), s), a), R(2)), "rpoly-sides-miscounted"), cand(add(P, a), "rpoly-added")],
        fallbacks: nearScale(A),
        pick: { keep: tidy(5) },
        solution: [
          { message: { key: "rpoly.step.perimeter", params: { n: nSides } }, math: `P=${nSides}\\cdot ${dl(s)}=${dl(P)}` },
          { message: { key: "rpoly.step.area" }, math: `A=\\frac{${dl(P)}\\cdot ${dl(a)}}{2}=${dl(A)}` },
        ],
        hint: "hint.rpoly.area",
      });
    }
    if (level === 3) {
      return finish(rng, {
        ...base,
        figure: polygonFigure(nSides, s, a, u, "a"),
        prompt: variant(rng, "rpoly.find-apothem", 3, { n: nSides, A: dt(A), s: dt(s), u }),
        params: { kind: "find-apothem", n: nSides, s: decAscii(s), A: decAscii(A) },
        answer: a,
        candidates: [cand(div(A, P), "rpoly-no-half"), cand(div(mul(R(2), A), s), "rpoly-side-not-perimeter"), cand(div(mul(R(2), A), mul(R(nSides - 1), s)), "rpoly-sides-miscounted"), cand(div(P, mul(R(2), A)), "rpoly-inverted")],
        fallbacks: nearScale(a),
        pick: { keep: tidy(4) },
        solution: [
          { message: { key: "rpoly.step.perimeter", params: { n: nSides } }, math: `P=${nSides}\\cdot ${dl(s)}=${dl(P)}` },
          { message: { key: "rpoly.step.solve-apothem" }, math: `a=\\frac{2\\cdot ${dl(A)}}{${dl(P)}}=${dl(a)}` },
        ],
        hint: "hint.rpoly.find-apothem",
      });
    }
    return finish(rng, {
      ...base,
      figure: polygonFigure(nSides, s, a, u, "s"),
      prompt: variant(rng, "rpoly.find-side", 3, { n: nSides, A: dt(A), a: dt(a), u }),
      params: { kind: "find-side", n: nSides, a: decAscii(a), A: decAscii(A) },
      answer: s,
      candidates: [cand(div(mul(R(2), A), a), "rpoly-perimeter-not-side"), cand(div(A, mul(R(nSides), a)), "rpoly-no-half"), cand(div(mul(R(2), A), mul(R(nSides - 1), a)), "rpoly-sides-miscounted"), cand(div(mul(R(2), A), mul(R(nSides + 1), a)), "rpoly-sides-miscounted")],
      fallbacks: nearScale(s),
      pick: { keep: tidy(4) },
      solution: [
        { message: { key: "rpoly.step.solve-perimeter" }, math: `P=\\frac{2\\cdot ${dl(A)}}{${dl(a)}}=${dl(P)}` },
        { message: { key: "rpoly.step.side", params: { n: nSides } }, math: `s=\\frac{${dl(P)}}{${nSides}}=${dl(s)}` },
      ],
      hint: "hint.rpoly.find-side",
    });
  },
});

// ---------------------------------------------------------------------------------------------
// Prisms

/** A box in oblique perspective: front face, depth edges going up and right, hidden edges dashed. */
function boxFigure(l: Rational, w: Rational, h: Rational, u: string, open = false, hideH = false): FigureSpec {
  const [L, Wd, H] = [l, w, h].map(n) as [number, number, number];
  const dx = Wd * 0.55, dy = Wd * 0.4;
  const F = [pt(0, 0), pt(L, 0), pt(L, H), pt(0, H)];
  const B = F.map((p) => pt(p.x + dx, p.y + dy));
  const g = Math.max(L, H + dy) * 0.07;
  const seg = (a: Point, b: Point, dashed = false): FigureElement => ({ type: "segment", from: a, to: b, role: "shape", ...(dashed && { dashed: true }) });
  const els: FigureElement[] = [
    { type: "polygon", points: F, role: "shape", fill: 0.14 },
    { type: "polygon", points: [F[1]!, B[1]!, B[2]!, F[2]!], role: "shape", fill: 0.08 },
    { type: "polygon", points: [F[3]!, F[2]!, B[2]!, B[3]!], role: "shape", fill: open ? 0.02 : 0.08 },
    seg(F[0]!, B[0]!, true),
    seg(B[0]!, B[1]!, true),
    seg(B[0]!, B[3]!, true),
    lenText(l, u, pt(L / 2, -g * 1.3)),
    hideH ? letter("h", pt(-g, H / 2), "end") : lenText(h, u, pt(-g, H / 2), "end"),
    lenText(w, u, pt(L + dx / 2 + g * 0.6, dy / 2 - g * 0.3), "start"),
  ];
  return fit(els, open ? "prism.alt-open" : "prism.alt", [...F, ...B]);
}

export const prismVolume = defineExercise({
  id: "geometry.prism-volume",
  topic: "geometry.solids",
  tags: ["volume", "prism", "cube", "solids"],
  curriculum: ["CO.MEN.6.PEM", "CO.MEN.7.PEM", "US.CCSS.6.G.A.2", "US.CCSS.7.G.B.6"],
  description:
    "The volume of prisms, V = area of the base × height. Level 0: a box (rectangular prism) or a cube with whole measures, drawn; level 1: boxes with decimal measures; level 2: a triangular prism from the base and height of its triangle and its length; level 3: a missing measure of a box from its volume, or the edge of a cube from its volume; level 4: a box with a smaller box cut out (hollow), or an L-shaped prism from its base and height. Wrong options add the measures, give the surface area, forget the ½ of the triangle, or divide by the wrong number.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const u = rng.pick(["cm", "m"]);
    const W = (lo: number, hi: number) => R(rng.int(lo, hi));
    if (level <= 1) {
      const cube = level === 0 && rng.chance(0.3);
      const [l, w, h] = cube ? Array(3).fill(W(2, 15)) : level === 0 ? [W(2, 20), W(2, 15), W(2, 15)] : [decimal(rng, 1, 12, 1), decimal(rng, 1, 9, rng.int(0, 1)), decimal(rng, 1, 9, 1)];
      const V = mul(mul(l!, w!), h!);
      if (!tidy(3)(V)) return null;
      const S = mul(R(2), add(add(mul(l!, w!), mul(l!, h!)), mul(w!, h!)));
      return finish(rng, {
        prompt: variant(rng, cube ? "pvol.cube" : "pvol.box", 3, { u, l: dt(l!) }),
        figure: boxFigure(l!, w!, h!, u),
        params: { kind: cube ? "cube" : level === 0 ? "box" : "box-decimal", l: decAscii(l!), w: decAscii(w!), h: decAscii(h!) },
        answer: V,
        fmt: "dec",
        candidates: [cand(add(add(l!, w!), h!), "pvol-added"), cand(S, "pvol-surface"), cand(mul(l!, w!), "pvol-base-only"), cand(mul(R(3), l!), "pvol-cube-times-3")],
        fallbacks: nearScale(V),
        pick: { keep: tidy(4) },
        solution: [{ message: { key: "pvol.step.box" }, math: `V=${dl(l!)}\\cdot ${dl(w!)}\\cdot ${dl(h!)}=${dl(V)}` }],
        hint: "hint.pvol.box",
        minModelled: 2,
      });
    }
    if (level === 2) {
      const b = W(2, 16), th = W(2, 14), L = W(3, 25);
      const base = div(mul(b, th), R(2));
      const V = mul(base, L);
      return finish(rng, {
        prompt: variant(rng, "pvol.triangular", 3, { u, b: dt(b), th: dt(th), L: dt(L) }),
        params: { kind: "triangular", b: decAscii(b), th: decAscii(th), L: decAscii(L) },
        answer: V,
        fmt: "dec",
        candidates: [cand(mul(mul(b, th), L), "pvol-triangle-no-half"), cand(add(add(b, th), L), "pvol-added"), cand(base, "pvol-base-only"), cand(div(mul(b, L), R(2)), "pvol-wrong-height")],
        fallbacks: nearScale(V),
        pick: { keep: tidy(3) },
        solution: [
          { message: { key: "pvol.step.triangle-base" }, math: `\\frac{${dl(b)}\\cdot ${dl(th)}}{2}=${dl(base)}` },
          { message: { key: "pvol.step.times-length" }, math: `${dl(base)}\\cdot ${dl(L)}=${dl(V)}` },
        ],
        hint: "hint.pvol.triangular",
        minModelled: 2,
      });
    }
    if (level === 3) {
      if (rng.chance(0.35)) {
        const e = rng.int(2, 15);
        const V = R(e ** 3);
        return finish(rng, {
          prompt: variant(rng, "pvol.cube-edge", 3, { u, V: V.num }),
          params: { kind: "cube-edge", V: V.num },
          answer: R(e),
          fmt: "dec",
          candidates: [cand(div(V, R(3)), "pvol-divided-by-3"), cand(div(V, R(6)), "pvol-surface"), cand(R(e * e), "pvol-square-root")],
          fallbacks: nearScale(R(e)),
          pick: { keep: tidy(3) },
          solution: [{ message: { key: "pvol.step.cube-root", params: { e } }, math: `${e}\\cdot ${e}\\cdot ${e}=${V.num}` }],
          hint: "hint.pvol.cube-edge",
          minModelled: 2,
        });
      }
      const l = W(2, 20), w = W(2, 15), h = R(rng.int(2, 30), rng.pick([1, 2]));
      const V = mul(mul(l, w), h);
      if (!tidy(1)(h) || eq(h, l) || eq(h, w)) return null;
      return finish(rng, {
        prompt: variant(rng, "pvol.missing", 3, { u, V: dt(V), l: dt(l), w: dt(w) }),
        figure: boxFigure(l, w, h, u, false, true),
        params: { kind: "missing-height", V: decAscii(V), l: decAscii(l), w: decAscii(w) },
        answer: h,
        fmt: "dec",
        candidates: [cand(sub(V, mul(l, w)), "pvol-subtracted"), cand(div(V, add(l, w)), "pvol-added"), cand(div(V, l), "pvol-divided-once"), cand(mul(mul(V, l), w), "pvol-multiplied")],
        fallbacks: nearScale(h),
        pick: { keep: tidy(3) },
        solution: [
          { message: { key: "pvol.step.base-area" }, math: `${dl(l)}\\cdot ${dl(w)}=${dl(mul(l, w))}` },
          { message: { key: "pvol.step.divide" }, math: `h=${dl(V)}\\div ${dl(mul(l, w))}=${dl(h)}` },
        ],
        hint: "hint.pvol.missing",
        minModelled: 2,
      });
    }
    if (rng.chance(0.5)) {
      // A hollow box: outer measures minus an inner box.
      const L = W(6, 20), Wd = W(5, 15), H = W(4, 12);
      const l = W(2, n(L) - 2), w = W(2, n(Wd) - 2), h = W(2, n(H) - 1);
      const V = sub(mul(mul(L, Wd), H), mul(mul(l, w), h));
      return finish(rng, {
        prompt: variant(rng, "pvol.hollow", 3, { u, L: dt(L), W: dt(Wd), H: dt(H), l: dt(l), w: dt(w), h: dt(h) }),
        params: { kind: "hollow", L: decAscii(L), W: decAscii(Wd), H: decAscii(H), l: decAscii(l), w: decAscii(w), h: decAscii(h) },
        answer: V,
        fmt: "dec",
        candidates: [cand(mul(mul(L, Wd), H), "pvol-no-cut"), cand(add(mul(mul(L, Wd), H), mul(mul(l, w), h)), "pvol-added-cut"), cand(mul(mul(sub(L, l), sub(Wd, w)), sub(H, h)), "pvol-subtracted-measures")],
        fallbacks: nearScale(V),
        pick: { keep: tidy(3) },
        solution: [
          { message: { key: "pvol.step.outer" }, math: `${dl(L)}\\cdot ${dl(Wd)}\\cdot ${dl(H)}=${dl(mul(mul(L, Wd), H))}` },
          { message: { key: "pvol.step.inner" }, math: `${dl(l)}\\cdot ${dl(w)}\\cdot ${dl(h)}=${dl(mul(mul(l, w), h))}` },
          { message: { key: "pvol.step.difference" }, math: `${dl(mul(mul(L, Wd), H))}-${dl(mul(mul(l, w), h))}=${dl(V)}` },
        ],
        hint: "hint.pvol.hollow",
        minModelled: 2,
      });
    }
    // An L-shaped prism: the L-shaped base (drawn) times the height.
    const Wb = W(6, 16), Hb = W(6, 14), c = W(2, n(Wb) - 3), d = W(2, n(Hb) - 3), h = W(2, 12);
    const shape = lShape(Wb, Hb, c, d, u);
    const V = mul(shape.area, h);
    return finish(rng, {
      prompt: variant(rng, "pvol.l-prism", 3, { u, h: dt(h) }),
      figure: fit([{ type: "polygon", points: shape.pts, role: "shape", fill: 0.14 }, ...shape.labels], "prism.alt-base", shape.pts),
      params: { kind: "l-prism", W: decAscii(Wb), H: decAscii(Hb), c: decAscii(c), d: decAscii(d), h: decAscii(h) },
      answer: V,
      fmt: "dec",
      candidates: [cand(shape.area, "pvol-base-only"), cand(mul(mul(Wb, Hb), h), "pvol-no-cut"), cand(mul(add(mul(Wb, Hb), mul(c, d)), h), "pvol-added-cut")],
      fallbacks: nearScale(V),
      pick: { keep: tidy(3) },
      solution: [...shape.steps, { message: { key: "pvol.step.times-height" }, math: `${dl(shape.area)}\\cdot ${dl(h)}=${dl(V)}` }],
      hint: "hint.pvol.l-prism",
      minModelled: 2,
    });
  },
});

/** Right-triangle bases with whole sides. */
const TRIPLES: [number, number, number][] = [
  [3, 4, 5],
  [6, 8, 10],
  [5, 12, 13],
  [9, 12, 15],
  [8, 15, 17],
  [12, 16, 20],
  [7, 24, 25],
  [10, 24, 26],
  [15, 20, 25],
  [20, 21, 29],
  [12, 35, 37],
  [15, 36, 39],
];

export const prismSurface = defineExercise({
  id: "geometry.prism-surface",
  topic: "geometry.solids",
  tags: ["surface-area", "prism", "cube", "nets", "solids"],
  curriculum: ["CO.MEN.7.PEM", "US.CCSS.6.G.A.4", "US.CCSS.7.G.B.6"],
  description:
    "The surface area of prisms, adding the areas of the faces (as on the net). Level 0: a cube (6 equal squares); level 1: a box (three pairs of equal rectangles), drawn; level 2: the lateral area of a box (four side faces), or a box with decimal measures; level 3: an open box with no lid (five faces); level 4: a triangular prism whose base is a right triangle with whole sides. Wrong options count only three faces, give the volume, count the lid, or forget the ½ of the triangles.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    const u = rng.pick(["cm", "m"]);
    const W = (lo: number, hi: number) => R(rng.int(lo, hi));
    if (level === 0) {
      const a = rng.chance(0.4) ? decimal(rng, 1, 12, 1) : W(2, 40);
      const S = mul(R(6), mul(a, a));
      return finish(rng, {
        prompt: variant(rng, "psurf.cube", 3, { u, a: dt(a) }),
        figure: boxFigure(a, a, a, u),
        params: { kind: "cube", a: decAscii(a) },
        answer: S,
        fmt: "dec",
        candidates: [cand(mul(mul(a, a), a), "psurf-volume"), cand(mul(R(4), mul(a, a)), "psurf-four-faces"), cand(mul(R(6), a), "psurf-not-squared"), cand(mul(mul(a, a), R(3)), "psurf-half")],
        fallbacks: nearScale(S),
        pick: { keep: tidy(3) },
        solution: [{ message: { key: "psurf.step.cube" }, math: `6\\cdot ${dl(a)}^2=6\\cdot ${dl(mul(a, a))}=${dl(S)}` }],
        hint: "hint.psurf.cube",
        minModelled: 2,
      });
    }
    if (level <= 3) {
      const decimals = level === 2 && rng.chance(0.5);
      const l = decimals ? decimal(rng, 2, 12, 1) : W(2, 20), w = decimals ? decimal(rng, 1, 9, 1) : W(2, 15), h = decimals ? R(rng.int(2, 9)) : W(2, 15);
      if (eq(l, w) && eq(w, h)) return null;
      const lw = mul(l, w), lh = mul(l, h), wh = mul(w, h);
      const total = mul(R(2), add(add(lw, lh), wh));
      const lateral = mul(R(2), add(lh, wh));
      const open = add(lw, lateral);
      const kind = level === 1 ? "box" : level === 3 ? "open-box" : decimals ? "box-decimal" : "lateral";
      const S = kind === "lateral" ? lateral : kind === "open-box" ? open : total;
      if (!tidy(3)(S)) return null;
      const wrong: Cand[] =
        kind === "lateral"
          ? [cand(total, "psurf-lateral-with-bases"), cand(add(lh, wh), "psurf-half"), cand(mul(mul(l, w), h), "psurf-volume"), cand(add(lateral, lw), "psurf-one-base")]
          : kind === "open-box"
            ? [cand(total, "psurf-counted-lid"), cand(lateral, "psurf-no-bottom"), cand(add(add(lw, lh), wh), "psurf-half"), cand(mul(mul(l, w), h), "psurf-volume")]
            : [cand(add(add(lw, lh), wh), "psurf-half"), cand(mul(mul(l, w), h), "psurf-volume"), cand(lateral, "psurf-no-bases"), cand(mul(R(6), lw), "psurf-six-equal")];
      const steps: SolutionStep[] = [{ message: { key: "psurf.step.faces" }, math: `${dl(l)}\\cdot ${dl(w)}=${dl(lw)},\\quad ${dl(l)}\\cdot ${dl(h)}=${dl(lh)},\\quad ${dl(w)}\\cdot ${dl(h)}=${dl(wh)}` }];
      if (kind === "lateral") steps.push({ message: { key: "psurf.step.lateral" }, math: `2\\cdot ${dl(lh)}+2\\cdot ${dl(wh)}=${dl(S)}` });
      else if (kind === "open-box") steps.push({ message: { key: "psurf.step.open" }, math: `${dl(lw)}+2\\cdot ${dl(lh)}+2\\cdot ${dl(wh)}=${dl(S)}` });
      else steps.push({ message: { key: "psurf.step.total" }, math: `2\\cdot(${dl(lw)}+${dl(lh)}+${dl(wh)})=${dl(S)}` });
      return finish(rng, {
        prompt: variant(rng, `psurf.${kind === "box-decimal" ? "box" : kind}`, 3, { u }),
        figure: boxFigure(l, w, h, u, kind === "open-box"),
        params: { kind, l: decAscii(l), w: decAscii(w), h: decAscii(h) },
        answer: S,
        fmt: "dec",
        candidates: wrong,
        fallbacks: nearScale(S),
        pick: { keep: tidy(3) },
        solution: steps,
        hint: `hint.psurf.${kind === "box-decimal" ? "box" : kind}`,
        minModelled: 2,
      });
    }
    const [a, b, c] = rng.pick(TRIPLES).map((x) => R(x)) as [Rational, Rational, Rational];
    const L = W(3, 30);
    const tri = div(mul(a, b), R(2));
    const lateral = mul(add(add(a, b), c), L);
    const S = add(mul(R(2), tri), lateral);
    return finish(rng, {
      prompt: variant(rng, "psurf.triangular", 3, { u, a: dt(a), b: dt(b), c: dt(c), L: dt(L) }),
      params: { kind: "triangular", a: decAscii(a), b: decAscii(b), c: decAscii(c), L: decAscii(L) },
      answer: S,
      fmt: "dec",
      candidates: [cand(add(mul(R(2), mul(a, b)), lateral), "psurf-triangle-no-half"), cand(lateral, "psurf-no-bases"), cand(mul(tri, L), "psurf-volume"), cand(add(tri, lateral), "psurf-one-base"), cand(add(mul(R(2), tri), mul(add(a, b), L)), "psurf-missing-face")],
      fallbacks: nearScale(S),
      pick: { keep: tidy(3) },
      solution: [
        { message: { key: "psurf.step.triangles" }, math: `2\\cdot\\frac{${dl(a)}\\cdot ${dl(b)}}{2}=${dl(mul(R(2), tri))}` },
        { message: { key: "psurf.step.rectangles" }, math: `(${dl(a)}+${dl(b)}+${dl(c)})\\cdot ${dl(L)}=${dl(lateral)}` },
        { message: { key: "psurf.step.sum" }, math: `${dl(mul(R(2), tri))}+${dl(lateral)}=${dl(S)}` },
      ],
      hint: "hint.psurf.triangular",
      minModelled: 2,
    });
  },
});

export const geometryExtra = [compositeArea, regularPolygonArea, prismVolume, prismSurface];
