import { integerDivisibility, integerDivisionRemainder, meanMedianMode, metricPrefixes } from "../../src/index.js";
import type { Case } from "../harness.js";
import { divisibilityOracle, divisionRemainderOracle, meanMedianModeOracle, metricPrefixOracle } from "../oracles/more.js";

/** Generators with 1, 2, 4 and 5 levels, and answer types other than choice by default. */
export const moreCases: Case[] = [
  { def: integerDivisibility, oracle: divisibilityOracle, minDistinct: [1500, 1500, 1800, 1800, 1800] },
  { def: integerDivisionRemainder, oracle: divisionRemainderOracle, minDistinct: [600, 1500, 1500, 1900], kinds: { 0: ["plain"], 1: ["plain"], 2: ["word"], 3: ["plain"] } },
  { def: meanMedianMode, oracle: meanMedianModeOracle, minDistinct: [1800, 1900], kinds: { 0: ["odd"], 1: ["even"] } },
  { def: metricPrefixes, oracle: metricPrefixOracle, minDistinct: [300], formatMinDistinct: { choice: [24], open: [24], "true-false": [24] } },
];
