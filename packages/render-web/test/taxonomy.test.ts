import { describe, expect, it } from "vitest";
import { browseTree, firstGenerator, locate, OTHER } from "../src/index.js";
import { generators, taxonomy } from "../src/app/setup.js";

const tax = [
  { id: "a", subtopics: [{ id: "s1", generators: ["g1", "g2"] }, { id: "s2", generators: ["gone"] }] },
  { id: "b", subtopics: [{ id: "s3", generators: ["g3", "g1"] }] },
];

describe("browseTree", () => {
  it("keeps order, drops unknown ids and empty groups, never lists a generator twice", () => {
    expect(browseTree(tax, ["g1", "g2", "g3"])).toEqual([
      { id: "a", subtopics: [{ id: "s1", generators: ["g1", "g2"] }] },
      { id: "b", subtopics: [{ id: "s3", generators: ["g3"] }] },
    ]);
  });

  it("collects unplaced generators under other > other", () => {
    expect(browseTree(tax, ["g1", "new"]).at(-1)).toEqual({ id: OTHER, subtopics: [{ id: OTHER, generators: ["new"] }] });
    expect(browseTree([], ["x"])).toEqual([{ id: OTHER, subtopics: [{ id: OTHER, generators: ["x"] }] }]);
  });

  it("locates generators and finds the first exercise of a group", () => {
    const tree = browseTree(tax, ["g1", "g2", "g3"]);
    expect(locate(tree, "g2")).toEqual({ area: "a", subtopic: "s1" });
    expect(locate(tree, "nope")).toBeNull();
    expect(firstGenerator(tree, "b")).toBe("g3");
    expect(firstGenerator(tree, "a", "s1")).toBe("g1");
    expect(firstGenerator(tree, "zz")).toBeNull();
  });

  it("reaches every real generator through the pack taxonomy, with no Other group", () => {
    const tree = browseTree(taxonomy, generators.map((g) => g.id));
    expect(tree.some((a) => a.id === OTHER)).toBe(false);
    for (const g of generators) expect(locate(tree, g.id), g.id).not.toBeNull();
  });
});
