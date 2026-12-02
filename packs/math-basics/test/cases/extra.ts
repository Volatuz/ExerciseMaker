import { fractionPercent, parentheses, polygonPerimeter, repeatingDecimals } from "../../src/index.js";
import type { Case } from "../harness.js";
import { fractionPercentOracle, parenthesesOracle, perimeterOracle, repeatingOracle } from "../oracles/extra.js";

/** Grouping signs, repeating decimals, fractions and percentages, perimeter of polygons (grades 6-7). */
export const extraCases: Case[] = [
  // Answers are groupings (choice), whole numbers (open) or pairs (match): no decimals to measure.
  {
    def: parentheses,
    oracle: parenthesesOracle,
    minDistinct: [1750, 1770, 1770, 1800, 1800],
    formatMinDistinct: { open: [1650, 1680, 1680, 1800, 1800], match: [1800, 1800, 1800, 1800, 1800] },
  },
  {
    def: repeatingDecimals,
    oracle: repeatingOracle,
    minDistinct: [105, 650, 760, 1350, 1570],
    formatMinDistinct: { choice: [135, 800, 1040, 1550, 1670], "true-false": [135, 800, 1040, 1550, 1670] },
    kindParam: "direction",
    kinds: { 0: ["to-fraction"], 1: ["to-fraction"], 2: ["to-fraction"], 3: ["to-fraction"], 4: ["to-fraction"] },
    rigor: { reach: [[1, 1], [1, 0.85], [2, 0.95], [2, 0.3], [2, 0.6]], maxPlaces: [1, 2, 3, 3, 4], maxTrivial: 0 },
  },
  {
    def: fractionPercent,
    oracle: fractionPercentOracle,
    minDistinct: [59, 255, 500, 640, 480],
    formatMinDistinct: { match: [1800, 1800, 1800, 1800, 1800] },
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [2, 0.35], [2, 0.25]], maxPlaces: [1, 1, 1, 2, 2], maxTrivial: 0.04 },
    kindParam: "direction",
    kinds: { 0: ["to-fraction", "to-percent"], 1: ["to-fraction", "to-percent"], 2: ["to-fraction", "to-percent"], 3: ["to-fraction", "to-percent"], 4: ["to-fraction", "to-percent"] },
  },
  {
    def: polygonPerimeter,
    oracle: perimeterOracle,
    minDistinct: [450, 940, 1390, 1360, 1290],
    rigor: { reach: [[0, 1], [0, 1], [1, 0.9], [1, 0.4], [2, 0.4]], maxPlaces: [0, 0, 1, 1, 2], maxTrivial: 0 },
    kinds: { 0: ["rectangle", "triangle"], 1: ["regular", "l-shape"], 2: ["regular", "rectangle", "triangle", "l-shape"], 3: ["l-missing", "rect-inverse"], 4: ["mixed-units", "regular-inverse"] },
  },
];
