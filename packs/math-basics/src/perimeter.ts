/**
 * Perimeter of polygons (grades 6-7), read from a figure drawn to scale: rectangles, right triangles, regular
 * polygons and L-shaped figures with right angles. Each labelled side shows its length (a translatable text, so the
 * decimal comma follows the reader); the oracle measures the drawn sides and scales them by the labels.
 */
import { defineExercise, OPEN_FIRST } from "@exammaker/core";
import type { FigureElement, FigureSpec, MessageRef, Rational, Rng, SolutionStep } from "@exammaker/core";
import { type Cand, R, cand, decLatex, decText, finish, variant } from "@exammaker/kit-math/kit";

type XY = [number, number];
const r2 = (v: number) => Math.round(v * 100) / 100;
/** A length as an exact rational (lengths have at most two decimals). */
const Q = (x: number): Rational => R(Math.round(x * 100), 100);
const tex = (x: number) => decLatex(Q(x))!;

/** A side's label, outside the polygon (the points go counterclockwise), at the middle of side a-b. */
function sideLabel(a: XY, b: XY, text: string, message?: MessageRef): FigureElement {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  const nx = dy / len, ny = -dx / len;
  const at = { x: r2((a[0] + b[0]) / 2 + nx * 0.45), y: r2((a[1] + b[1]) / 2 + ny * 0.45) };
  const anchor = nx > 0.5 ? "start" : nx < -0.5 ? "end" : "middle";
  return { type: "text", at: { x: at.x, y: r2(at.y + (ny < -0.5 ? -0.25 : ny > 0.5 ? 0.1 : 0)) }, text, ...(message && { message }), role: "label", size: 13, bold: false, anchor };
}

const lenText = (x: number, u: string) => `${decText(Q(x))} ${u}`;
const lenLabel = (a: XY, b: XY, x: number, u = "cm") => sideLabel(a, b, lenText(x, u), { key: "fig.len", params: { x, u } });

/** Short marks across the middle of every side: the sides are equal. */
function equalMarks(pts: XY[]): FigureElement[] {
  return pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length]!;
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = (dy / len) * 0.22, ny = (-dx / len) * 0.22;
    return { type: "segment", from: { x: r2(mx - nx), y: r2(my - ny) }, to: { x: r2(mx + nx), y: r2(my + ny) }, role: "shape" };
  });
}

/** Scale the points so the figure is about 8 units across, and frame it. */
function figure(pts: XY[], labels: (s: XY[]) => FigureElement[], marks = false): FigureSpec {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const k = 8 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const s = pts.map(([x, y]): XY => [r2((x - Math.min(...xs)) * k), r2((y - Math.min(...ys)) * k)]);
  const w = Math.max(...s.map((p) => p[0])), h = Math.max(...s.map((p) => p[1]));
  return {
    kind: "plain",
    viewport: { xMin: -2.6, xMax: r2(w + 2.6), yMin: -1.4, yMax: r2(h + 1.2) },
    gridStep: 1,
    alt: { key: "perim.alt" },
    elements: [{ type: "polygon", points: s.map(([x, y]) => ({ x, y })), role: "shape" }, ...(marks ? equalMarks(s) : []), ...labels(s)],
  };
}

const regularPoints = (n: number, side: number): XY[] => {
  const r = side / (2 * Math.sin(Math.PI / n));
  const rot = -Math.PI / 2 - Math.PI / n;
  return Array.from({ length: n }, (_, i): XY => [r * Math.cos(rot + (2 * Math.PI * i) / n), r * Math.sin(rot + (2 * Math.PI * i) / n)]);
};

const TRIPLES: [number, number, number][] = [
  [3, 4, 5],
  [6, 8, 10],
  [5, 12, 13],
  [8, 6, 10],
  [4, 3, 5],
  [12, 5, 13],
];

interface Shape {
  kind: string;
  fig: FigureSpec;
  answer: number;
  cands: Cand[];
  steps: SolutionStep[];
  prompt: MessageRef;
  params: Record<string, unknown>;
}

const sum = (xs: number[]) => r2(xs.reduce((a, b) => a + b, 0));
const plus = (xs: number[]) => xs.map(tex).join("+");

