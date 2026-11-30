import type { FigureElement, FigureSpec, Point } from "@exammaker/core";

export interface RenderOptions {
  /** Resolved alt text (the spec only carries a message reference). */
  title?: string;
  size?: number;
  /**
   * Suffix for ids inside the SVG (the clip path), so several figures inlined in one HTML page have unique ids.
   * Letters, digits, "-" and "_" only. Omitted: the id is "plot".
   */
  id?: string;
}

const PALETTE: Record<string, string> = {
  line: "#1e5ac8",
  a: "#c81e5a",
  b: "#147838",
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
  const sx = (size - 2 * margin) / (v.xMax - v.xMin);
  const sy = (size - 2 * margin) / (v.yMax - v.yMin);
  const X = (x: number) => margin + (x - v.xMin) * sx;
  const Y = (y: number) => size - margin - (y - v.yMin) * sy;
  if (opts.id !== undefined && !/^[A-Za-z0-9_-]+$/.test(opts.id)) throw new Error(`renderSvg: invalid id "${opts.id}"`);
  const clipId = opts.id === undefined ? "plot" : `plot-${opts.id}`;
  const color = (role?: string) => PALETTE[role ?? "default"] ?? PALETTE.default!;

  const out: string[] = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" font-family="Segoe UI, Helvetica, Arial, sans-serif">`,
  );
  out.push(`<title>${esc(opts.title ?? "Coordinate plane")}</title>`);
  out.push(`<rect width="${size}" height="${size}" fill="#ffffff"/>`);
  out.push(`<defs><clipPath id="${clipId}"><rect x="${f(X(v.xMin))}" y="${f(Y(v.yMax))}" width="${f(X(v.xMax) - X(v.xMin))}" height="${f(Y(v.yMin) - Y(v.yMax))}"/></clipPath></defs>`);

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

  // elements: lines and segments first, points on top
  const ordered: FigureElement[] = [...spec.elements].sort((a, b) => Number(a.type === "point") - Number(b.type === "point"));
  for (const el of ordered) {
    if (el.type === "line") {
      const seg = clipLine(el.through[0], el.through[1], v);
      if (seg)
        out.push(
          `<line clip-path="url(#${clipId})" x1="${f(X(seg[0].x))}" y1="${f(Y(seg[0].y))}" x2="${f(X(seg[1].x))}" y2="${f(Y(seg[1].y))}" stroke="${color(el.role ?? "line")}" stroke-width="2.2" stroke-linecap="round"/>`,
        );
    } else if (el.type === "segment") {
      out.push(
        `<line x1="${f(X(el.from.x))}" y1="${f(Y(el.from.y))}" x2="${f(X(el.to.x))}" y2="${f(Y(el.to.y))}" stroke="${color(el.role)}" stroke-width="1.6"${el.dashed ? ' stroke-dasharray="5 4"' : ""}/>`,
      );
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
  out.push("</svg>");
  return `${out.join("\n")}\n`;
}
