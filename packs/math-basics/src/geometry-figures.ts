/**
 * Geometry read from a figure (grades 6-7): coordinates of points on the plane, measuring angles with a protractor,
 * kinds of angles, naming polygons, and convex and concave polygons.
 *
 * The independent oracles read these questions from the figure itself (point positions, ray directions, polygon
 * vertices), not from the parameters, so a figure that disagrees with its answer fails the tests.
 */
import { defineExercise, OPEN_FIRST } from "@exammaker/core";
import type { Distractor, FigureElement, FigureSpec, Item, MessageRef, Point, Rng, SelectOption, SolutionStep } from "@exammaker/core";
import { type Cand, cand, finish } from "@exammaker/kit-math/kit";
import { type Wrong, type XY, P, hintsFor, plane, pointBody, ptTex, ptText } from "@exammaker/kit-math/plane";

const U = (rng: Rng, a: number, b: number) => a + ((b - a) * rng.int(0, 1000)) / 1000;
const round2 = (v: number) => Math.round(v * 100) / 100;
const rad = (d: number) => (d * Math.PI) / 180;

// ---------------------------------------------------------------------------------------------
// geometry.coordinates

/** Per level: how far points go, grid step, first quadrant only, share of points on an axis, share of "which point" questions. */
const COORD_LEVELS = [
  { max: 6, range: 7, step: 1, firstQ: true, onAxis: 0, which: 0 },
  { max: 9, range: 10, step: 1, firstQ: true, onAxis: 0.3, which: 0.4 },
  { max: 6, range: 7, step: 1, firstQ: false, onAxis: 0.15, which: 0.4 },
  { max: 10, range: 11, step: 1, firstQ: false, onAxis: 0.15, which: 0.4 },
  { max: 9, range: 20, step: 2, firstQ: false, onAxis: 0.15, which: 0.4 },
] as const;

const POINT_NAMES = ["P", "Q", "R", "M", "N"] as const;

