import { describe, expect, it } from "vitest";
import type { FigureSpec } from "@exammaker/core";
import { renderSvg } from "../src/index.js";

const spec: FigureSpec = {
  kind: "cartesian",
  viewport: { xMin: -5, xMax: 5, yMin: -5, yMax: 5 },
  gridStep: 1,
  alt: { key: "x" },
  elements: [
    { type: "line", through: [{ x: -2, y: -1 }, { x: 2, y: 3 }], role: "line" },
    { type: "point", at: { x: -2, y: -1 }, label: "A", role: "a" },
    { type: "point", at: { x: 2, y: 3 }, label: "B", role: "b" },
  ],
};

const plain: FigureSpec = {
  kind: "plain",
  viewport: { xMin: -6.8, xMax: 6.8, yMin: -1.2, yMax: 7.2 },
  gridStep: 1,
  alt: { key: "x" },
  elements: [
    { type: "protractor", center: { x: 0, y: 0 }, radius: 5.6 },
    { type: "segment", from: { x: 0, y: 0 }, to: { x: 6.4, y: 0 }, role: "ray" },
    { type: "segment", from: { x: 0, y: 0 }, to: { x: 3.2, y: 5.54 }, role: "ray" },
    { type: "arc", center: { x: 0, y: 0 }, radius: 1.1, from: 0, to: 60 },
    { type: "arc", center: { x: -4, y: 5 }, radius: 0.8, from: 0, to: 90 },
    { type: "polygon", points: [{ x: -6, y: 1 }, { x: -4, y: 1 }, { x: -5, y: 3 }], dashed: true },
    { type: "arrow", from: { x: 2, y: 6 }, to: { x: 5, y: 7 } },
    { type: "text", at: { x: 0, y: -0.75 }, text: "O" },
  ],
};

/** Elements new in schema v3. */
const v3: FigureSpec = {
  kind: "cartesian",
  viewport: { xMin: -4, xMax: 4, yMin: -2, yMax: 6 },
  gridStep: 1,
  alt: { key: "x" },
  elements: [
    { type: "circle", center: { x: 0, y: 2 }, radius: 2, role: "shape" },
    { type: "circle", center: { x: 2, y: 4 }, radius: 0.5, role: "c2", fill: 0.4, dashed: true },
    { type: "polyline", points: [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((x) => ({ x, y: (x * x) / 2 - 1 })), role: "line" },
  ],
};

describe("renderSvg", () => {
  it("draws circles and broken lines (schema v3), clipping the line to the plane", async () => {
    const svg = renderSvg(v3, { title: "Parabola and circles" });
    expect(svg).toContain('<circle cx="170" cy="170" r="72" fill="none"');
    expect(svg).toContain('fill="#e08a1e" fill-opacity="0.4"');
    expect(svg).toMatch(/<polyline clip-path="url\(#plot\)" points="[^"]+" fill="none"/);
    await expect(svg).toMatchFileSnapshot("./golden/v3-elements.svg");
    // On a plane whose axes have different scales, a circle in figure units is drawn as an ellipse.
    const wide = renderSvg({ ...v3, viewport: { xMin: -8, xMax: 8, yMin: -2, yMax: 6 } });
    expect(wide).toContain('<ellipse cx="170" cy="170" rx="36" ry="72"');
  });

  it("draws plain figures at the viewport's shape, with the new elements, deterministically", async () => {
    const svg = renderSvg(plain, { title: "Protractor" });
    expect(svg).toContain('viewBox="0 0 340 230"');
    for (const tag of ["<polygon", "<path", "<polyline", "<text"]) expect(svg).toContain(tag);
    expect(svg).not.toContain('stroke="#dddddd"');
    await expect(svg).toMatchFileSnapshot("./golden/plain-elements.svg");
  });
  it("is deterministic and matches the golden file", async () => {
    const svg = renderSvg(spec, { title: "Line through A and B" });
    expect(renderSvg(spec, { title: "Line through A and B" })).toBe(svg);
    await expect(svg).toMatchFileSnapshot("./golden/line-two-points.svg");
  });
  it("produces well-formed svg with title", () => {
    const svg = renderSvg(spec, { title: "T & <U>" });
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("<title>T &amp; &lt;U&gt;</title>");
    expect(svg.trim().endsWith("</svg>")).toBe(true);
  });
});