function rectangle(rng: Rng, w: number, h: number): Shape {
  const pts: XY[] = [[0, 0], [w, 0], [w, h], [0, h]];
  const P = r2(2 * (w + h));
  return {
    kind: "rectangle",
    fig: figure(pts, (s) => [lenLabel(s[0]!, s[1]!, w), lenLabel(s[1]!, s[2]!, h)]),
    answer: P,
    cands: [cand(Q(w * h), "perim-area"), cand(Q(w + h), "perim-half"), cand(Q(2 * w + h), "perim-missed-side")],
    steps: [{ message: { key: "perim.step.rect" }, math: `2\\times(${tex(w)}+${tex(h)})=${tex(P)}` }],
    prompt: variant(rng, "perim.find", 3),
    params: { kind: "rectangle", sides: [w, h] },
  };
}

function triangle(rng: Rng, k: number): Shape {
  const [a, b, c] = rng.pick(TRIPLES).map((x) => r2(x * k)) as [number, number, number];
  const pts: XY[] = [[0, 0], [a, 0], [0, b]];
  const P = sum([a, b, c]);
  return {
    kind: "triangle",
    fig: figure(pts, (s) => [lenLabel(s[0]!, s[1]!, a), lenLabel(s[1]!, s[2]!, c), lenLabel(s[2]!, s[0]!, b)]),
    answer: P,
    cands: [cand(Q((a * b) / 2), "perim-area"), cand(Q(a + b), "perim-missed-side"), cand(Q(b + c), "perim-missed-side")],
    steps: [{ message: { key: "perim.step.sum" }, math: `${plus([a, b, c])}=${tex(P)}` }],
    prompt: variant(rng, "perim.find", 3),
    params: { kind: "triangle", sides: [a, b, c] },
  };
}

function regular(rng: Rng, n: number, side: number): Shape {
  const P = r2(n * side);
  return {
    kind: "regular",
    fig: figure(regularPoints(n, side), (s) => [lenLabel(s[0]!, s[1]!, side)], true),
    answer: P,
    cands: [cand(Q(side + n), "perim-added-count"), cand(Q((n - 1) * side), "perim-missed-side"), cand(Q(side), "perim-labelled-only"), cand(Q(4 * side), "perim-four-sides")],
    steps: [{ message: { key: "perim.step.regular", params: { n } }, math: `${n}\\times ${tex(side)}=${tex(P)}` }],
    prompt: variant(rng, "perim.regular", 3),
    params: { kind: "regular", n, side },
  };
}

/** An L: a W × H rectangle without its upper right w × h corner. */
const lPoints = (W: number, H: number, w: number, h: number): XY[] => [[0, 0], [W, 0], [W, H - h], [W - w, H - h], [W - w, H], [0, H]];

function lShape(rng: Rng, W: number, H: number, w: number, h: number, missing: boolean): Shape {
  const sides = [W, H - h, w, h, W - w, H];
  const P = r2(2 * (W + H));
  const shown = missing ? [0, 1, 4, 5] : [0, 1, 2, 3, 4, 5];
  const labelled = sum(shown.map((i) => sides[i]!));
  return {
    kind: missing ? "l-missing" : "l-shape",
    fig: figure(lPoints(W, H, w, h), (s) => shown.map((i) => lenLabel(s[i]!, s[(i + 1) % 6]!, sides[i]!))),
    answer: P,
    cands: [cand(Q(W * H - w * h), "perim-area"), cand(Q(labelled), "perim-labelled-only"), cand(Q(W + H), "perim-half"), cand(Q(P - w), "perim-missed-side")],
    steps: missing
      ? [
          { message: { key: "perim.step.missing" }, math: `${tex(W)}-${tex(W - w)}=${tex(w)},\\quad ${tex(H)}-${tex(H - h)}=${tex(h)}` },
          { message: { key: "perim.step.sum" }, math: `${plus(sides)}=${tex(P)}` },
        ]
      : [{ message: { key: "perim.step.sum" }, math: `${plus(sides)}=${tex(P)}` }],
    prompt: variant(rng, missing ? "perim.missing" : "perim.find", 3),
    params: { kind: missing ? "l-missing" : "l-shape", W, H, w, h },
  };
}