export const coordinates = defineExercise({
  id: "geometry.coordinates",
  topic: "geometry.coordinate-plane",
  tags: ["coordinate-plane", "coordinates", "ordered-pairs", "figure"],
  curriculum: ["CO.MEN.6.PEV", "CO.MEN.7.PEV", "US.CCSS.6.NS.C.6.C", "US.CCSS.6.NS.C.8"],
  description:
    "Read the coordinates of a point drawn on the coordinate plane, or find which of four points has given coordinates. Level 0: first quadrant up to 6; level 1: first quadrant up to 9, with points on the axes; level 2: all four quadrants up to 6; level 3: all four quadrants up to 10; level 4: up to 18 on a grid whose lines go 2 by 2. Wrong options swap x and y, change a sign, miscount a square, or count grid lines as units.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level, format }) {
    const L = COORD_LEVELS[level]!;
    const coord = (): number => (L.firstQ ? rng.int(1, L.max) : rng.int(1, L.max) * rng.sign()) * L.step;
    const draw = (): XY | null => {
      const p: XY = [coord(), coord()];
      if (rng.chance(L.onAxis)) p[rng.int(0, 1)] = 0;
      if (Math.abs(p[0]) === Math.abs(p[1])) return null;
      if (!L.firstQ && !(p[0] < 0 || p[1] < 0)) return null;
      return p;
    };
    const t = draw();
    if (!t) return null;
    const [x, y] = t;
    const s = L.step;
    const opts = { step: s, firstQuadrant: L.firstQ };
    const signs: Wrong[] = [...(x !== 0 ? [{ p: [-x, y] as XY, errorType: "coord-sign" }] : []), ...(y !== 0 ? [{ p: [x, -y] as XY, errorType: "coord-sign" }] : [])];
    const scale: Wrong[] = s > 1 ? [{ p: [x / s, y / s], errorType: "coord-scale" }] : [];
    const miscount: Wrong[] = [
      { p: [x + s, y], errorType: "coord-miscount" },
      { p: [x, y - s], errorType: "coord-miscount" },
      { p: [x - s, y], errorType: "coord-miscount" },
      { p: [x, y + s], errorType: "coord-miscount" },
    ];
    const inView = (p: XY) => p.every((v) => v >= (L.firstQ ? 0 : -L.range) && v <= L.range);
    const wrong = [...rng.shuffle([{ p: [y, x] as XY, errorType: "coord-swapped" }, ...(L.firstQ ? [] : signs), ...scale]), ...rng.shuffle(miscount)].filter((w) => inView(w.p));
    const readSteps = (name: string): SolutionStep[] => [
      ...(s > 1 ? [{ message: { key: "coord.step.scale", params: { step: s } } }] : []),
      { message: { key: "coord.step.x", params: { name } }, math: `x=${x}` },
      { message: { key: "coord.step.y", params: { name } }, math: `y=${y}` },
    ];

    if (!rng.chance(L.which)) {
      const name = rng.pick(POINT_NAMES);
      const figure = plane(L.range, [{ type: "point", at: P(t), label: name, role: "a" }], { key: "coord.alt.one", params: { name } }, opts);
      return pointBody(rng, format, {
        prompt: { key: `coord.read.${rng.int(1, 3)}`, params: { name } },
        figure,
        params: { kind: "read", name, point: t },
        answer: t,
        wrong,
        parts: ["coord.part.x", "coord.part.y"],
        solution: [...readSteps(name), { message: { key: "coord.step.pair" }, math: `${name}${ptTex(t)}` }],
        hint: "hint.coord.read",
      });
    }

    // Which of four labelled points has these coordinates? The others come from typical mistakes.
    const others: Wrong[] = [];
    const far = (p: XY) => [t, ...others.map((o) => o.p)].every((q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])) >= s);
    for (const w of wrong) if (others.length < 2 && !others.some((o) => o.errorType === w.errorType) && far(w.p)) others.push(w);
    for (let tries = 0; others.length < 3 && tries < 30; tries++) {
      const p = draw();
      if (p && inView(p) && far(p)) others.push({ p, errorType: "coord-other-point" });
    }
    if (others.length < 3) return null;
    const letters = rng.shuffle(["A", "B", "C", "D"]);
    const answerLetter = letters[0]!;
    const elements: FigureElement[] = [
      { type: "point", at: P(t), label: answerLetter, role: "a" },
      ...others.map((o, i): FigureElement => ({ type: "point", at: P(o.p), label: letters[i + 1]!, role: "a" })),
    ];
    const distractors: Distractor[] = others.map((o, i) => ({ display: letters[i + 1]!, errorType: o.errorType }));
    return {
      prompt: { key: `coord.which.${rng.int(1, 3)}`, params: { point: ptText(t) } },
      figure: plane(L.range, elements, { key: "coord.alt.four" }, opts),
      params: { kind: "which", x, y },
      answer: { kind: "keyword", accepted: [answerLetter], display: answerLetter },
      distractors,
      hints: hintsFor("hint.coord.which", distractors.map((d) => d.errorType)),
      solution: [...readSteps(answerLetter), { message: { key: "coord.step.which", params: { name: answerLetter } }, math: `${answerLetter}${ptTex(t)}` }],
    };
  },
});

// ---------------------------------------------------------------------------------------------
// geometry.angle-measure

const RAY = 6.4;
const PROTRACTOR_R = 5.6;

/** Measure ∠AOB with a protractor. Rays at directions `from` < `to` (degrees, 0 = to the right). */
function protractorFigure(from: number, to: number, names: [string, string]): FigureSpec {
  const end = (d: number, r: number): Point => ({ x: round2(r * Math.cos(rad(d))), y: round2(r * Math.sin(rad(d))) });
  return {
    kind: "plain",
    viewport: { xMin: -6.8, xMax: 6.8, yMin: -1.2, yMax: 7.2 },
    gridStep: 1,
    alt: { key: "angm.alt", params: { a: names[0], b: names[1] } },
    elements: [
      { type: "protractor", center: { x: 0, y: 0 }, radius: PROTRACTOR_R },
      { type: "segment", from: { x: 0, y: 0 }, to: end(from, RAY), role: "ray" },
      { type: "segment", from: { x: 0, y: 0 }, to: end(to, RAY), role: "ray" },
      { type: "arc", center: { x: 0, y: 0 }, radius: 1.1, from, to, role: "a" },
      { type: "text", at: end(from, RAY + 0.45), text: names[0], role: "ray" },
      { type: "text", at: end(to, RAY + 0.45), text: names[1], role: "ray" },
      { type: "text", at: { x: 0, y: -0.75 }, text: "O", role: "ray" },
    ],
  };
}

