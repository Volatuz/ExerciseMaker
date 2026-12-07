/**
 * Isometries on the coordinate plane (grades 6-7): reflections, translations and rotations of points and triangles
 * with integer coordinates. The answer is the image of one vertex (or, for a translation, the vector), typed as
 * two fields or chosen as "(x, y)". Wrong options come from the typical mistakes of each transformation.
 */
import { defineExercise, OPEN_FIRST } from "@exammaker/core";
import type { FigureElement, SolutionStep } from "@exammaker/core";
import { type Wrong, type XY, P, VERTICES, add, labelledShape, lineText, plane, pointBody, ptTex, sub, triangle } from "@exammaker/kit-math/plane";

const prime = (name: string) => `${name}′`;

// ---------------------------------------------------------------------------------------------
// geometry.reflection

/** A mirror line: an axis-parallel line x = k or y = k, or a diagonal y = x (k = 1) or y = −x (k = −1). */
interface Mirror {
  axis: "x" | "y" | "diag";
  k: number;
}

/** Image of p in the mirror. For axis "x" the mirror is the vertical line x = k (the y-axis when k = 0). */
export function reflect(p: XY, m: Mirror): XY {
  if (m.axis === "x") return [2 * m.k - p[0], p[1]];
  if (m.axis === "y") return [p[0], 2 * m.k - p[1]];
  return m.k === 1 ? [p[1], p[0]] : [-p[1], -p[0]];
}

const mirrorElement = (m: Mirror, range: number): FigureElement => {
  const through: [XY, XY] = m.axis === "x" ? [[m.k, -range], [m.k, range]] : m.axis === "y" ? [[-range, m.k], [range, m.k]] : [[-range, -range * m.k], [range, range * m.k]];
  return { type: "line", through: [P(through[0]), P(through[1])], role: "mirror", dashed: true };
};

/** How the mirror is named in a prompt: an axis by name, any other line by its equation. */
const mirrorParams = (m: Mirror) =>
  m.axis === "diag" ? { mirror: "line", line: m.k === 1 ? "y = x" : "y = −x" } : m.k === 0 ? { mirror: m.axis === "x" ? "yaxis" : "xaxis", line: "" } : { mirror: "line", line: lineText(m.axis, m.k) };

const mirrorTex = (m: Mirror) => (m.axis === "diag" ? (m.k === 1 ? "y=x" : "y=-x") : `${m.axis}=${m.k}`);

