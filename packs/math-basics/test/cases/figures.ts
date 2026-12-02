import { angleClassify, angleMeasure, convexConcave, coordinates, polygonIdentify, reflection, rotation, translation } from "../../src/index.js";
import type { Case, RigorSpec } from "../harness.js";
import { angleClassifyOracle, angleMeasureOracle, convexConcaveOracle, coordinatesOracle, polygonIdentifyOracle, reflectionOracle, rotationOracle, translationOracle } from "../oracles/figures.js";

/** Whole numbers only, and never an answer copied from the problem. */
const whole = (levels: number): RigorSpec => ({ reach: Array.from({ length: levels }, () => [0, 1] as [number, number]), maxPlaces: Array(levels).fill(0), maxTrivial: 0 });

/** Geometry read from figures and isometries on the coordinate plane (grades 6-7). */
export const figureCases: Case[] = [
  { def: coordinates, oracle: coordinatesOracle, minDistinct: [400, 940, 1000, 1400, 1340], kinds: { 0: ["read"], 1: ["read", "which"], 2: ["read", "which"], 3: ["read", "which"], 4: ["read", "which"] }, rigor: whole(5) },
  {
    def: angleMeasure,
    oracle: angleMeasureOracle,
    minDistinct: [45, 95, 660, 920, 1720],
    kinds: { 0: ["from-right"], 1: ["from-right", "from-left"], 2: ["from-right", "from-left"], 3: ["free"], 4: ["free"] },
    // Up to level 2 one side lies on a zero, so the answer is the other side's reading, which params.rays records for
    // the oracle: the "copied from the question" test cannot apply. The student only sees the protractor.
    rigor: { ...whole(5), maxTrivial: 1 },
  },
  { def: angleClassify, oracle: angleClassifyOracle, minDistinct: [1800, 1800, 1800], formatMinDistinct: { match: [1420, 1780, 1800] }, kinds: { 0: ["acute", "right", "obtuse"], 1: ["acute", "right", "obtuse", "straight"], 2: ["acute", "right", "obtuse", "straight", "reflex", "full"] } },
  { def: polygonIdentify, oracle: polygonIdentifyOracle, minDistinct: [1500, 1800, 1750], kinds: { 0: ["regular"], 1: ["irregular"], 2: ["regular", "irregular"] } },
  { def: convexConcave, oracle: convexConcaveOracle, minDistinct: [1780, 1800, 1800], formatMinDistinct: { choice: [1060, 1530, 1690], "true-false": [1060, 1530, 1690] }, kinds: { all: ["find-concave", "find-convex"] } },
  { def: reflection, oracle: reflectionOracle, minDistinct: [190, 1260, 1730, 1330, 1780], kinds: { 0: ["axis-point"], 1: ["axis-shape"], 2: ["line"], 3: ["diagonal"], 4: ["double"] }, rigor: whole(5) },
  { def: translation, oracle: translationOracle, minDistinct: [1630, 1780, 1790, 1770, 1790], kinds: { 0: ["words"], 1: ["vector"], 2: ["arrow"], 3: ["find-vector"], 4: ["two", "inverse"] }, rigor: whole(5) },
  { def: rotation, oracle: rotationOracle, minDistinct: [110, 1030, 1450, 1800, 1800], kinds: { 0: ["half"], 1: ["ccw90"], 2: ["cw90", "ccw270", "cw270"], 3: ["center"], 4: ["vertex"] }, rigor: whole(5) },
];