export const angleMeasure = defineExercise({
  id: "geometry.angle-measure",
  topic: "geometry.angles",
  tags: ["angles", "protractor", "measurement", "figure"],
  curriculum: ["CO.MEN.6.PEV", "US.CCSS.4.MD.C.6"],
  description:
    "Measure an angle drawn on a protractor. Level 0: one side on the right-hand zero, the other on a multiple of 10°; level 1: one side on either zero (so the outer scale is needed half the time), the other on a multiple of 5°; level 2: the same to the degree; level 3: neither side on a zero, both on multiples of 5°, so the angle is a difference of readings; level 4: the same to the degree. Wrong options read the other scale, read only one side, add the readings or miscount the small marks.",
  levels: 5,
  formats: OPEN_FIRST,
  generate({ rng, level }) {
    let from: number, to: number, kind: string;
    const cands: Cand[] = [];
    if (level <= 2) {
      const reading = level === 0 ? 10 * rng.int(1, 17) : level === 1 ? 5 * (2 * rng.int(0, 17) + 1) : rng.int(6, 174);
      if (level === 2 && reading % 5 === 0) return null;
      const left = level > 0 && rng.chance(0.5);
      kind = left ? "from-left" : "from-right";
      [from, to] = left ? [reading, 180] : [0, reading];
      const ans = to - from;
      // On the scale that starts at the other zero the same side reads 180 − angle.
      cands.push(cand(180 - ans, "angle-other-scale"));
      const tick = level === 0 ? 10 : level === 1 ? 5 : 1;
      cands.push(cand(ans + tick, "angle-misread-tick"), cand(ans - tick, "angle-misread-tick"));
      if (level === 2) cands.push(cand(10 * Math.floor(ans / 10) + (10 - (ans % 10)), "angle-counted-backwards"));
    } else {
      const unit = level === 3 ? 5 : 1;
      from = rng.int(level === 3 ? 2 : 8, level === 3 ? 30 : 150) * unit;
      to = rng.int(level === 3 ? 4 : 30, level === 3 ? 34 : 172) * unit;
      if (to - from < (level === 3 ? 20 : 15) || to > 172 || from < 8) return null;
      if (level === 4 && (from % 5 === 0 || to % 5 === 0)) return null;
      kind = "free";
      const ans = to - from;
      cands.push(cand(to, "angle-one-ray"), cand(180 - from, "angle-one-ray"), cand(Math.abs(180 - from - to), "angle-mixed-scales"), cand(from + to, "angle-added-readings"), cand(180 - ans, "angle-other-scale"));
    }
    const answer = to - from;
    if (answer === 90 && level > 0) return null;
    const names: [string, string] = rng.chance(0.5) ? ["A", "B"] : ["B", "A"];
    const rays = names[0] < names[1] ? `${names[0]}O${names[1]}` : `${names[1]}O${names[0]}`;
    const steps: SolutionStep[] =
      kind === "free"
        ? [
            { message: { key: "angm.step.readings", params: { a: names[0], b: names[1], ra: from, rb: to } } },
            { message: { key: "angm.step.difference" }, math: `\\angle ${rays}=${to}^\\circ-${from}^\\circ=${answer}^\\circ` },
          ]
        : [
            { message: { key: kind === "from-right" ? "angm.step.inner" : "angm.step.outer", params: { side: kind === "from-right" ? names[0] : names[1] } } },
            { message: { key: "angm.step.read" }, math: `\\angle ${rays}=${answer}^\\circ` },
          ];
    return finish(rng, {
      prompt: { key: `angm.prompt.${rng.int(1, 3)}`, params: { angle: rays } },
      math: `\\angle ${rays}`,
      figure: protractorFigure(from, to, names),
      params: { kind, rays: [from, to] },
      answer: { num: answer, den: 1 },
      fmt: "frac",
      candidates: cands,
      pick: { keep: (r) => r.den === 1 && r.num > 0 && r.num <= 180 },
      solution: steps,
      hint: "hint.angm",
      minModelled: 2,
    });
  },
});

// ---------------------------------------------------------------------------------------------
// geometry.angle-classify

