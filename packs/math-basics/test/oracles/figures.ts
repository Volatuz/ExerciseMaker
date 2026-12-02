/**
 * Oracles for the geometry read from figures and for the isometries. Independent of the generators: coordinates,
 * angles, sides and convexity are measured on the figure the student sees, and images of points are recomputed
 * with trigonometry and distances rather than with the generators' coordinate rules.
 */
import type { Oracle } from "@exammaker/verify";

type Inst = Parameters<Oracle>[0];
type Pt = { x: number; y: number };
type El = NonNullable<Inst["figure"]>["elements"][number];

const parsePair = (s: string): [number, number] => {
  const m = /^\((−?-?\d+), (−?-?\d+)\)$/.exec(s);
  if (!m) throw new Error(`not a pair: ${s}`);
  return [Number(m[1]!.replace("−", "-")), Number(m[2]!.replace("−", "-"))];
};

/** The answer of a point question as [x, y], whatever the format. */
function answerPair(inst: Inst): [number, number] {
  const a = inst.answer;
  if (a.kind === "multi") {
    const v = a.parts.map((p) => (p.answer.kind === "rational" && p.answer.value.den === 1 ? p.answer.value.num : Number.NaN));
    return [v[0]!, v[1]!];
  }
  if (a.kind === "expression") return parsePair(a.display);
  throw new Error(`unexpected answer kind ${a.kind}`);
}

