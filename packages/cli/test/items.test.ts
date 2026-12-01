import { describe, expect, it } from "vitest";
import { parseItems } from "../src/text.js";

const known = ["algebra.linear-equations", "geometry.slope-two-points"];

describe("--items", () => {
  it("parses generator:level:count lists", () => {
    expect(parseItems(" algebra.linear-equations:1:3, geometry.slope-two-points:0:2 ,", known)).toEqual([
      { generator: "algebra.linear-equations", level: 1, count: 3 },
      { generator: "geometry.slope-two-points", level: 0, count: 2 },
    ]);
  });
  it.each([
    ["", /empty/],
    ["algebra.linear-equations:1", /generator:level:count/],
    ["algebra.linear-equations:1:2:3", /generator:level:count/],
    ["nope.x:1:2", /unknown generator/],
    ["algebra.linear-equations:3:2", /level/],
    ["algebra.linear-equations:1:0", /count/],
    ["algebra.linear-equations:1:51", /count/],
    ["algebra.linear-equations:1:2.5", /count/],
  ])("rejects %j", (list, msg) => expect(() => parseItems(list, known)).toThrow(msg));
});