export type AngleType = "acute" | "right" | "obtuse" | "straight" | "reflex" | "full";
export const angleType = (deg: number): AngleType =>
  deg < 90 ? "acute" : deg === 90 ? "right" : deg < 180 ? "obtuse" : deg === 180 ? "straight" : deg < 360 ? "reflex" : "full";

/** An angle as shown in an option: degrees, or a fraction of a turn (level 2). */
interface Angle {
  deg: number;
  turn?: [number, number];
}
const TURNS: [number, number][] = [[1, 8], [1, 6], [1, 4], [1, 3], [3, 8], [5, 12], [1, 2], [7, 12], [2, 3], [3, 4], [5, 6], [7, 8], [1, 1]];

function angleItem(a: Angle): Item {
  if (a.turn) {
    const [n, d] = a.turn;
    return { display: d === 1 ? `${n} turn` : `${n}/${d} turn`, displayMessage: { key: "ang.turn", params: { n, d } } };
  }
  return { display: `${a.deg}°`, math: `${a.deg}^\\circ` };
}

/** Types each level uses: level 0 the three basic ones; level 1 adds the straight angle; level 2 every type. */
const TYPES_AT: AngleType[][] = [
  ["acute", "right", "obtuse"],
  ["acute", "right", "obtuse", "straight"],
  ["acute", "right", "obtuse", "straight", "reflex", "full"],
];

/** A measure of the given type. Level 0 keeps away from 90°; levels 1-2 often sit right next to a boundary. */
function angleOf(rng: Rng, type: AngleType, level: number): Angle {
  const near = level > 0 && rng.chance(0.4);
  switch (type) {
    case "right":
      return { deg: 90 };
    case "straight":
      return { deg: 180 };
    case "full":
      return { deg: 360 };
    case "acute":
      return { deg: level === 0 ? 5 * rng.int(2, 16) : near ? rng.pick([rng.int(84, 89), rng.int(1, 6)]) : rng.int(7, 83) };
    case "obtuse":
      return { deg: level === 0 ? 5 * rng.int(20, 34) : near ? rng.pick([rng.int(91, 96), rng.int(174, 179)]) : rng.int(97, 173) };
    case "reflex":
      return { deg: near ? rng.pick([rng.int(181, 186), rng.int(354, 359), rng.int(265, 275)]) : rng.int(187, 353) };
  }
}

/** A random angle of a type allowed at the level; at level 2 sometimes written as a fraction of a turn. */
function anyAngle(rng: Rng, level: number, type: AngleType): Angle {
  if (level === 2 && rng.chance(0.3)) {
    const fits = TURNS.filter(([n, d]) => angleType((360 * n) / d) === type);
    if (fits.length) {
      const turn = rng.pick(fits);
      return { deg: (360 * turn[0]) / turn[1], turn };
    }
  }
  return angleOf(rng, type, level);
}