function lDraw(rng: Rng, lo: number, hi: number, unit: number): [number, number, number, number] | null {
  const W = rng.int(lo, hi) * unit, H = rng.int(lo, hi) * unit;
  const w = rng.int(1, Math.round(W / unit) - 2) * unit, h = rng.int(1, Math.round(H / unit) - 2) * unit;
  if (w <= 0 || h <= 0 || w >= W - unit || h >= H - unit) return null;
  // Every side at least a fifth of the longer dimension, so each label sits clearly by its own side.
  if (Math.min(W - w, H - h, w, h) < Math.max(W, H) / 5) return null;
  return [r2(W), r2(H), r2(w), r2(h)];
}

function inverseRectangle(rng: Rng): Shape {
  const w = rng.int(3, 18), x = rng.int(6, 36) / 2;
  if (w === x || Math.max(w, x) / Math.min(w, x) > 3) return inverseRectangle(rng);
  const P = r2(2 * (w + x));
  const pts: XY[] = [[0, 0], [w, 0], [w, x], [0, x]];
  return {
    kind: "rect-inverse",
    fig: figure(pts, (s) => [lenLabel(s[0]!, s[1]!, w), sideLabel(s[1]!, s[2]!, "x")]),
    answer: x,
    cands: [cand(Q(P - w), "perim-subtract-once"), cand(Q(P / 2), "perim-half"), cand(Q((P - w) / 2), "perim-one-width"), cand(Q(P - 2 * w), "perim-not-halved")],
    steps: [{ message: { key: "perim.step.inverse" }, math: `2x=${tex(P)}-2\\times ${w}=${tex(P - 2 * w)},\\quad x=${tex(x)}` }],
    prompt: variant(rng, "perim.inverse.rect", 3, { P }),
    params: { kind: "rect-inverse", P, w },
  };
}

function inverseRegular(rng: Rng): Shape | null {
  const n = rng.pick([3, 4, 5, 6, 8]);
  const side = rng.int(11, 99) / 10;
  if (Number.isInteger(side)) return null;
  const P = r2(n * side);
  if (!Number.isInteger(P * 10)) return null;
  return {
    kind: "regular-inverse",
    fig: figure(regularPoints(n, side), (s) => [sideLabel(s[0]!, s[1]!, "x")], true),
    answer: side,
    cands: [cand(Q(P * n), "perim-multiplied"), cand(Q(P / (n - 1)), "perim-missed-side"), cand(Q(P - n), "perim-subtracted"), cand(Q(P / 4), "perim-four-sides")],
    steps: [{ message: { key: "perim.step.divide", params: { n } }, math: `${tex(P)}\\div ${n}=${tex(side)}` }],
    prompt: variant(rng, "perim.inverse.regular", 3, { P, n }),
    params: { kind: "regular-inverse", P, n },
  };
}

