import type { FigureElement, FigureSpec, MessageRef, Point } from "@exammaker/core";

export interface RenderOptions {
  /** Resolved alt text (the spec only carries a message reference). */
  title?: string;
  size?: number;
  /**
   * Suffix for ids inside the SVG (the clip path), so several figures inlined in one HTML page have unique ids.
   * Letters, digits, "-" and "_" only. Omitted: the id is "plot".
   */
  id?: string;
  /** Resolves translatable figure texts (`text` elements with a `message`). Without it the fallback text is shown. */
  t?: (m: MessageRef) => string;
}

const PALETTE: Record<string, string> = {
  line: "#1e5ac8",
  a: "#c81e5a",
  b: "#147838",
  shape: "#1e5ac8",
  image: "#147838",
  mirror: "#c81e5a",
  vector: "#147838",
  center: "#c81e5a",
  ray: "#222222",
  axis: "#222222",
  grid: "#d8d8d8",
  label: "#444444",
  c1: "#1e5ac8",
  c2: "#e08a1e",
  c3: "#147838",
  c4: "#c81e5a",
  c5: "#7a3fb8",
  c6: "#0f8f9a",
  default: "#333333",
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f = (n: number) => String(Math.round(n * 100) / 100);

/** Clip the infinite line through p,q to the viewport rectangle (Liang-Barsky). */
function clipLine(p: Point, q: Point, v: FigureSpec["viewport"]): [Point, Point] | null {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  let t0 = -1e9;
  let t1 = 1e9;
  const edges: [number, number][] = [
    [-dx, p.x - v.xMin],
    [dx, v.xMax - p.x],
    [-dy, p.y - v.yMin],
    [dy, v.yMax - p.y],
  ];
  for (const [pp, qq] of edges) {
    if (pp === 0) {
      if (qq < 0) return null;
    } else {
      const r = qq / pp;
      if (pp < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
    }
  }
  if (t0 > t1) return null;
  return [
    { x: p.x + t0 * dx, y: p.y + t0 * dy },
    { x: p.x + t1 * dx, y: p.y + t1 * dy },
  ];
}

/** Render a declarative figure spec to a standalone SVG string. Pure and deterministic. */
export function renderSvg(spec: FigureSpec, opts: RenderOptions = {}): string {
  const size = opts.size ?? 340;
  const margin = 26;
  const v = spec.viewport;
  const plain = spec.kind === "plain";
  // A plain figure keeps one scale on both axes, so circles stay round and angles keep their size, and takes the
  // viewport's shape: `size` is its longer side.
  let W = size, H = size;
  let sx = (size - 2 * margin) / (v.xMax - v.xMin);
  let sy = (size - 2 * margin) / (v.yMax - v.yMin);
  if (plain) {
    const s = Math.min(sx, sy);
    sx = sy = s;
    W = Math.round((v.xMax - v.xMin) * s + 2 * margin);
    H = Math.round((v.yMax - v.yMin) * s + 2 * margin);
  }
  const X = (x: number) => margin + (x - v.xMin) * sx;
  const Y = (y: number) => H - margin - (y - v.yMin) * sy;
  if (opts.id !== undefined && !/^[A-Za-z0-9_-]+$/.test(opts.id)) throw new Error(`renderSvg: invalid id "${opts.id}"`);
  const clipId = opts.id === undefined ? "plot" : `plot-${opts.id}`;
  const color = (role?: string) => PALETTE[role ?? "default"] ?? PALETTE.default!;

  const out: string[] = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" font-family="Segoe UI, Helvetica, Arial, sans-serif">`,
  );
  out.push(`<title>${esc(opts.title ?? (plain ? "Figure" : "Coordinate plane"))}</title>`);
  out.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  out.push(`<defs><clipPath id="${clipId}"><rect x="${f(X(v.xMin))}" y="${f(Y(v.yMax))}" width="${f(X(v.xMax) - X(v.xMin))}" height="${f(Y(v.yMin) - Y(v.yMax))}"/></clipPath></defs>`);

  if (!plain) drawPlane(spec, out, X, Y);
  drawElements(spec, out, { X, Y, scale: sx, scaleY: sy, size: W, clipId, color, t: opts.t });
  out.push("</svg>");
  return `${out.join("\n")}\n`;
}

type Px = (n: number) => number;

/** Grid, axes and tick labels of a cartesian figure. */
function drawPlane(spec: FigureSpec, out: string[], X: Px, Y: Px) {
  const v = spec.viewport;
  // grid
  const grid: string[] = [];
  for (let x = Math.ceil(v.xMin / spec.gridStep) * spec.gridStep; x <= v.xMax; x += spec.gridStep)
    grid.push(`<line x1="${f(X(x))}" y1="${f(Y(v.yMin))}" x2="${f(X(x))}" y2="${f(Y(v.yMax))}"/>`);
  for (let y = Math.ceil(v.yMin / spec.gridStep) * spec.gridStep; y <= v.yMax; y += spec.gridStep)
    grid.push(`<line x1="${f(X(v.xMin))}" y1="${f(Y(y))}" x2="${f(X(v.xMax))}" y2="${f(Y(y))}"/>`);
  out.push(`<g stroke="#dddddd" stroke-width="1">${grid.join("")}</g>`);

  // axes
  const axes: string[] = [];
  const x0 = Math.min(Math.max(0, v.xMin), v.xMax);
  const y0 = Math.min(Math.max(0, v.yMin), v.yMax);
  axes.push(`<line x1="${f(X(v.xMin))}" y1="${f(Y(y0))}" x2="${f(X(v.xMax))}" y2="${f(Y(y0))}"/>`);
  axes.push(`<line x1="${f(X(x0))}" y1="${f(Y(v.yMin))}" x2="${f(X(x0))}" y2="${f(Y(v.yMax))}"/>`);
  out.push(`<g stroke="#222222" stroke-width="1.6">${axes.join("")}</g>`);

  // tick labels (thinned so they never crowd)
  const labelEvery = Math.max(1, Math.ceil((v.xMax - v.xMin) / 10 / spec.gridStep)) * spec.gridStep;
  const ticks: string[] = [];
  for (let x = Math.ceil(v.xMin / labelEvery) * labelEvery; x <= v.xMax; x += labelEvery) {
    if (x === 0) continue;
    ticks.push(`<text x="${f(X(x))}" y="${f(Y(y0) + 13)}" text-anchor="middle">${x}</text>`);
  }
  for (let y = Math.ceil(v.yMin / labelEvery) * labelEvery; y <= v.yMax; y += labelEvery) {
    if (y === 0) continue;
    ticks.push(`<text x="${f(X(x0) - 5)}" y="${f(Y(y) + 4)}" text-anchor="end">${y}</text>`);
  }
  out.push(`<g fill="#555555" font-size="10">${ticks.join("")}</g>`);
}

interface Ctx {
  X: Px;
  Y: Px;
  /** Pixels per figure unit (the same on both axes for plain figures). */
  scale: number;
  /** Pixels per figure unit on the y axis (a cartesian viewport that is not square stretches one axis). */
  scaleY: number;
  size: number;
  clipId: string;
  color: (role?: string) => string;
  t?: (m: MessageRef) => string;
}

/** Paint order: protractor, filled shapes, lines, marks, then points and texts on top. */
const LAYER: Record<FigureElement["type"], number> = { protractor: 0, polygon: 1, circle: 1, line: 2, segment: 2, polyline: 2, arrow: 2, arc: 3, point: 4, text: 5 };
/** Chart gridlines go under the bars, like the grid of a coordinate plane. */
const layerOf = (el: FigureElement) => ("role" in el && el.role === "grid" ? 0.5 : LAYER[el.type]);

function drawElements(spec: FigureSpec, out: string[], c: Ctx) {
  const { X, Y, size, clipId, color } = c;
  const v = spec.viewport;
  const ordered: FigureElement[] = [...spec.elements].sort((a, b) => layerOf(a) - layerOf(b));
  for (const el of ordered) {
    if (el.type === "line") {
      const seg = clipLine(el.through[0], el.through[1], v);
      if (seg)
        out.push(
          `<line clip-path="url(#${clipId})" x1="${f(X(seg[0].x))}" y1="${f(Y(seg[0].y))}" x2="${f(X(seg[1].x))}" y2="${f(Y(seg[1].y))}" stroke="${color(el.role ?? "line")}" stroke-width="2.2" stroke-linecap="round"${el.dashed ? ' stroke-dasharray="7 5"' : ""}/>`,
        );
    } else if (el.type === "segment") {
      out.push(
        `<line x1="${f(X(el.from.x))}" y1="${f(Y(el.from.y))}" x2="${f(X(el.to.x))}" y2="${f(Y(el.to.y))}" stroke="${color(el.role)}" stroke-width="${el.role === "grid" ? 1 : 1.6}"${el.dashed ? ' stroke-dasharray="5 4"' : ""}/>`,
      );
    } else if (el.type === "polygon") {
      const pts = el.points.map((p) => `${f(X(p.x))},${f(Y(p.y))}`).join(" ");
      const col = color(el.role ?? "shape");
      out.push(`<polygon points="${pts}" fill="${col}" fill-opacity="${el.fill ?? 0.12}" stroke="${col}" stroke-width="2" stroke-linejoin="round"${el.dashed ? ' stroke-dasharray="6 4"' : ""}/>`);
    } else if (el.type === "circle") {
      const col = color(el.role ?? "shape");
      const paint = `fill="${el.fill ? col : "none"}"${el.fill ? ` fill-opacity="${el.fill}"` : ""} stroke="${col}" stroke-width="2"${el.dashed ? ' stroke-dasharray="6 4"' : ""}`;
      const cx = f(X(el.center.x)), cy = f(Y(el.center.y)), rx = f(el.radius * c.scale), ry = f(el.radius * c.scaleY);
      // A circle in figure units: an ellipse on screen when the axes have different scales.
      out.push(rx === ry ? `<circle cx="${cx}" cy="${cy}" r="${rx}" ${paint}/>` : `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${paint}/>`);
    } else if (el.type === "polyline") {
      const pts = el.points.map((p) => `${f(X(p.x))},${f(Y(p.y))}`).join(" ");
      out.push(`<polyline clip-path="url(#${clipId})" points="${pts}" fill="none" stroke="${color(el.role ?? "line")}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"${el.dashed ? ' stroke-dasharray="7 5"' : ""}/>`);
    } else if (el.type === "arrow") {
      out.push(arrow(X(el.from.x), Y(el.from.y), X(el.to.x), Y(el.to.y), color(el.role ?? "vector")));
    } else if (el.type === "arc") {
      out.push(arcMark(X(el.center.x), Y(el.center.y), el.radius * c.scale, el.from, el.to, color(el.role ?? "a")));
    } else if (el.type === "protractor") {
      out.push(protractor(X(el.center.x), Y(el.center.y), el.radius * c.scale));
    } else if (el.type === "text") {
      const fs = el.size ?? 14;
      const shown = el.message && c.t ? c.t(el.message) : el.text;
      out.push(`<text x="${f(X(el.at.x))}" y="${f(Y(el.at.y) + fs * 0.35)}" font-size="${fs}"${el.bold === false ? "" : ' font-weight="700"'} fill="${color(el.role)}" text-anchor="${el.anchor ?? "middle"}">${esc(shown)}</text>`);
    } else {
      const cx = X(el.at.x);
      const cy = Y(el.at.y);
      const c = color(el.role);
      out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="4.5" fill="${c}" stroke="#ffffff" stroke-width="1.2"/>`);
      if (el.label) {
        const flip = cx + 22 > size;
        const lx = flip ? cx - 8 : cx + 8;
        const ly = cy - 7 < 12 ? cy + 16 : cy - 7;
        out.push(`<text x="${f(lx)}" y="${f(ly)}" font-size="13" font-weight="700" fill="${c}" text-anchor="${flip ? "end" : "start"}">${esc(el.label)}</text>`);
      }
    }
  }
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** A line with a filled arrowhead at (x2, y2), in pixels. */
function arrow(x1: number, y1: number, x2: number, y2: number, col: string): string {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const head = 10, spread = 0.42;
  const bx = x2 - head * Math.cos(a), by = y2 - head * Math.sin(a);
  const p1 = `${f(x2 - head * Math.cos(a - spread))},${f(y2 - head * Math.sin(a - spread))}`;
  const p2 = `${f(x2 - head * Math.cos(a + spread))},${f(y2 - head * Math.sin(a + spread))}`;
  return `<g stroke="${col}" fill="${col}"><line x1="${f(x1)}" y1="${f(y1)}" x2="${f(bx)}" y2="${f(by)}" stroke-width="2.2"/><polygon points="${f(x2)},${f(y2)} ${p1} ${p2}" stroke-width="1"/></g>`;
}

/** Angle mark at (cx, cy) in pixels, counterclockwise from direction `from` to `to` (degrees, y up). */
function arcMark(cx: number, cy: number, r: number, from: number, to: number, col: string): string {
  const sweep = (((to - from) % 360) + 360) % 360;
  const pt = (deg: number, rr = r) => [cx + rr * Math.cos(rad(deg)), cy - rr * Math.sin(rad(deg))] as const;
  if (sweep === 90) {
    const s = r * 0.7;
    const [ax, ay] = pt(from, s), [bx, by] = pt(to, s), [mx, my] = pt(from + 45, s * Math.SQRT2);
    return `<polyline points="${f(ax)},${f(ay)} ${f(mx)},${f(my)} ${f(bx)},${f(by)}" fill="none" stroke="${col}" stroke-width="1.8"/>`;
  }
  const [ax, ay] = pt(from), [bx, by] = pt(to);
  const large = sweep > 180 ? 1 : 0;
  // SVG's y axis points down, so a counterclockwise turn on screen is sweep-flag 0.
  return `<path d="M${f(ax)},${f(ay)} A${f(r)},${f(r)} 0 ${large} 0 ${f(bx)},${f(by)}" fill="none" stroke="${col}" stroke-width="1.8"/><path d="M${f(cx)},${f(cy)} L${f(ax)},${f(ay)} A${f(r)},${f(r)} 0 ${large} 0 ${f(bx)},${f(by)} Z" fill="${col}" fill-opacity="0.12" stroke="none"/>`;
}

/** Half-circle protractor above (cx, cy), radius r in pixels: ticks every degree, numbers every 10 degrees on both scales. */
function protractor(cx: number, cy: number, r: number): string {
  const out: string[] = [];
  out.push(`<path d="M${f(cx - r)},${f(cy)} A${f(r)},${f(r)} 0 0 1 ${f(cx + r)},${f(cy)} Z" fill="#eef3fb" fill-opacity="0.9" stroke="#7a8aa6" stroke-width="1.2"/>`);
  const ticks: string[] = [];
  const labels: string[] = [];
  for (let d = 0; d <= 180; d++) {
    const len = d % 10 === 0 ? 12 : d % 5 === 0 ? 8 : 4.5;
    const c = Math.cos(rad(d)), s = Math.sin(rad(d));
    ticks.push(`<line x1="${f(cx + r * c)}" y1="${f(cy - r * s)}" x2="${f(cx + (r - len) * c)}" y2="${f(cy - (r - len) * s)}"/>`);
    if (d % 10 === 0) {
      const ro = r - 20, ri = r - 33;
      // At 0 and 180 the numbers would sit on the base line: lift them a little.
      const lift = d === 0 || d === 180 ? 6 : 0;
      // Outer numbers count from the left (180 - d); inner numbers count from the right (d).
      labels.push(`<text x="${f(cx + ro * c)}" y="${f(cy - ro * s + 3 - lift)}" fill="#55627a">${180 - d}</text>`);
      labels.push(`<text x="${f(cx + ri * c)}" y="${f(cy - ri * s + 3 - lift)}" fill="#1e5ac8">${d}</text>`);
    }
  }
  out.push(`<g stroke="#55627a" stroke-width="0.8">${ticks.join("")}</g>`);
  out.push(`<g font-size="8.5" text-anchor="middle">${labels.join("")}</g>`);
  out.push(`<line x1="${f(cx - r)}" y1="${f(cy)}" x2="${f(cx + r)}" y2="${f(cy)}" stroke="#7a8aa6" stroke-width="1"/>`);
  out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="2" fill="#55627a"/>`);
  return out.join("");
}