export const angleClassify = defineExercise({
  id: "geometry.angle-classify",
  topic: "geometry.angles",
  tags: ["angles", "classification", "acute", "obtuse"],
  curriculum: ["CO.MEN.6.PEV", "US.CCSS.4.G.A.1"],
  description:
    "Kinds of angles by their measure. Multi-select: tick every angle of one kind; match: pair each measure with its kind. Level 0: acute, right and obtuse angles in multiples of 5°, away from 90°; level 1: adds the straight angle, with measures next to the boundaries (89°, 91°, 179°); level 2: adds reflex (concave) and full angles, and angles given as a fraction of a turn.",
  levels: 3,
  formats: ["multi-select", "match"],
  generate({ rng, level, format }) {
    const types = TYPES_AT[level]!;
    const ranges: SolutionStep = { message: { key: `ang.step.ranges.${level}` } };
    if (format === "match") {
      const left = rng.shuffle(types).slice(0, level === 2 ? 5 : types.length);
      const angles = left.map((t) => anyAngle(rng, level, t));
      const rightTypes = rng.shuffle(level === 2 ? types : [...types, TYPES_AT[level + 1]!.find((t) => !types.includes(t))!]);
      const pairs = left.map((t) => rightTypes.indexOf(t));
      if (pairs.every((p, i) => p === i)) return null;
      return {
        prompt: { key: `ang.match.${rng.int(1, 3)}` },
        params: { kind: "match", angles: angles.map((a) => a.deg) },
        answer: {
          kind: "match",
          left: angles.map(angleItem),
          right: rightTypes.map((t) => ({ display: t, displayMessage: { key: `ang.type.${t}` } })),
          pairs,
        },
        distractors: [],
        hints: { general: { key: "hint.ang" } },
        solution: [ranges, ...angles.map((a, i) => turnStep(a, left[i]!))],
      };
    }
    const target = rng.pick(types);
    const n = level === 0 ? 5 : 6;
    const correctCount = ["right", "straight", "full"].includes(target) ? 1 + Number(level === 2 && rng.chance(0.4)) : rng.int(1, 3);
    const angles: Angle[] = [];
    const items: string[] = [];
    const push = (a: Angle) => {
      const it = angleItem(a);
      if (items.includes(it.display)) return false;
      items.push(it.display);
      angles.push(a);
      return true;
    };
    for (let tries = 0; angles.length < correctCount && tries < 20; tries++) push(anyAngle(rng, level, target));
    if (angles.length < correctCount) return null;
    const others = types.filter((t) => t !== target);
    for (let tries = 0; angles.length < n && tries < 40; tries++) push(anyAngle(rng, level, rng.pick(others)));
    if (angles.length < n) return null;
    const order = rng.shuffle(angles.map((_, i) => i));
    const options: SelectOption[] = order.map((i) => {
      const a = angles[i]!;
      const t = angleType(a.deg);
      return { ...angleItem(a), correct: t === target, ...(t !== target && { errorType: `ang-is-${t}` }) };
    });
    const right = order.map((i) => angles[i]!).filter((a) => angleType(a.deg) === target);
    return {
      prompt: { key: `ang.select.${rng.int(1, 3)}`, params: { type: target } },
      params: { kind: target, angles: order.map((i) => angles[i]!.deg) },
      answer: { kind: "select", options },
      distractors: [],
      hints: hintsFor("hint.ang", options.map((o) => o.errorType)),
      solution: [ranges, ...right.filter((a) => a.turn).map((a) => turnStep(a, target)), { message: { key: "ang.step.selected", params: { type: target } }, math: right.map((a) => `${a.deg}^\\circ`).join(",\\ ") }],
    };
  },
});

/** For an angle given as a fraction of a turn: the conversion to degrees, then its kind. */
function turnStep(a: Angle, type: AngleType): SolutionStep {
  if (!a.turn) return { message: { key: "ang.step.is", params: { type } }, math: `${a.deg}^\\circ` };
  const [n, d] = a.turn;
  return { message: { key: "ang.step.turn", params: { n, d, type, deg: a.deg } }, math: `${d === 1 ? `${n}` : `\\frac{${n}}{${d}}`}\\cdot 360^\\circ=${a.deg}^\\circ` };
}

// ---------------------------------------------------------------------------------------------
// Polygons: drawing, convexity

/** Interior angle at vertex i of a counterclockwise polygon, in degrees (over 180 at a reflex vertex). */
export function interiorAngle(pts: Point[], i: number): number {
  const n = pts.length;
  const p = pts[i]!, a = pts[(i + n - 1) % n]!, b = pts[(i + 1) % n]!;
  const v1 = [a.x - p.x, a.y - p.y], v2 = [b.x - p.x, b.y - p.y];
  const between = Math.acos(Math.max(-1, Math.min(1, (v1[0]! * v2[0]! + v1[1]! * v2[1]!) / (Math.hypot(v1[0]!, v1[1]!) * Math.hypot(v2[0]!, v2[1]!))))) * (180 / Math.PI);
  // Turning left (counterclockwise) at p means a convex corner.
  const turn = (p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x);
  return turn > 0 ? between : 360 - between;
}

const sides = (pts: Point[]) => pts.map((p, i) => Math.hypot(pts[(i + 1) % pts.length]!.x - p.x, pts[(i + 1) % pts.length]!.y - p.y));

function regularPolygon(n: number, r: number, rot: number, c: Point = { x: 0, y: 0 }): Point[] {
  return Array.from({ length: n }, (_, i) => ({ x: round2(c.x + r * Math.cos(rad(rot + (360 * i) / n))), y: round2(c.y + r * Math.sin(rad(rot + (360 * i) / n))) }));
}

/**
 * A convex polygon around c whose sides are clearly unequal: vertices at jittered directions and radii. Every
 * interior angle lies within [minA, maxA]. Null if the draw fails.
 */
