import { integerDivisibility, integerDivisionRemainder, meanMedianMode, metricPrefixes } from "../../src/index.js";
import type { Case } from "../harness.js";
import { divisibilityOracle, divisionRemainderOracle, meanMedianModeOracle, metricPrefixOracle } from "../oracles/more.js";

/** Generators with 1, 2, 4 and 5 levels, and answer types other than choice by default. */
export const moreCases: Case[] = [
  { def: integerDivisibility, oracle: divisibilityOracle, minDistinct: [1500, 1500, 1800, 1800, 1800] },
  { def: integerDivisionRemainder, oracle: divisionRemainderOracle, minDistinct: [600, 1500, 1500, 1900], kinds: { 0: ["plain"], 1: ["plain"], 2: ["word"], 3: ["plain"] } },
  {
    def: meanMedianMode,
    oracle: meanMedianModeOracle,
    minDistinct: [1800, 1900, 1900, 1900],
    kinds: { 0: ["odd"], 1: ["even"], 2: ["even"], 3: ["odd", "even"] },
    rigor: { reach: [[0, 1], [1, 0.5], [2, 0.6], [3, 0.6]], maxPlaces: [0, 1, 4, 5] },
  },
  {
    def: metricPrefixes,
    oracle: metricPrefixOracle,
    minDistinct: [300, 600, 1000],
    formatMinDistinct: { choice: [24, 30, 40], open: [24, 30, 40], "true-false": [24, 30, 40] },
    // Level 1 reaches millionths (micro-), level 2 thousand-millionths (nano-).
    rigor: { reach: [[3, 0.7], [6, 0.5], [9, 0.4]], maxPlaces: [4, 7, 10] },
  },
];
