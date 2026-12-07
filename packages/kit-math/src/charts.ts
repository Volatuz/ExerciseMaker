/**
 * Figure builders for the exercises read from a picture or a chart: shaded parts of a whole, hundred grids, number
 * lines, bar and line charts, histograms and pie charts. Every figure is a "plain" figure made of polygons,
 * segments, points and texts; numbers with decimals and category names are translatable texts.
 */
import type { FigureElement, MessageRef, Point } from "@exammaker/core";

const r2 = (v: number) => Math.round(v * 100) / 100;
const rad = (d: number) => (d * Math.PI) / 180;

/** A shaded part is drawn with this fill opacity; an empty part with the light default. */
export const SHADED = 0.6;
export const EMPTY = 0.04;

const rect = (x: number, y: number, w: number, h: number): Point[] => [
  { x: r2(x), y: r2(y) },
  { x: r2(x + w), y: r2(y) },
  { x: r2(x + w), y: r2(y + h) },
  { x: r2(x), y: r2(y + h) },
];

/** A number as a figure text: plain digits as fallback, the reader's decimal separator when rendered. */
export function numberText(x: number, at: Point, opts: { size?: number; anchor?: "start" | "middle" | "end" } = {}): FigureElement {
  const text = Number.isInteger(x) ? String(x).replace("-", "−") : String(x).replace("-", "−");
  return { type: "text", at, text, message: { key: "fig.num", params: { x } }, role: "label", size: opts.size ?? 11, bold: false, ...(opts.anchor && { anchor: opts.anchor }) };
}

/** A whole split into `n` equal vertical strips, at (x, y), `w` by `h`; the parts in `shaded` are filled. */
export function barWhole(x: number, y: number, w: number, h: number, n: number, shaded: (i: number) => boolean): FigureElement[] {
  return Array.from({ length: n }, (_, i): FigureElement => ({ type: "polygon", points: rect(x + (w * i) / n, y, w / n, h), role: "shape", fill: shaded(i) ? SHADED : EMPTY }));
}

/** A circle around c split into `n` equal sectors, starting at angle `rot`. Arcs are drawn with points every 3° or less. */
export function circleWhole(c: Point, r: number, n: number, rot: number, shaded: (i: number) => boolean): FigureElement[] {
  return Array.from({ length: n }, (_, i): FigureElement => ({ type: "polygon", points: sector(c, r, rot + (360 * i) / n, rot + (360 * (i + 1)) / n), role: "shape", fill: shaded(i) ? SHADED : EMPTY }));
}

/** The points of a circular sector from angle a to b (degrees, counterclockwise). */
export function sector(c: Point, r: number, a: number, b: number): Point[] {
  const steps = Math.max(2, Math.ceil((b - a) / 3));
  const arc = Array.from({ length: steps + 1 }, (_, k) => {
    const t = a + ((b - a) * k) / steps;
    return { x: r2(c.x + r * Math.cos(rad(t))), y: r2(c.y + r * Math.sin(rad(t))) };
  });
  return [{ x: c.x, y: c.y }, ...arc];
}

/** A rectangle of `rows` × `cols` unit cells with its lower left corner at (x, y). */
export function gridWhole(x: number, y: number, cols: number, rows: number, cell: number, shaded: (col: number, row: number) => boolean): FigureElement[] {
  const out: FigureElement[] = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) out.push({ type: "polygon", points: rect(x + col * cell, y + (rows - 1 - row) * cell, cell, cell), role: "shape", fill: shaded(col, row) ? SHADED : EMPTY });
  return out;
}

// ---------------------------------------------------------------------------------------------
// Number line

export interface NumberLine {
  /** Value at the left and right ends. */
  from: number;
  to: number;
  /** Number of equal intervals between the ends. */
  intervals: number;
  /** Values written under the line (always both ends). */
  labels: number[];
  /** The marked value and its letter. */
  point: number;
  name: string;
}

const LINE_W = 12;

export function numberLineFigure(nl: NumberLine, alt: MessageRef) {
  const X = (v: number) => r2(((v - nl.from) / (nl.to - nl.from)) * LINE_W);
  const step = (nl.to - nl.from) / nl.intervals;
  const els: FigureElement[] = [{ type: "segment", from: { x: -0.4, y: 0 }, to: { x: LINE_W + 0.4, y: 0 }, role: "axis" }];
  for (let i = 0; i <= nl.intervals; i++) {
    const v = nl.from + i * step;
    const major = nl.labels.some((l) => Math.abs(l - v) < 1e-9);
    els.push({ type: "segment", from: { x: X(v), y: major ? -0.35 : -0.2 }, to: { x: X(v), y: major ? 0.35 : 0.2 }, role: "axis" });
  }
  for (const l of nl.labels) els.push(numberText(l, { x: X(l), y: -0.85 }));
  els.push({ type: "point", at: { x: X(nl.point), y: 0 }, role: "a" }, { type: "text", at: { x: X(nl.point), y: 0.85 }, text: nl.name, role: "a" });
  return { kind: "plain" as const, viewport: { xMin: -0.8, xMax: LINE_W + 0.8, yMin: -1.5, yMax: 1.5 }, gridStep: 1, alt, elements: els };
}

