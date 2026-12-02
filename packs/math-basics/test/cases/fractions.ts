import {
  fractionAddSubtract,
  fractionCompare,
  fractionDivide,
  fractionEquivalent,
  fractionMixedNumbers,
  fractionMultiply,
  fractionOrderOfOperations,
  fractionPowersRoots,
  fractionSimplify,
  fractionWordProblems,
} from "../../src/index.js";
import type { Case } from "../harness.js";
import { compareOracle, equivalentOracle, fractionWordOracle, mixedOracle } from "../oracles/arithmetic.js";
import { simplifySelectOracle } from "../oracles/formats.js";
import { exprOracle } from "../oracles/exact.js";

export const fractionCases: Case[] = [
  { def: fractionEquivalent, oracle: equivalentOracle, minDistinct: [300, 600, 900], kinds: { 0: ["amplify"], 1: ["simplify"], 2: ["via-simplest"] } },
  { def: fractionSimplify, oracle: simplifySelectOracle, minDistinct: [100, 400, 1000] },
  { def: fractionCompare, oracle: compareOracle, minDistinct: [800, 1800, 1900, 1900, 1900], kinds: { 0: ["greatest", "least"], 1: ["greatest", "least"], 2: ["greatest", "least"], 3: ["greatest", "least"], 4: ["greatest", "least"] } },
  { def: fractionMixedNumbers, oracle: mixedOracle, minDistinct: [150, 150, 800], kinds: { 0: ["to-improper"], 1: ["to-mixed"], 2: ["to-improper", "to-mixed"] } },
  { def: fractionAddSubtract, oracle: exprOracle, minDistinct: [500, 1000, 1800, 1900, 1900] },
  { def: fractionMultiply, oracle: exprOracle, minDistinct: [500, 1000, 1800, 1800, 1800] },
  { def: fractionDivide, oracle: exprOracle, minDistinct: [500, 1000, 1500] },
  { def: fractionPowersRoots, oracle: exprOracle, minDistinct: [20, 60, 50], kinds: { 0: ["power"], 1: ["negative-base", "negative-exponent", "zero"], 2: ["cube-root", "square-root"] } },
  { def: fractionOrderOfOperations, oracle: exprOracle, minDistinct: [800, 1500, 1500, 1800, 1800] },
  { def: fractionWordProblems, oracle: fractionWordOracle, minDistinct: [300, 300, 300], kinds: { 0: ["of-quantity"], 1: ["remaining"], 2: ["of-remaining", "whole"] } },
];