function irregularConvex(rng: Rng, n: number, r: number, c: Point, maxA = 168, minA = 30): Point[] | null {
  for (let tries = 0; tries < 40; tries++) {
    const rot = rng.int(0, 359);
    const pts = Array.from({ length: n }, (_, i) => {
      const d = rot + (360 / n) * (i + U(rng, -0.3, 0.3));
      const rr = r * U(rng, 0.72, 1);
      return { x: round2(c.x + rr * Math.cos(rad(d))), y: round2(c.y + rr * Math.sin(rad(d))) };
    });
    const angles = pts.map((_, i) => interiorAngle(pts, i));
    if (angles.some((a) => a < minA || a > maxA)) continue;
    const s = sides(pts);
    if (Math.max(...s) / Math.min(...s) < 1.3) continue;
    return pts;
  }
  return null;
}

/**
 * Move vertex j of a counterclockwise polygon along its direction from c, to `f` times the distance where that
 * direction meets the segment joining its neighbours: f < 1 makes j a reflex vertex, f slightly over 1 a corner
 * close to 180°.
 */
function pushVertex(pts: Point[], j: number, f: number, c: Point): Point[] {
  const n = pts.length;
  const a = pts[(j + n - 1) % n]!, b = pts[(j + 1) % n]!, p = pts[j]!;
  const dx = p.x - c.x, dy = p.y - c.y;
  // Solve c + t·(dx, dy) = a + s·(b − a).
  const ex = b.x - a.x, ey = b.y - a.y;
  const den = dx * ey - dy * ex;
  const t = ((a.x - c.x) * ey - (a.y - c.y) * ex) / den;
  const out = [...pts];
  out[j] = { x: round2(c.x + f * t * dx), y: round2(c.y + f * t * dy) };
  return out;
}

const reflexCount = (pts: Point[]) => pts.filter((_, i) => interiorAngle(pts, i) > 180).length;

// ---------------------------------------------------------------------------------------------
// geometry.polygon-identify

export const POLYGON_NAMES: Record<number, string> = { 3: "triangle", 4: "quadrilateral", 5: "pentagon", 6: "hexagon", 7: "heptagon", 8: "octagon", 9: "nonagon", 10: "decagon", 11: "hendecagon", 12: "dodecagon" };

/** A polygon's name as an option; `reg` adds "regular" or "irregular" (level 2). */
function polygonItem(n: number, reg?: boolean): { display: string; displayMessage: MessageRef } {
  const r = reg === undefined ? "any" : reg ? "regular" : "irregular";
  return { display: `${r === "any" ? "" : `${r} `}${POLYGON_NAMES[n]}`, displayMessage: { key: "poly.name", params: { n, reg: r } } };
}