export const reflection = defineExercise({
  id: "geometry.reflection",
  topic: "geometry.transformations",
  tags: ["reflection", "symmetry", "transformations", "coordinate-plane", "figure"],
  curriculum: ["CO.MEN.6.PEV", "CO.MEN.7.PEV", "US.CCSS.6.NS.C.6.B", "US.CCSS.8.G.A.3"],
  description:
    "Coordinates of the image of a point after a reflection. Level 0: a point in the first quadrant reflected in the x- or y-axis; level 1: a vertex of a triangle anywhere, reflected in an axis; level 2: in a line x = k or y = k; level 3: in the line y = x or y = −x; level 4: two reflections in a row, in a vertical and then a horizontal line. Wrong options reflect in the other axis, change both signs, swap the coordinates, or do not double the distance to the mirror.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level, format }) {
    const range = level >= 2 ? 10 : 7;
    let mirrors: Mirror[];
    let shape: XY[] | null;
    let kind: string;
    if (level === 0) {
      kind = "axis-point";
      mirrors = [{ axis: rng.chance(0.5) ? "x" : "y", k: 0 }];
      shape = [[rng.int(1, 6), rng.int(1, 6)]];
    } else if (level === 1) {
      kind = "axis-shape";
      const m: Mirror = { axis: rng.chance(0.5) ? "x" : "y", k: 0 };
      mirrors = [m];
      // Keep the triangle off the mirror, on one side of it.
      const side = rng.sign();
      shape = triangle(rng, -6, 6, (p) => side * p[m.axis === "x" ? 0 : 1] >= 1);
    } else if (level === 2) {
      kind = "line";
      const m: Mirror = { axis: rng.chance(0.5) ? "x" : "y", k: rng.int(1, 4) * rng.sign() };
      mirrors = [m];
      const side = rng.sign();
      const c = m.axis === "x" ? 0 : 1;
      shape = triangle(rng, -8, 8, (p) => side * (p[c] - m.k) >= 1 && Math.abs(2 * m.k - p[c]) <= 9);
    } else if (level === 3) {
      kind = "diagonal";
      const m: Mirror = { axis: "diag", k: rng.sign() };
      mirrors = [m];
      const side = rng.sign();
      shape = triangle(rng, -7, 7, (p) => side * (p[1] - m.k * p[0]) >= 1);
    } else {
      kind = "double";
      const v: Mirror = { axis: "x", k: rng.int(-3, 3) }, h: Mirror = { axis: "y", k: rng.int(-3, 3) };
      if (v.k === 0 && h.k === 0) return null;
      mirrors = rng.chance(0.5) ? [v, h] : [h, v];
      shape = triangle(rng, -7, 7, (p) => p[0] !== v.k && p[1] !== h.k && Math.abs(2 * v.k - p[0]) <= 9 && Math.abs(2 * h.k - p[1]) <= 9);
    }
    if (!shape) return null;
    const single = shape.length === 1;
    const names = single ? ["P"] : VERTICES;
    const i = rng.int(0, shape.length - 1);
    const name = names[i]!;
    const p = shape[i]!;
    const answer = mirrors.reduce(reflect, p);
    const m = mirrors[0]!;

    const wrong: Wrong[] = [];
    if (level <= 1) {
      wrong.push({ p: reflect(p, { axis: m.axis === "x" ? "y" : "x", k: 0 }), errorType: "refl-wrong-axis" }, { p: [-p[0], -p[1]], errorType: "refl-both-signs" }, { p: [p[1], p[0]], errorType: "refl-swapped" });
      if (level === 0) wrong.push({ p: [answer[0] + (m.axis === "x" ? 1 : 0), answer[1] + (m.axis === "y" ? 1 : 0)], errorType: "refl-miscount" });
      else wrong.push({ p: [-p[1], -p[0]], errorType: "refl-swapped" });
    } else if (level === 2) {
      const c = m.axis === "x" ? 0 : 1;
      const notDoubled: XY = [...p];
      notDoubled[c] = m.k - p[c]!;
      wrong.push(
        { p: reflect(p, { axis: m.axis, k: 0 }), errorType: "refl-across-axis" },
        { p: notDoubled, errorType: "refl-not-doubled" },
        { p: reflect(p, { axis: m.axis === "x" ? "y" : "x", k: m.k }), errorType: "refl-wrong-axis" },
        { p: [answer[0] + (c === 0 ? 1 : 0), answer[1] + (c === 1 ? 1 : 0)], errorType: "refl-miscount" },
      );
    } else if (level === 3) {
      wrong.push(
        { p: reflect(p, { axis: "diag", k: -m.k }), errorType: "refl-other-diagonal" },
        { p: [-p[0], -p[1]], errorType: "refl-both-signs" },
        { p: [-p[0], p[1]], errorType: "refl-wrong-axis" },
        { p: [p[0], -p[1]], errorType: "refl-wrong-axis" },
      );
    } else {
      const [m1, m2] = mirrors as [Mirror, Mirror];
      wrong.push(
        { p: reflect(p, m1), errorType: "refl-only-one" },
        { p: reflect(p, m2), errorType: "refl-only-one" },
        { p: [-p[0], -p[1]], errorType: "refl-across-axes" },
        // k − coordinate instead of 2k − coordinate, in both lines.
        { p: mirrors.reduce((q, mm): XY => (mm.axis === "x" ? [mm.k - q[0], q[1]] : [q[0], mm.k - q[1]]), p), errorType: "refl-not-doubled" },
      );
    }

    const elements: FigureElement[] = [...mirrors.map((mm) => mirrorElement(mm, range)), ...(single ? [{ type: "point", at: P(p), label: name, role: "a" } as FigureElement] : labelledShape(shape, names))];
    const what = single ? "point" : "shape";
    const mp = mirrorParams(m);
    const steps: SolutionStep[] = mirrors.map((mm, k) => {
      const before = mirrors.slice(0, k).reduce(reflect, p), after = reflect(before, mm);
      const rule = mm.axis === "diag" ? (mm.k === 1 ? "diag" : "antidiag") : mm.k === 0 ? `axis-${mm.axis}` : `line-${mm.axis}`;
      return { message: { key: `refl.step.${rule}`, params: { k: mm.k } }, math: `${ptTex(before)}\\;\\to\\;${ptTex(after)}` };
    });
    return pointBody(rng, format, {
      prompt:
        level === 4
          ? { key: `refl.double.${rng.int(1, 3)}`, params: { name, image: `${name}″`, line1: lineText(mirrors[0]!.axis as "x" | "y", mirrors[0]!.k), line2: lineText(mirrors[1]!.axis as "x" | "y", mirrors[1]!.k) } }
          : { key: `refl.${what}.${rng.int(1, 3)}`, params: { name, image: prime(name), ...mp } },
      ...(level >= 2 && { math: mirrors.map(mirrorTex).join(",\\quad ") }),
      figure: plane(range, elements, { key: `refl.alt.${what}`, params: { name } }),
      params: { kind, point: p, mirrors: mirrors.map((mm) => [mm.axis, mm.k]) },
      answer,
      wrong: rng.shuffle(wrong),
      parts: ["coord.part.x", "coord.part.y"],
      solution: [...steps, { message: { key: "refl.step.answer", params: { image: level === 4 ? `${name}″` : prime(name) } }, math: `${level === 4 ? `${name}''` : `${name}'`}${ptTex(answer)}` }],
      hint: `hint.refl.${kind}`,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// geometry.translation

export const translation = defineExercise({
  id: "geometry.translation",
  topic: "geometry.transformations",
  tags: ["translation", "vectors", "transformations", "coordinate-plane", "figure"],
  curriculum: ["CO.MEN.6.PEV", "CO.MEN.7.PEV", "US.CCSS.8.G.A.3"],
  description:
    "Translations on the coordinate plane. Level 0: move a point a number of units right or left and up or down, staying in the first quadrant; level 1: translate a triangle by a vector (a, b) with negative components; level 2: the vector is drawn as an arrow on the grid; level 3: find the vector that takes a triangle to its image; level 4: two translations in a row, or find the original point from its image. Wrong options subtract instead of add, swap the components, apply only one component, or reverse the vector.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level, format }) {
    const range = 10;
    const nz = (lo: number, hi: number) => rng.int(lo, hi) * rng.sign();
    let kind: string;
    let shape: XY[] | null;
    let v: XY;
    let v2: XY | null = null;
    if (level === 0) {
      kind = "words";
      shape = [[rng.int(1, 7), rng.int(1, 7)]];
      v = [nz(1, 5), nz(1, 5)];
    } else {
      v = [nz(1, 6), nz(1, 6)];
      kind = level === 1 ? "vector" : level === 2 ? "arrow" : level === 3 ? "find-vector" : rng.chance(0.5) ? "two" : "inverse";
      if (kind === "two") {
        v = [nz(1, 5), nz(1, 5)];
        v2 = [nz(1, 5), nz(1, 5)];
        if (same2(add(v, v2), [0, 0]) || v[0] + v2[0] === 0 || v[1] + v2[1] === 0) return null;
      }
      if (level === 1 && v[0] > 0 && v[1] > 0) return null;
      const total = v2 ? add(v, v2) : v;
      shape = triangle(rng, -8, 8, (p) => Math.abs(p[0] + total[0]) <= 9 && Math.abs(p[1] + total[1]) <= 9);
    }
    if (!shape) return null;
    const single = shape.length === 1;
    const names = single ? ["P"] : VERTICES;
    const i = rng.int(0, shape.length - 1);
    const name = names[i]!;
    const p = shape[i]!;
    const total = v2 ? add(v, v2) : v;
    const image = add(p, total);
    if (single && (image[0] < 0 || image[1] < 0 || image[0] > 10 || image[1] > 10)) return null;

    const elements: FigureElement[] = [];
    let answer: XY;
    const wrong: Wrong[] = [];
    let parts: [string, string] = ["coord.part.x", "coord.part.y"];
    const vecTex = (u: XY) => `\\vec{v}=${ptTex(u)}`;
    const imageShape = shape.map((q) => add(q, v));
    const imageNames = names.map(prime);
    if (kind === "find-vector") {
      answer = v;
      parts = ["tr.part.x", "tr.part.y"];
      elements.push(...labelledShape(shape, names), ...labelledShape(imageShape, imageNames, "image", true));
      wrong.push({ p: [-v[0], -v[1]], errorType: "tr-reversed" }, { p: [v[1], v[0]], errorType: "tr-swapped" }, { p: imageShape[i]!, errorType: "tr-image-coordinates" }, { p: [v[0], -v[1]], errorType: "tr-sign" });
    } else if (kind === "inverse") {
      answer = p;
      elements.push(...labelledShape(imageShape, imageNames, "image"));
      const q = imageShape[i]!;
      wrong.push({ p: add(q, v), errorType: "tr-added" }, { p: [q[0] - v[1], q[1] - v[0]], errorType: "tr-swapped" }, { p: [q[0] - v[0], q[1] + v[1]], errorType: "tr-one-component" }, { p: [q[0] + v[0], q[1] - v[1]], errorType: "tr-one-component" });
    } else {
      answer = image;
      elements.push(...(single ? [{ type: "point", at: P(p), label: name, role: "a" } as FigureElement] : labelledShape(shape, names)));
      if (kind === "arrow") {
        // Draw the vector somewhere on the grid, away from the triangle's own vertices.
        const start: XY = [rng.int(-8, 8 - Math.max(0, v[0])) - Math.min(0, v[0]), rng.int(-8, 8 - Math.max(0, v[1])) - Math.min(0, v[1])];
        const end = add(start, v);
        if (Math.abs(end[0]) > 9 || Math.abs(end[1]) > 9 || Math.abs(start[0]) > 9 || Math.abs(start[1]) > 9 || shape.some((q) => same2(q, start) || same2(q, end))) return null;
        elements.push({ type: "arrow", from: P(start), to: P(end), role: "vector" });
      }
      wrong.push({ p: sub(p, total), errorType: "tr-subtracted" }, { p: [p[0] + total[1], p[1] + total[0]], errorType: "tr-swapped" }, { p: [p[0] + total[0], p[1]], errorType: "tr-one-component" }, { p: [p[0], p[1] + total[1]], errorType: "tr-one-component" });
      if (v2) wrong.unshift({ p: add(p, v), errorType: "tr-only-first" }, { p: add(p, sub(v, v2)), errorType: "tr-subtracted" });
    }

    const promptParams: Record<string, string | number> =
      kind === "words"
        ? { name, image: prime(name), h: Math.abs(v[0]), hdir: v[0] > 0 ? "right" : "left", vv: Math.abs(v[1]), vdir: v[1] > 0 ? "up" : "down" }
        : kind === "find-vector"
          ? {}
          : kind === "inverse"
            ? { name, image: prime(name) }
            : { name, image: prime(name), ...(v2 && { image2: `${name}″` }) };
    const math = kind === "words" || kind === "arrow" || kind === "find-vector" ? undefined : v2 ? `\\vec{u}=${ptTex(v)},\\quad \\vec{v}=${ptTex(v2)}` : vecTex(v);
    const step = (from: XY, by: XY, to: XY): string => `${ptTex(from)}+${ptTex(by)}=${ptTex(to)}`;
    const solution: SolutionStep[] =
      kind === "find-vector"
        ? [
            { message: { key: "tr.step.find", params: { name, image: prime(name) } }, math: `${ptTex(imageShape[i]!)}-${ptTex(p)}=${ptTex(v)}` },
            { message: { key: "tr.step.vector" }, math: vecTex(v) },
          ]
        : kind === "inverse"
          ? [{ message: { key: "tr.step.inverse", params: { name, image: prime(name) } }, math: `${ptTex(imageShape[i]!)}-${ptTex(v)}=${ptTex(p)}` }]
          : v2
            ? [
                { message: { key: "tr.step.first", params: { name: prime(name) } }, math: step(p, v, add(p, v)) },
                { message: { key: "tr.step.second", params: { name: `${name}″` } }, math: step(add(p, v), v2, image) },
              ]
            : [...(kind === "arrow" ? [{ message: { key: "tr.step.arrow" }, math: vecTex(v) }] : kind === "words" ? [{ message: { key: "tr.step.words" }, math: vecTex(v) }] : []), { message: { key: "tr.step.add", params: { image: prime(name) } }, math: step(p, v, image) }];
    return pointBody(rng, format, {
      prompt: { key: `tr.${kind}.${rng.int(1, 3)}`, params: promptParams },
      ...(math && { math }),
      figure: plane(range, elements, { key: `tr.alt.${kind === "find-vector" ? "pair" : kind === "inverse" ? "image" : kind === "arrow" ? "arrow" : single ? "point" : "shape"}`, params: { name } }, level === 0 ? { firstQuadrant: true } : {}),
      params: { kind, point: kind === "inverse" ? imageShape[i]! : p, vector: v, ...(v2 && { vector2: v2 }) },
      answer,
      wrong: kind === "two" ? wrong : rng.shuffle(wrong),
      parts,
      solution,
      hint: `hint.tr.${kind}`,
    });
  },
});

const same2 = (a: XY, b: XY) => a[0] === b[0] && a[1] === b[1];

// ---------------------------------------------------------------------------------------------
// geometry.rotation

type Turn = "ccw90" | "cw90" | "half" | "ccw270" | "cw270";
/** Rotation of the vector (x, y) about the origin. */
export function rotateVec([x, y]: XY, t: Turn): XY {
  switch (t) {
    case "ccw90":
    case "cw270":
      return [-y, x];
    case "cw90":
    case "ccw270":
      return [y, -x];
    case "half":
      return [-x, -y];
  }
}
const rotate = (p: XY, t: Turn, c: XY): XY => add(c, rotateVec(sub(p, c), t));
const opposite: Record<Turn, Turn> = { ccw90: "cw90", cw90: "ccw90", half: "half", ccw270: "cw270", cw270: "ccw270" };
const turnParams = (t: Turn) => ({ deg: t === "half" ? 180 : t.endsWith("270") ? 270 : 90, dir: t === "half" ? "none" : t.startsWith("ccw") ? "ccw" : "cw" });

export const rotation = defineExercise({
  id: "geometry.rotation",
  topic: "geometry.transformations",
  tags: ["rotation", "transformations", "coordinate-plane", "figure"],
  curriculum: ["CO.MEN.7.PEV", "US.CCSS.8.G.A.3"],
  description:
    "Coordinates of the image of a point after a rotation. Level 0: a half turn (180°) about the origin, first-quadrant point; level 1: a vertex of a triangle turned 90° counterclockwise about the origin; level 2: 90° clockwise, or 270° either way; level 3: about a center other than the origin; level 4: about one of the triangle's own vertices, by any of these turns. Wrong options turn the other way, reflect instead of turning, swap the coordinates without changing a sign, or turn about the origin.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level, format }) {
    let turn: Turn;
    let center: XY = [0, 0];
    let shape: XY[] | null;
    let kind: string;
    let centerName = "O";
    const fits = (c: XY, t: Turn) => (p: XY) => {
      const q = rotate(p, t, c);
      return Math.abs(q[0]) <= 9 && Math.abs(q[1]) <= 9 && !same2(p, c);
    };
    if (level === 0) {
      kind = "half";
      turn = "half";
      shape = [[rng.int(1, 7), rng.int(1, 7)]];
      if (shape[0]![0] === shape[0]![1]) return null;
    } else if (level <= 2) {
      turn = level === 1 ? "ccw90" : rng.pick(["cw90", "ccw270", "cw270"] as const);
      kind = turn;
      shape = triangle(rng, -7, 7, (p) => p[0] !== 0 || p[1] !== 0);
    } else if (level === 3) {
      kind = "center";
      turn = rng.pick(["ccw90", "cw90", "half"] as const);
      center = [rng.int(-4, 4), rng.int(-4, 4)];
      if (center[0] === 0 && center[1] === 0) return null;
      centerName = "M";
      shape = triangle(rng, -8, 8, fits(center, turn));
    } else {
      kind = "vertex";
      turn = rng.pick(["ccw90", "cw90", "half", "ccw270", "cw270"] as const);
      shape = triangle(rng, -7, 7);
      if (!shape) return null;
      const ci = rng.int(0, 2);
      center = shape[ci]!;
      centerName = VERTICES[ci]!;
      if (!shape.every((p) => same2(p, center) || fits(center, turn)(p))) return null;
    }
    if (!shape) return null;
    const single = shape.length === 1;
    const names = single ? ["P"] : VERTICES;
    const choices = shape.map((_, i) => i).filter((i) => !same2(shape![i]!, center));
    const i = rng.pick(choices);
    const name = names[i]!;
    const p = shape[i]!;
    const answer = rotate(p, turn, center);
    if (level === 1 && !shape.every(fits(center, turn))) return null;
    const rel = sub(p, center);
    const wrong: Wrong[] = [];
    if (turn !== "half") {
      wrong.push({ p: rotate(p, opposite[turn], center), errorType: "rot-wrong-direction" }, { p: rotate(p, "half", center), errorType: "rot-half-turn" });
    } else {
      wrong.push({ p: add(center, [-rel[0], rel[1]]), errorType: "rot-reflected" }, { p: add(center, [rel[0], -rel[1]]), errorType: "rot-reflected" }, { p: rotate(p, "ccw90", center), errorType: "rot-quarter" });
    }
    if (level >= 3) wrong.unshift({ p: rotate(p, turn, [0, 0]), errorType: "rot-about-origin" }, { p: rotateVec(rel, turn), errorType: "rot-not-translated-back" });
    wrong.push({ p: add(center, [rel[1], rel[0]]), errorType: "rot-swapped" }, { p: add(center, [-rel[0], rel[1]]), errorType: "rot-reflected" });

    const elements: FigureElement[] = [...(single ? [{ type: "point", at: P(p), label: name, role: "a" } as FigureElement] : labelledShape(shape, names))];
    if (level < 4) elements.push({ type: "point", at: P(center), label: centerName, role: "center" });
    const tp = turnParams(turn);
    const solution: SolutionStep[] = [
      ...(level >= 3 ? [{ message: { key: "rot.step.relative", params: { name, center: centerName } }, math: `${ptTex(p)}-${ptTex(center)}=${ptTex(rel)}` }] : []),
      { message: { key: `rot.step.rule.${turn === "ccw90" || turn === "cw270" ? "ccw" : turn === "half" ? "half" : "cw"}`, params: tp }, math: `${ptTex(rel)}\\;\\to\\;${ptTex(rotateVec(rel, turn))}` },
      ...(level >= 3 ? [{ message: { key: "rot.step.back", params: { center: centerName } }, math: `${ptTex(rotateVec(rel, turn))}+${ptTex(center)}=${ptTex(answer)}` }] : []),
      { message: { key: "rot.step.answer", params: { image: prime(name) } }, math: `${name}'${ptTex(answer)}` },
    ];
    return pointBody(rng, format, {
      prompt: { key: `rot.${level >= 3 ? "center" : single ? "point" : "shape"}.${rng.int(1, 3)}`, params: { name, image: prime(name), center: centerName, ...tp } },
      ...(level === 3 && { math: `M${ptTex(center)}` }),
      figure: plane(level === 0 ? 8 : 10, elements, { key: `rot.alt.${single ? "point" : "shape"}`, params: { name } }),
      params: { kind, point: p, center, turn: tp.deg, dir: tp.dir },
      answer,
      wrong: level >= 3 ? wrong : rng.shuffle(wrong),
      parts: ["coord.part.x", "coord.part.y"],
      solution,
      hint: `hint.rot.${level >= 3 ? "center" : "origin"}`,
    });
  },
});

export const transformations = [reflection, translation, rotation];