/** Check a point answer: right value, and no distractor equal to it. */
function checkPair(inst: Inst, want: [number, number]): string | null {
  try {
    const got = answerPair(inst);
    if (got[0] !== want[0] || got[1] !== want[1]) return `answer (${got}) but the image is (${want})`;
    for (const d of inst.distractors) {
      const p = parsePair(d.display);
      if (p[0] === want[0] && p[1] === want[1]) return `distractor ${d.display} is the answer`;
    }
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

const elements = (inst: Inst): El[] => inst.figure?.elements ?? [];
const pointsLabelled = (inst: Inst, label: string) => elements(inst).filter((e): e is Extract<El, { type: "point" }> => e.type === "point" && e.label === label);

// ---- Coordinates

export const coordinatesOracle: Oracle = (inst) => {
  const p = inst.params as { kind: string; name?: string; x?: number; y?: number };
  if (!inst.figure || inst.figure.kind !== "cartesian") return "no coordinate plane";
  const v = inst.figure.viewport;
  for (const e of elements(inst)) if (e.type === "point" && (e.at.x < v.xMin || e.at.x > v.xMax || e.at.y < v.yMin || e.at.y > v.yMax)) return `point ${e.label} outside the plane`;
  if (p.kind === "read") {
    const pts = pointsLabelled(inst, p.name!);
    if (pts.length !== 1) return `expected one point ${p.name}`;
    return checkPair(inst, [pts[0]!.at.x, pts[0]!.at.y]);
  }
  const at = elements(inst).filter((e): e is Extract<El, { type: "point" }> => e.type === "point" && e.at.x === p.x && e.at.y === p.y);
  if (at.length !== 1) return `${at.length} points at (${p.x}, ${p.y})`;
  if (inst.answer.kind !== "keyword" || inst.answer.display !== at[0]!.label) return `the point at (${p.x}, ${p.y}) is ${at[0]!.label}`;
  for (const d of inst.distractors) if (pointsLabelled(inst, d.display).length !== 1) return `distractor ${d.display} is not a point of the figure`;
  return null;
};

// ---- Angle measure

/** Directions of the two rays from the protractor's center, in degrees. */
export const angleMeasureOracle: Oracle = (inst) => {
  const rays = elements(inst).filter((e): e is Extract<El, { type: "segment" }> => e.type === "segment" && e.role === "ray");
  if (rays.length !== 2 || !elements(inst).some((e) => e.type === "protractor")) return "expected a protractor and two rays";
  const dirs = rays.map((r) => (Math.atan2(r.to.y - r.from.y, r.to.x - r.from.x) * 180) / Math.PI);
  if (dirs.some((d) => d < -0.5 || d > 180.5)) return "a ray points below the protractor";
  const exact = Math.abs(dirs[0]! - dirs[1]!);
  const want = Math.round(exact);
  if (Math.abs(exact - want) > 0.2) return `the rays make ${exact}°, not a whole number of degrees`;
  if (inst.answer.kind !== "rational" || inst.answer.value.num !== want || inst.answer.value.den !== 1) return `answer is not ${want}`;
  for (const d of inst.distractors) if (Number(d.display) === want) return `distractor ${d.display} equals the answer`;
  return null;
};

// ---- Kinds of angles

const KIND = (deg: number) => (deg <= 0 ? "?" : deg < 90 ? "acute" : deg === 90 ? "right" : deg < 180 ? "obtuse" : deg === 180 ? "straight" : deg < 360 ? "reflex" : deg === 360 ? "full" : "?");

function degreesOf(item: { display: string; displayMessage?: { key: string; params?: Record<string, unknown> } }): number {
  if (item.displayMessage?.key === "ang.turn") {
    const { n, d } = item.displayMessage.params as { n: number; d: number };
    return (360 * n) / d;
  }
  const m = /^(\d+)°$/.exec(item.display);
  if (!m) throw new Error(`cannot read the angle "${item.display}"`);
  return Number(m[1]);
}

export const angleClassifyOracle: Oracle = (inst) => {
  try {
    const a = inst.answer;
    if (a.kind === "select") {
      const target = (inst.params as { kind: string }).kind;
      for (const o of a.options) if ((KIND(degreesOf(o)) === target) !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"} for ${target}`;
      return null;
    }
    if (a.kind === "match") {
      for (let i = 0; i < a.left.length; i++) {
        const kind = a.right[a.pairs[i]!]!.displayMessage?.key.replace("ang.type.", "");
        if (KIND(degreesOf(a.left[i]!)) !== kind) return `${a.left[i]!.display} is paired with ${kind}`;
      }
      return null;
    }
    return `unexpected answer kind ${a.kind}`;
  } catch (e) {
    return (e as Error).message;
  }
};

// ---- Polygons

const sideLengths = (pts: Pt[]) => pts.map((p, i) => Math.hypot(pts[(i + 1) % pts.length]!.x - p.x, pts[(i + 1) % pts.length]!.y - p.y));
/** Signed turn at each vertex (cross product of consecutive edges). */
const turns = (pts: Pt[]) =>
  pts.map((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length]!, b = pts[(i + 1) % pts.length]!;
    return (p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x);
  });
const isConvex = (pts: Pt[]) => {
  const t = turns(pts);
  return t.every((x) => x > 0) || t.every((x) => x < 0);
};
/** Equal sides and equal angles, within drawing precision. */
function isRegular(pts: Pt[]): boolean {
  const s = sideLengths(pts);
  const angles = pts.map((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length]!, b = pts[(i + 1) % pts.length]!;
    const u = [a.x - p.x, a.y - p.y], w = [b.x - p.x, b.y - p.y];
    return Math.acos((u[0]! * w[0]! + u[1]! * w[1]!) / (Math.hypot(u[0]!, u[1]!) * Math.hypot(w[0]!, w[1]!)));
  });
  return Math.max(...s) / Math.min(...s) < 1.02 && Math.max(...angles) - Math.min(...angles) < 0.02 && isConvex(pts);
}

export const polygonIdentifyOracle: Oracle = (inst) => {
  const polys = elements(inst).filter((e): e is Extract<El, { type: "polygon" }> => e.type === "polygon");
  if (polys.length !== 1) return "expected one polygon";
  const pts = polys[0]!.points;
  if (!isConvex(pts)) return "the polygon is not convex";
  const reg = isRegular(pts);
  if (!reg && Math.max(...sideLengths(pts)) / Math.min(...sideLengths(pts)) < 1.2) return "an irregular polygon that looks regular";
  const read = (m: { key: string; params?: Record<string, unknown> } | undefined) => m?.params as { n: number; reg: string };
  const a = inst.answer;
  if (a.kind !== "keyword") return `unexpected answer kind ${a.kind}`;
  const ans = read(a.displayMessage);
  if (ans.n !== pts.length) return `answer says ${ans.n} sides, the figure has ${pts.length}`;
  if (inst.level === 0 && !reg) return "level 0 polygons are regular";
  if (inst.level === 1 && reg) return "level 1 polygons are irregular";
  if (ans.reg !== "any" && (ans.reg === "regular") !== reg) return `answer says ${ans.reg}`;
  for (const d of inst.distractors) {
    const o = read(d.displayMessage);
    if (o.n === ans.n && o.reg === ans.reg) return `distractor ${d.display} is the answer`;
  }
  return null;
};

export const convexConcaveOracle: Oracle = (inst) => {
  const polys = elements(inst).filter((e): e is Extract<El, { type: "polygon" }> => e.type === "polygon");
  const texts = elements(inst).filter((e): e is Extract<El, { type: "text" }> => e.type === "text");
  // Each polygon's letter is the nearest text under it, and no other polygon is closer to that text.
  const byLetter = new Map<string, Pt[]>();
  // Distance from a point to the outline of a polygon.
  const dist = (t: Pt, pts: Pt[]) =>
    Math.min(
      ...pts.map((a, i) => {
        const b = pts[(i + 1) % pts.length]!;
        const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
        const u = Math.max(0, Math.min(1, ((t.x - a.x) * (b.x - a.x) + (t.y - a.y) * (b.y - a.y)) / len2));
        return Math.hypot(a.x + u * (b.x - a.x) - t.x, a.y + u * (b.y - a.y) - t.y);
      }),
    );
  for (const p of polys) {
    const bottom = Math.min(...p.points.map((q) => q.y));
    const xs = p.points.map((q) => q.x);
    const under = texts.filter((t) => t.at.y < bottom && t.at.x > Math.min(...xs) && t.at.x < Math.max(...xs));
    const t = under.sort((u, v) => v.at.y - u.at.y)[0];
    if (!t || byLetter.has(t.text)) return "a letter does not name exactly one polygon";
    const own = dist(t.at, p.points);
    if (polys.some((o) => o !== p && dist(t.at, o.points) < own + 1)) return `letter ${t.text} sits as close to another polygon`;
    byLetter.set(t.text, p.points);
  }
  const kind = (inst.params as { kind: string }).kind;
  const wantConcave = kind.endsWith("concave");
  const judge = (m: { key: string; params?: Record<string, unknown> } | undefined): boolean | string => {
    const { n, letter } = (m?.params ?? {}) as { n: number; letter: string };
    const pts = byLetter.get(letter);
    if (!pts) return `no polygon ${letter}`;
    if (pts.length !== n) return `polygon ${letter} has ${pts.length} sides, the option says ${n}`;
    return !isConvex(pts) === wantConcave;
  };
  const a = inst.answer;
  if (a.kind === "select") {
    for (const o of a.options) {
      const j = judge(o.displayMessage);
      if (typeof j === "string") return j;
      if (j !== o.correct) return `${o.display} is marked ${o.correct ? "right" : "wrong"}`;
    }
    return null;
  }
  if (a.kind !== "keyword") return `unexpected answer kind ${a.kind}`;
  const j = judge(a.displayMessage);
  if (j !== true) return typeof j === "string" ? j : `${a.display} is not ${wantConcave ? "concave" : "convex"}`;
  for (const d of inst.distractors) {
    const k = judge(d.displayMessage);
    if (k !== false) return typeof k === "string" ? k : `distractor ${d.display} is also ${wantConcave ? "concave" : "convex"}`;
  }
  return null;
};

// ---- Isometries

/** Mirror image by projecting onto the mirror line (given by a point on it and a direction). */
function mirrorImage([x, y]: [number, number], [axis, k]: [string, number]): [number, number] {
  const [px, py, dx, dy] = axis === "x" ? [k, 0, 0, 1] : axis === "y" ? [0, k, 1, 0] : [0, 0, 1, k];
  const t = ((x - px) * dx + (y - py) * dy) / (dx * dx + dy * dy);
  const fx = px + t * dx, fy = py + t * dy;
  return [Math.round(2 * fx - x), Math.round(2 * fy - y)];
}

export const reflectionOracle: Oracle = (inst) => {
  const p = inst.params as { point: [number, number]; mirrors: [string, number][] };
  const shown = elements(inst).some((e) => e.type === "point" && e.at.x === p.point[0] && e.at.y === p.point[1]);
  if (!shown) return "the reflected point is not in the figure";
  if (elements(inst).filter((e) => e.type === "line" && e.role === "mirror").length !== p.mirrors.length) return "mirror lines missing";
  return checkPair(inst, p.mirrors.reduce(mirrorImage, p.point));
};

export const translationOracle: Oracle = (inst) => {
  const p = inst.params as { kind: string; point: [number, number]; vector: [number, number]; vector2?: [number, number] };
  const [vx, vy] = p.vector;
  if (p.kind === "words") {
    const q = inst.prompt.params as { h: number; hdir: string; vv: number; vdir: string };
    if ((q.hdir === "right" ? q.h : -q.h) !== vx || (q.vdir === "up" ? q.vv : -q.vv) !== vy) return "the words do not match the vector";
  }
  if (p.kind === "arrow") {
    const arrows = elements(inst).filter((e): e is Extract<El, { type: "arrow" }> => e.type === "arrow");
    if (arrows.length !== 1 || arrows[0]!.to.x - arrows[0]!.from.x !== vx || arrows[0]!.to.y - arrows[0]!.from.y !== vy) return "the arrow does not show the vector";
  }
  if (p.kind === "find-vector") {
    const shape = elements(inst).find((e): e is Extract<El, { type: "polygon" }> => e.type === "polygon" && e.role === "shape");
    const image = elements(inst).find((e): e is Extract<El, { type: "polygon" }> => e.type === "polygon" && e.role === "image");
    if (!shape || !image) return "expected a triangle and its image";
    const d = shape.points.map((s, i) => [image.points[i]!.x - s.x, image.points[i]!.y - s.y] as [number, number]);
    if (d.some((q) => q[0] !== d[0]![0] || q[1] !== d[0]![1])) return "the image is not a translation of the triangle";
    return checkPair(inst, d[0]!);
  }
  const shown = elements(inst).some((e) => e.type === "point" && e.at.x === p.point[0] && e.at.y === p.point[1]);
  if (!shown) return "the given point is not in the figure";
  if (p.kind === "inverse") return checkPair(inst, [p.point[0] - vx, p.point[1] - vy]);
  const [ux, uy] = p.vector2 ?? [0, 0];
  return checkPair(inst, [p.point[0] + vx + ux, p.point[1] + vy + uy]);
};

export const rotationOracle: Oracle = (inst) => {
  const p = inst.params as { point: [number, number]; center: [number, number]; turn: number; dir: string };
  const theta = ((p.dir === "cw" ? -1 : 1) * p.turn * Math.PI) / 180;
  const [dx, dy] = [p.point[0] - p.center[0], p.point[1] - p.center[1]];
  const want: [number, number] = [Math.round(p.center[0] + dx * Math.cos(theta) - dy * Math.sin(theta)), Math.round(p.center[1] + dx * Math.sin(theta) + dy * Math.cos(theta))];
  if (p.turn === 180 && p.dir !== "none") return "a half turn has no direction";
  const shown = elements(inst).some((e) => e.type === "point" && e.at.x === p.point[0] && e.at.y === p.point[1]);
  if (!shown) return "the rotated point is not in the figure";
  return checkPair(inst, want);
};