export const polygonIdentify = defineExercise({
  id: "geometry.polygon-identify",
  topic: "geometry.polygons",
  tags: ["polygons", "classification", "regular-polygons", "figure"],
  curriculum: ["CO.MEN.6.PEV", "US.CCSS.3.G.A.1"],
  description:
    "Name a polygon drawn in a figure by its number of sides. Level 0: regular polygons from 3 to 7 sides; level 1: irregular convex polygons from 3 to 8 sides; level 2: 5 to 12 sides, and the name says whether it is regular or irregular. Wrong options miscount the sides by one or two, or get the regularity wrong.",
  levels: 3,
  formats: ["choice", "true-false"],
  generate({ rng, level }) {
    const n = level === 0 ? rng.int(3, 7) : level === 1 ? rng.int(3, 8) : rng.int(5, 12);
    const regular = level === 0 || (level === 2 && rng.chance(0.5));
    const rot = rng.int(0, 359);
    const pts = regular ? regularPolygon(n, 4.2, rot) : irregularConvex(rng, n, 4.4, { x: 0, y: 0 }, n > 8 ? 168 : 158);
    if (!pts) return null;
    const reg = level === 2 ? regular : undefined;
    const answer = polygonItem(n, reg);
    const cands: { n: number; reg?: boolean; errorType: string }[] = [
      { n: n - 1, reg, errorType: "poly-miscounted" },
      { n: n + 1, reg, errorType: "poly-miscounted" },
      ...(level === 2 ? [{ n, reg: !regular, errorType: "poly-regularity" }] : [{ n: n + 2, reg, errorType: "poly-miscounted" }, { n: n - 2, reg, errorType: "poly-miscounted" }, { n: n + 3, reg, errorType: "poly-miscounted" }]),
      { n: n + (rng.chance(0.5) ? 1 : -1), reg: reg === undefined ? undefined : !regular, errorType: "poly-regularity" },
    ];
    const distractors: Distractor[] = [];
    for (const c of level === 2 ? [cands[2]!, ...rng.shuffle([cands[0]!, cands[1]!, cands[3]!])] : [...rng.shuffle(cands.slice(0, 4)), cands[4]!]) {
      if (distractors.length === 3 || c.n < 3 || c.n > 12) continue;
      const item = polygonItem(c.n, c.reg);
      if (item.display === answer.display || distractors.some((d) => d.display === item.display)) continue;
      distractors.push({ ...item, errorType: c.errorType });
    }
    if (distractors.length < 3) return null;
    const shuffled = rng.shuffle(distractors);
    return {
      prompt: { key: `poly.prompt.${level === 2 ? "reg" : "name"}.${rng.int(1, 3)}` },
      figure: { kind: "plain", viewport: { xMin: -5, xMax: 5, yMin: -5, yMax: 5 }, gridStep: 1, alt: { key: "poly.alt" }, elements: [{ type: "polygon", points: pts, role: "shape" }] },
      params: { kind: regular ? "regular" : "irregular", vertices: pts.map((p) => [p.x, p.y]) },
      answer: { kind: "keyword", accepted: [answer.display], display: answer.display, displayMessage: answer.displayMessage },
      distractors: shuffled,
      hints: hintsFor("hint.poly", shuffled.map((d) => d.errorType)),
      solution: <SolutionStep[]>[
        { message: { key: "poly.step.count", params: { n } } },
        ...(level === 2 ? [{ message: { key: regular ? "poly.step.regular" : "poly.step.irregular" } }] : []),
        { message: { key: "poly.step.name", params: { n, reg: reg === undefined ? "any" : regular ? "regular" : "irregular" } } },
      ],
    };
  },
});

// ---------------------------------------------------------------------------------------------
// geometry.convex-concave

/** Per level: number of sides, how deep a concave dent is (f < 1), and whether convex ones may have a nearly flat corner. */
const CC_LEVELS = [
  { sides: [4, 6], dent: [0.3, 0.5], dents: 1, flat: false },
  { sides: [5, 8], dent: [0.55, 0.75], dents: 1, flat: false },
  { sides: [6, 10], dent: [0.8, 0.93], dents: 2, flat: true },
] as const;

const CELL = 10;
const ROW = 11;
const SHAPE_R = 3.7;
const LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

/** A polygon of the level, convex or concave, centred in its cell. Concave ones have a reflex angle; level 2 keeps it under 215°. */
function ccShape(rng: Rng, level: number, concave: boolean, c: Point): Point[] | null {
  const L = CC_LEVELS[level]!;
  const n = rng.int(L.sides[0], L.sides[1]);
  if (!concave && level === 0) return regularPolygon(n, SHAPE_R, rng.int(0, 359), c);
  let pts = irregularConvex(rng, n, SHAPE_R, c, level === 2 ? 168 : 160, 35);
  if (!pts) return null;
  if (!concave) {
    if (!L.flat || rng.chance(0.4)) return pts;
    pts = pushVertex(pts, rng.int(0, n - 1), U(rng, 1.03, 1.08), c);
    const flat = Math.max(...pts.map((_, i) => interiorAngle(pts!, i)));
    return reflexCount(pts) === 0 && flat >= 166 && flat < 178 ? pts : null;
  }
  const dents = level === 2 && n >= 8 && rng.chance(0.35) ? 2 : 1;
  const first = rng.int(0, n - 1);
  for (const j of dents === 2 ? [first, (first + Math.floor(n / 2)) % n] : [first]) pts = pushVertex(pts, j, U(rng, L.dent[0], L.dent[1]), c);
  const angles = pts.map((_, i) => interiorAngle(pts!, i));
  if (reflexCount(pts) !== dents || angles.some((a) => a < 18)) return null;
  if (level === 2 && Math.max(...angles) > 215) return null;
  return pts;
}

