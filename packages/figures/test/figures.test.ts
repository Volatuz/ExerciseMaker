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

describe("renderSvg", () => {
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