// ---------------------------------------------------------------------------------------------
// Bar charts, line charts and histograms

const CHART_W = 12;
const CHART_H = 10;

export interface Chart {
  /** Category labels (messages), one per bar or point; omitted for a histogram. */
  categories?: { text: string; message: MessageRef }[];
  /** Class boundaries of a histogram (one more than the values). */
  boundaries?: number[];
  values: number[];
  /** Highest value on the vertical axis, and the distance between its gridlines (all labelled). */
  top: number;
  step: number;
  style: "bars" | "line" | "histogram";
}

export function chartFigure(c: Chart, alt: MessageRef) {
  const Y = (v: number) => r2((v / c.top) * CHART_H);
  const n = c.values.length;
  const slot = CHART_W / n;
  const els: FigureElement[] = [];
  for (let v = c.step; v <= c.top + 1e-9; v += c.step) els.push({ type: "segment", from: { x: 0, y: Y(v) }, to: { x: CHART_W, y: Y(v) }, role: "grid" });
  for (let v = 0; v <= c.top + 1e-9; v += c.step) els.push(numberText(v, { x: -0.3, y: Y(v) }, { size: 10, anchor: "end" }));
  els.push({ type: "segment", from: { x: 0, y: 0 }, to: { x: CHART_W + 0.3, y: 0 }, role: "axis" }, { type: "segment", from: { x: 0, y: 0 }, to: { x: 0, y: CHART_H + 0.4 }, role: "axis" });
  c.values.forEach((v, i) => {
    const mid = r2(slot * (i + 0.5));
    if (c.style === "bars") els.push({ type: "polygon", points: rect(mid - slot * 0.3, 0, slot * 0.6, Y(v)), role: "c1", fill: 0.7 });
    else if (c.style === "histogram") els.push({ type: "polygon", points: rect(slot * i, 0, slot, Y(v)), role: "c1", fill: 0.55 });
    else {
      els.push({ type: "point", at: { x: mid, y: Y(v) }, role: "line" });
      if (i > 0) els.push({ type: "segment", from: { x: r2(slot * (i - 0.5)), y: Y(c.values[i - 1]!) }, to: { x: mid, y: Y(v) }, role: "line" });
    }
    const cat = c.categories?.[i];
    if (cat) els.push({ type: "text", at: { x: mid, y: -0.75 }, text: cat.text, message: cat.message, role: "label", size: 10, bold: false });
  });
  if (c.boundaries) c.boundaries.forEach((b, i) => els.push(numberText(b, { x: r2(slot * i), y: -0.75 }, { size: 10 })));
  return { kind: "plain" as const, viewport: { xMin: -1.6, xMax: CHART_W + 0.6, yMin: -1.4, yMax: CHART_H + 0.8 }, gridStep: 1, alt, elements: els };
}

// ---------------------------------------------------------------------------------------------
// Pie charts

const PIE_R = 4;
const SLICE_ROLES = ["c1", "c2", "c3", "c4", "c5", "c6"];

/**
 * Sectors in order, counterclockwise from the top. Each sector is labelled outside with its category and its value
 * (a percentage, or an angle in degrees).
 */
export function pieFigure(slices: { share: number; category: { text: string; message: MessageRef }; value: { text: string; message?: MessageRef } }[], alt: MessageRef) {
  const els: FigureElement[] = [];
  let start = 90;
  slices.forEach((s, i) => {
    const sweep = 360 * s.share;
    els.push({ type: "polygon", points: sector({ x: 0, y: 0 }, PIE_R, start, start + sweep), role: SLICE_ROLES[i % SLICE_ROLES.length]!, fill: 0.7 });
    const mid = rad(start + sweep / 2);
    const lx = r2((PIE_R + 0.6) * Math.cos(mid)), ly = r2((PIE_R + 0.6) * Math.sin(mid));
    const anchor = Math.cos(mid) > 0.25 ? "start" : Math.cos(mid) < -0.25 ? "end" : "middle";
    const dy = Math.sin(mid) > 0.25 ? 0.55 : Math.sin(mid) < -0.25 ? -0.55 : 0;
    els.push(
      { type: "text", at: { x: lx, y: r2(ly + dy + 0.35) }, text: s.category.text, message: s.category.message, role: "label", size: 11, bold: false, anchor },
      { type: "text", at: { x: lx, y: r2(ly + dy - 0.4) }, text: s.value.text, ...(s.value.message && { message: s.value.message }), role: "label", size: 11, anchor },
    );
    start += sweep;
  });
  return { kind: "plain" as const, viewport: { xMin: -8.5, xMax: 8.5, yMin: -6, yMax: 6 }, gridStep: 1, alt, elements: els };
}