function ccOption(n: number, letter: string): { display: string; displayMessage: MessageRef } {
  return { display: `${POLYGON_NAMES[n]} ${letter}`, displayMessage: { key: "poly.option", params: { n, letter } } };
}

export const convexConcave = defineExercise({
  id: "geometry.convex-concave",
  topic: "geometry.polygons",
  tags: ["polygons", "convex", "concave", "figure"],
  curriculum: ["CO.MEN.6.PEV"],
  description:
    "Tell convex from concave polygons in a figure of four to six labelled polygons. Multi-select: tick every concave (or every convex) one; choice and true-false: find the only concave (or the only convex) one. Level 0: 4 to 6 sides, deep dents, regular convex polygons; level 1: 5 to 8 sides, irregular, medium dents; level 2: 6 to 10 sides, shallow dents (reflex angles up to 215°), sometimes two, and convex polygons with a nearly flat corner.",
  levels: 3,
  formats: ["multi-select", "choice", "true-false"],
  generate({ rng, level, format }) {
    const select = format === "multi-select";
    const count = select ? 6 : 4;
    const cols = select ? 3 : 2;
    const target = rng.chance(0.5) ? "concave" : "convex";
    const right = select ? rng.int(1, 4) : 1;
    const isTarget = rng.shuffle(Array.from({ length: count }, (_, i) => i < right));
    const shapes: Point[][] = [];
    const elements: FigureElement[] = [];
    for (let i = 0; i < count; i++) {
      const c = { x: CELL * (i % cols) + CELL / 2, y: ROW * (1 - Math.floor(i / cols)) + ROW / 2 + 0.6 };
      const concave = isTarget[i] === (target === "concave");
      let pts: Point[] | null = null;
      for (let tries = 0; !pts && tries < 20; tries++) pts = ccShape(rng, level, concave, c);
      if (!pts) return null;
      shapes.push(pts);
      // The letter goes right under the polygon's lowest vertex.
      const bottom = Math.min(...pts.map((q) => q.y));
      elements.push({ type: "polygon", points: pts, role: "shape" }, { type: "text", at: { x: c.x, y: round2(bottom - 1) }, text: LETTERS[i]! });
    }
    const figure: FigureSpec = { kind: "plain", viewport: { xMin: 0, xMax: cols * CELL, yMin: 0, yMax: 2 * ROW }, gridStep: 1, alt: { key: "cc.alt", params: { count } }, elements };
    const wrongType = target === "concave" ? "cc-convex-as-concave" : "cc-concave-as-convex";
    const items = shapes.map((s, i) => ccOption(s.length, LETTERS[i]!));
    const which = (want: boolean) => LETTERS.slice(0, count).filter((_, i) => isTarget[i] === want).join(", ");
    const solution: SolutionStep[] = [
      { message: { key: "cc.step.rule" } },
      { message: { key: `cc.step.list.${target}`, params: { list: which(true) } } },
      ...(which(false) ? [{ message: { key: `cc.step.list.${target === "concave" ? "convex" : "concave"}`, params: { list: which(false) } } }] : []),
    ];
    if (select) {
      const options: SelectOption[] = items.map((it, i) => ({ ...it, correct: isTarget[i]!, ...(!isTarget[i] && { errorType: wrongType }) }));
      return {
        prompt: { key: `cc.select.${rng.int(1, 3)}`, params: { type: target } },
        figure,
        params: { kind: `select-${target}`, sides: shapes.map((q) => q.length), letters: which(true) },
        answer: { kind: "select", options },
        distractors: [],
        hints: hintsFor("hint.cc", [wrongType]),
        solution,
      };
    }
    const k = isTarget.indexOf(true);
    const distractors: Distractor[] = rng.shuffle(items.filter((_, i) => i !== k).map((it) => ({ ...it, errorType: wrongType })));
    return {
      prompt: { key: `cc.find.${rng.int(1, 3)}`, params: { type: target } },
      figure,
      params: { kind: `find-${target}`, sides: shapes.map((q) => q.length), letters: which(true) },
      answer: { kind: "keyword", accepted: [items[k]!.display], display: items[k]!.display, displayMessage: items[k]!.displayMessage },
      distractors,
      hints: hintsFor("hint.cc", [wrongType]),
      solution,
    };
  },
});

export const geometryFigures = [coordinates, angleMeasure, angleClassify, polygonIdentify, convexConcave];
