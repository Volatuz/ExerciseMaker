import { centralTendency, combinations, geometricMean, harmonicMean, linearEquations, permutations, probability, quadraticMean, range, slopeTwoPoints } from "../../src/index.js";
import type { Case } from "../harness.js";
import {
  centralOracle,
  combinationsOracle,
  geometricMeanOracle,
  harmonicMeanOracle,
  linearOracle,
  permutationsOracle,
  probabilityOracle,
  quadraticMeanOracle,
  rangeOracle,
  slopeOracle,
} from "../oracles/core.js";

export const coreCases: Case[] = [
  { def: combinations, oracle: combinationsOracle, minDistinct: [12, 30, 150], kinds: { all: ["atleast", "context", "diagonals", "groups", "notation", "pairs", "unknown"] } },
  { def: linearEquations, oracle: linearOracle, minDistinct: [300, 800, 800, 1200, 1500] },
  // Horizontal and vertical lines at level 2 only.
  { def: slopeTwoPoints, oracle: slopeOracle, minDistinct: [150, 400, 600], kindParam: "case", kinds: { 0: ["general"], 1: ["general"], 2: ["general", "horizontal", "vertical"] } },
  {
    def: geometricMean,
    oracle: geometricMeanOracle,
    minDistinct: [500, 1500, 1500, 1800, 1800],
    // Level 0's exact answer is sometimes one of the data values.
    rigor: { reach: [[0, 1], [2, 0.8], [2, 0.8], [3, 0.85], [4, 0.85]], maxPlaces: [0, 2, 2, 3, 4], maxTrivial: 0.25 },
  },
  {
    def: harmonicMean,
    oracle: harmonicMeanOracle,
    minDistinct: [500, 1500, 1500, 1800, 1800],
    // Level 0's exact answer is sometimes one of the data values.
    rigor: { reach: [[0, 1], [2, 0.8], [2, 0.8], [3, 0.85], [4, 0.85]], maxPlaces: [0, 2, 2, 3, 4], maxTrivial: 0.25 },
  },
  {
    def: quadraticMean,
    oracle: quadraticMeanOracle,
    minDistinct: [300, 1500, 1500, 1800, 1800],
    // Level 0's exact answer is sometimes one of the data values.
    rigor: { reach: [[0, 1], [2, 0.8], [2, 0.8], [3, 0.85], [4, 0.85]], maxPlaces: [0, 2, 2, 3, 4], maxTrivial: 0.25 },
  },
  // The missing-value kind at level 2 only.
  {
    def: centralTendency,
    oracle: centralOracle,
    minDistinct: [1500, 1500, 1500, 1900, 1900],
    kinds: { 0: ["mean", "median", "mode"], 1: ["mean", "median", "mode"], 2: ["mean", "median", "missing"], 3: ["mean", "median", "missing"], 4: ["mean", "median", "missing"] },
    // Up to level 2 answers are small integers that often appear in the data (a median, a mode): that is the point.
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [2, 0.9], [3, 0.9]], maxPlaces: [0, 0, 0, 3, 4], maxTrivial: 1 },
  },
  // Negative temperatures from level 1, unknown extremes at level 2.
  { def: range, oracle: rangeOracle, minDistinct: [1500, 1500, 1500], kinds: { 0: ["basic"], 1: ["temps"], 2: ["greater", "smaller", "temps"] } },
  { def: probability, oracle: probabilityOracle, minDistinct: [800, 1000, 1100] },
  { def: permutations, oracle: permutationsOracle, minDistinct: [20, 70, 300], kinds: { all: ["arrange", "codes", "podium", "repeated", "together", "unknown"] } },
];
