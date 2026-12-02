/**
 * Shared pieces for the exercises drawn on a coordinate plane (reading coordinates, reflections, translations and
 * rotations): integer points, their text and LaTeX, and the body of a question whose answer is a point.
 *
 * A point answer is typed as two fields (x and y) in the open format, and shown as "(3, −2)" in choice and
 * true-false. Coordinates are always integers, so the comma never clashes with a decimal comma.
 */
import type { Distractor, FigureElement, FigureSpec, InstanceBody, MessageRef, Point, ResponseFormat, Rng, SolutionStep, ValueAnswer } from "@exammaker/core";
import { R, int } from "./kit.js";

export type XY = [number, number];

export const P = ([x, y]: XY): Point => ({ x, y });
/** "(3, −2)" with a typographic minus. */
export const ptText = ([x, y]: XY) => `(${int(x)}, ${int(y)})`;
/** "(3,\,-2)" */
export const ptTex = ([x, y]: XY) => `(${x},\\,${y})`;
export const same = (a: XY, b: XY) => a[0] === b[0] && a[1] === b[1];
export const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]];

export const whole = (n: number): ValueAnswer => ({ kind: "rational", value: R(n), display: int(n), math: String(n), equivalence: "value" });

export const hintsFor = (general: string, errorTypes: (string | undefined)[]): InstanceBody["hints"] => {
  const hints: InstanceBody["hints"] = { general: { key: general } };
  for (const e of errorTypes) if (e) hints[e] = { key: `hint.${e}` };
  return hints;
};

export interface Wrong {
  p: XY;
  errorType: string;
}

export interface PointQuestion {
  prompt: MessageRef;
  math?: string;
  figure?: FigureSpec;
  params: Record<string, unknown>;
  answer: XY;
  /** Points a typical mistake gives; the first three distinct ones that differ from the answer are shown. */
  wrong: Wrong[];
  /** Catalog keys of the two fields in the open format (x first). */
  parts: [string, string];
  solution: SolutionStep[];
  hint: string;
}

/**
 * The body of a question whose answer is a point (or a vector): two typed fields in the open format, otherwise the
 * point as "(x, y)" with three wrong points from modelled mistakes. Null (redraw) if fewer than three survive.
 */
export function pointBody(rng: Rng, format: ResponseFormat, q: PointQuestion): InstanceBody | null {
  const base = { prompt: q.prompt, ...(q.math !== undefined && { math: q.math }), ...(q.figure && { figure: q.figure }), params: q.params, solution: q.solution };
  const picked: Distractor[] = [];
  const seen: XY[] = [q.answer];
  for (const w of q.wrong) {
    if (picked.length === 3) break;
    if (seen.some((s) => same(s, w.p))) continue;
    seen.push(w.p);
    picked.push({ display: ptText(w.p), math: ptTex(w.p), errorType: w.errorType });
  }
  if (picked.length < 3) return null;
  if (format === "open") {
    return {
      ...base,
      answer: { kind: "multi", parts: [{ label: { key: q.parts[0] }, answer: whole(q.answer[0]) }, { label: { key: q.parts[1] }, answer: whole(q.answer[1]) }] },
      distractors: [],
      hints: { general: { key: q.hint } },
    };
  }
  const shuffled = rng.shuffle(picked);
  const text = ptText(q.answer);
  return {
    ...base,
    answer: { kind: "expression", canonical: text, display: text, math: ptTex(q.answer), equivalence: "normalized-string" },
    distractors: shuffled,
    hints: hintsFor(q.hint, shuffled.map((d) => d.errorType)),
  };
}

/** A coordinate plane from -range to range on both axes (or from 0 when `firstQuadrant`). */
export function plane(range: number, elements: FigureElement[], alt: MessageRef, opts: { step?: number; firstQuadrant?: boolean } = {}): FigureSpec {
  const lo = opts.firstQuadrant ? 0 : -range;
  return { kind: "cartesian", viewport: { xMin: lo, xMax: range, yMin: lo, yMax: range }, gridStep: opts.step ?? 1, alt, elements };
}

/** Twice the signed area of the triangle a, b, c (positive when counterclockwise). */
export const cross = (a: XY, b: XY, c: XY) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/**
 * A triangle with integer vertices inside [lo, hi]², counterclockwise, with area at least 2 and no side shorter than
 * 2, so the vertices are easy to tell apart on the grid. Null if the draw fails.
 */
export function triangle(rng: Rng, lo: number, hi: number, ok: (p: XY) => boolean = () => true): XY[] | null {
  for (let tries = 0; tries < 60; tries++) {
    const a: XY = [rng.int(lo, hi), rng.int(lo, hi)];
    const b: XY = [a[0] + rng.int(-4, 4), a[1] + rng.int(-4, 4)];
    const c: XY = [a[0] + rng.int(-4, 4), a[1] + rng.int(-4, 4)];
    const pts = [a, b, c];
    if (!pts.every((p) => p[0] >= lo && p[0] <= hi && p[1] >= lo && p[1] <= hi && ok(p))) continue;
    const area2 = cross(a, b, c);
    if (Math.abs(area2) < 4) continue;
    const far = (p: XY, q: XY) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])) >= 2;
    if (!far(a, b) || !far(b, c) || !far(a, c)) continue;
    return area2 > 0 ? pts : [a, c, b];
  }
  return null;
}

export const VERTICES = ["A", "B", "C"] as const;

/**
 * Polygon plus its vertices, each named by a letter placed just outside the polygon (away from its center), so
 * the names never sit on a side.
 */
export function labelledShape(pts: XY[], names: readonly string[], role = "shape", dashed = false): FigureElement[] {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const dotRole = role === "shape" ? "default" : role;
  return [
    { type: "polygon", points: pts.map(P), role, ...(dashed && { dashed }) },
    ...pts.map((p): FigureElement => ({ type: "point", at: P(p), role: dotRole })),
    ...pts.map((p, i): FigureElement => {
      const dx = p[0] - cx, dy = p[1] - cy, len = Math.hypot(dx, dy) || 1;
      const at = { x: Math.round((p[0] + (0.85 * dx) / len) * 100) / 100, y: Math.round((p[1] + (0.85 * dy) / len) * 100) / 100 };
      return { type: "text", at, text: names[i]!, role: dotRole };
    }),
  ];
}

/** "x = 3" / "y = −2": a line parallel to an axis, as language-neutral text. */
export const lineText = (axis: "x" | "y", k: number) => `${axis} = ${int(k)}`;
