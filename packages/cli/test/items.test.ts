import { describe, expect, it } from "vitest";
import { parseItems } from "../src/text.js";

const known = [
  { id: "algebra.linear-equations", levels: 3, formats: ["choice", "open", "true-false"] },
  { id: "geometry.slope-two-points", levels: 3, formats: ["choice", "open"] },
  { id: "integers.divisibility", levels: 5, formats: ["multi-select", "choice"] },
] as const;

describe("--items", () => {
  it("parses generator:level:count lists, with an optional format", () => {
    expect(parseItems(" algebra.linear-equations:1:3, geometry.slope-two-points:0:2:open ,integers.divisibility:4:1", known)).toEqual([
      { generator: "algebra.linear-equations", level: 1, format: "choice", count: 3 },
      { generator: "geometry.slope-two-points", level: 0, format: "open", count: 2 },
      { generator: "integers.divisibility", level: 4, format: "multi-select", count: 1 },
    ]);
  });
  it.each([
    ["", /empty/],
    ["algebra.linear-equations:1", /generator:level:count/],
    ["algebra.linear-equations:1:2:open:x", /generator:level:count/],
    ["algebra.linear-equations:1:2:", /generator:level:count/],
    ["algebra.linear-equations:1:2:order", /supports the formats choice, open, true-false, not "order"/],
    ["integers.divisibility:5:1", /levels 0 to 4/],
    ["algebra.linear-equations:-1:2", /level/],
    ["nope.x:1:2", /unknown generator/],
    ["algebra.linear-equations:3:2", /level/],
    ["algebra.linear-equations:1:0", /count/],
    ["algebra.linear-equations:1:51", /count/],
    ["algebra.linear-equations:1:2.5", /count/],
  ])("rejects %j", (list, msg) => expect(() => parseItems(list, known)).toThrow(msg));
});