/** A rectangle or triangle with one side given in meters; the perimeter is asked in centimeters. */
function mixedUnits(rng: Rng): Shape {
  const tri = rng.chance(0.5);
  const m = rng.int(4, 9);
  const sides = tri ? rng.pick(TRIPLES).map((x) => x * m) : [rng.int(12, 95), rng.int(12, 95)];
  const inM = rng.int(0, sides.length - 1);
  const shown = (i: number) => (i === inM ? lenText(sides[i]! / 100, "m") : lenText(sides[i]!, "cm"));
  const label = (a: XY, b: XY, i: number) => (i === inM ? lenLabel(a, b, sides[i]! / 100, "m") : lenLabel(a, b, sides[i]!));
  const all = tri ? sides : [sides[0]!, sides[1]!, sides[0]!, sides[1]!];
  const P = sum(all);
  const times = tri ? 1 : 2;
  const wrongUnits = r2(P - times * sides[inM]! + (times * sides[inM]!) / 100);
  const pts: XY[] = tri ? [[0, 0], [sides[0]!, 0], [0, sides[1]!]] : [[0, 0], [sides[0]!, 0], [sides[0]!, sides[1]!], [0, sides[1]!]];
  const fig = tri
    ? figure(pts, (s) => [label(s[0]!, s[1]!, 0), label(s[1]!, s[2]!, 2), label(s[2]!, s[0]!, 1)])
    : figure(pts, (s) => [label(s[0]!, s[1]!, 0), label(s[1]!, s[2]!, 1)]);
  return {
    kind: "mixed-units",
    fig,
    answer: P,
    cands: [cand(Q(wrongUnits), "perim-units"), cand(Q(sides[0]! + sides[1]!), tri ? "perim-missed-side" : "perim-half"), cand(Q(P / 100), "perim-in-meters")],
    steps: [
      { message: { key: "perim.step.convert" }, math: `${tex(sides[inM]! / 100)}\\,\\text{m}=${sides[inM]}\\,\\text{cm}` },
      { message: { key: tri ? "perim.step.sum" : "perim.step.rect" }, math: tri ? `${plus(sides)}=${tex(P)}` : `2\\times(${sides[0]}+${sides[1]})=${tex(P)}` },
    ],
    prompt: variant(rng, "perim.units", 3),
    params: { kind: "mixed-units", sides: sides.map((_, i) => shown(i)) },
  };
}

export const polygonPerimeter = defineExercise({
  id: "geometry.polygon-perimeter",
  topic: "geometry.measures",
  tags: ["geometry", "perimeter", "polygons", "figure"],
  curriculum: ["CO.MEN.6.PEM", "US.CCSS.3.MD.D.8", "US.CCSS.6.G.A.1"],
  description:
    "The perimeter of a polygon drawn to scale, with the length of each labelled side. Level 0: rectangles (two sides labelled) and right triangles, whole centimeters; level 1: regular polygons (one side labelled, equal sides marked) and L-shapes with every side labelled; level 2: the same with lengths in tenths; level 3: L-shapes with two sides left out (worked out from the others), or the missing side of a rectangle from its perimeter, in whole or half centimeters; level 4: one side given in meters, or the side of a regular polygon from its perimeter (a decimal). Wrong options give the area, add only the labelled sides or half of them, miss a side, or forget to convert meters.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let s: Shape | null = null;
    if (level === 0) s = rng.chance(0.5) ? rectangle(rng, rng.int(2, 15), rng.int(2, 15)) : triangle(rng, rng.int(1, 3));
    else if (level === 1 || level === 2) {
      const unit = level === 1 ? 1 : 0.1;
      const k = rng.int(0, 2);
      if (k === 0) s = regular(rng, rng.pick([3, 4, 5, 6, 8]), level === 1 ? rng.int(2, 15) : rng.int(11, 99) / 10);
      else if (k === 1 && level === 2) s = rng.chance(0.5) ? rectangle(rng, rng.int(11, 99) / 10, rng.int(11, 99) / 10) : triangle(rng, rng.int(11, 29) / 10);
      else {
        const d = lDraw(rng, level === 1 ? 4 : 30, level === 1 ? 14 : 120, unit);
        if (d) s = lShape(rng, ...d, false);
      }
    } else if (level === 3) {
      if (rng.chance(0.6)) {
        const d = rng.chance(0.5) ? lDraw(rng, 4, 20, 1) : lDraw(rng, 8, 40, 0.5);
        if (d) s = lShape(rng, ...d, true);
      } else s = inverseRectangle(rng);
    } else s = rng.chance(0.5) ? mixedUnits(rng) : inverseRegular(rng);
    if (!s) return null;
    if (s.kind === "rectangle" && (s.params.sides as number[])[0] === (s.params.sides as number[])[1]) return null;
    return finish(rng, {
      prompt: s.prompt,
      figure: s.fig,
      params: s.params,
      answer: Q(s.answer),
      fmt: "dec",
      form: "decimal",
      candidates: s.cands,
      pick: { keep: (r) => r.num > 0 && decText(r) !== null && (decText(r)!.split(".")[1]?.length ?? 0) <= 2 },
      solution: s.steps,
      hint: "hint.perim",
      minModelled: 2,
    });
  },
});
