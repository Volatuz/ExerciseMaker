import {
  circleArea,
  circumference,
  distanceTwoPoints,
  imperialLength,
  metricLength,
  oneStepEquations,
  pythagorean,
  quadrilateralArea,
  ruleOfThreeCompound,
  ruleOfThreeDirect,
  ruleOfThreeInverse,
  triangleArea,
} from "../../src/index.js";
import type { Case } from "../harness.js";
import {
  circleAreaOracle,
  circumferenceOracle,
  distanceOracle,
  imperialOracle,
  metricOracle,
  oneStepOracle,
  pythagoreanOracle,
  quadrilateralAreaOracle,
  ruleOfThreeOracle,
  triangleAreaOracle,
} from "../oracles/measure.js";

export const measureCases: Case[] = [
  { def: oneStepEquations, oracle: oneStepOracle, minDistinct: [1700, 1800, 1800], kinds: { all: ["add", "sub", "mul", "div"] } },
  {
    def: ruleOfThreeDirect,
    oracle: ruleOfThreeOracle,
    minDistinct: [1500, 1700, 1800, 1900, 1900],
    rigor: { reach: [[0, 1], [0, 1], [1, 1], [3, 0.9], [5, 0.6]], maxPlaces: [0, 0, 2, 3, 6] },
  },
  {
    def: ruleOfThreeInverse,
    oracle: ruleOfThreeOracle,
    minDistinct: [1200, 1500, 1500, 1900, 1900],
    // Levels 0 and 1 keep their whole-number answers, some of which already appear in the question.
    rigor: { reach: [[0, 1], [0, 1], [1, 1], [3, 0.4], [4, 0.3]], maxPlaces: [0, 0, 2, 3, 4], maxTrivial: 0.25 },
  },
  { def: ruleOfThreeCompound, oracle: ruleOfThreeOracle, minDistinct: [1800, 1800, 1700], kinds: { 0: ["direct-direct"], 1: ["direct-inverse"], 2: ["inverse-inverse"] } },
  {
    def: metricLength,
    oracle: metricOracle,
    minDistinct: [1000, 1800, 1800, 1800, 1800],
    kinds: { 0: ["convert"], 1: ["convert"], 2: ["sum"], 3: ["convert"], 4: ["sum3"] },
    rigor: { reach: [[0, 1], [2, 0.3], [2, 0.2], [4, 0.4], [4, 0.4]], maxPlaces: [3, 4, 4, 7, 7] },
  },
  { def: imperialLength, oracle: imperialOracle, minDistinct: [500, 1000, 170], kinds: { 0: ["convert"], 1: ["convert"], 2: ["feet-inches"] } },
];

export const geometryCases: Case[] = [
  {
    def: pythagorean,
    oracle: pythagoreanOracle,
    minDistinct: [90, 240, 420, 1200, 1800],
    kinds: { 0: ["hypotenuse"], 1: ["leg"], 2: ["word-hyp", "word-leg"], 3: ["hypotenuse", "leg"], 4: ["hypotenuse", "leg"] },
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [2, 0.8], [3, 0.8]], maxPlaces: [0, 0, 0, 2, 3] },
  },
  {
    def: distanceTwoPoints,
    oracle: distanceOracle,
    minDistinct: [1400, 1700, 1700, 1700, 1800],
    // Levels 0 and 1 include horizontal and vertical segments, whose length can be read off the points.
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [2, 0.8], [3, 0.8]], maxPlaces: [0, 0, 0, 2, 3], maxTrivial: 0.45 },
  },
  {
    def: triangleArea,
    oracle: triangleAreaOracle,
    minDistinct: [1000, 1600, 1600, 1900, 1900],
    kinds: { 0: ["base-height"], 1: ["base-height", "right"], 2: ["find-height", "find-base"], 3: ["base-height", "right"], 4: ["base-height", "right", "find-height", "find-base"] },
    rigor: { reach: [[0, 1], [1, 0.3], [1, 0.15], [3, 0.5], [4, 0.5]], maxPlaces: [0, 1, 1, 4, 5], maxTrivial: 0.15 },
  },
  {
    def: quadrilateralArea,
    oracle: quadrilateralAreaOracle,
    minDistinct: [900, 1500, 1600, 1900, 1900],
    kinds: {
      0: ["square", "rectangle"],
      1: ["parallelogram", "rhombus"],
      2: ["trapezoid", "rectangle-side"],
      3: ["square", "rectangle", "parallelogram", "rhombus", "trapezoid"],
      4: ["rectangle", "parallelogram", "rhombus", "trapezoid", "rectangle-side"],
    },
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [2, 0.85], [3, 0.6]], maxPlaces: [0, 1, 1, 3, 5], maxTrivial: 0.1 },
  },
  { def: circleArea, oracle: circleAreaOracle, minDistinct: [140, 210, 270], kinds: { 0: ["radius"], 1: ["diameter"], 2: ["semicircle", "find-radius"] } },
  { def: circumference, oracle: circumferenceOracle, minDistinct: [160, 310, 320], kinds: { 0: ["radius"], 1: ["diameter"], 2: ["semicircle", "find-diameter"] } },
];
