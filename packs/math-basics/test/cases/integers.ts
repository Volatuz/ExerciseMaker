import { integerAbsoluteValue, integerAddSubtract, integerCompare, integerLogarithms, integerMultiplyDivide, integerOrderOfOperations, integerPowers, integerRoots } from "../../src/index.js";
import type { Case } from "../harness.js";
import { exprOracle } from "../oracles/exact.js";
import { compareOracle } from "../oracles/arithmetic.js";
import { powersOracle } from "../oracles/formats.js";

export const integerCases: Case[] = [
  { def: integerAddSubtract, oracle: exprOracle, minDistinct: [1500, 1900, 1900, 1900, 1900] },
  { def: integerMultiplyDivide, oracle: exprOracle, minDistinct: [500, 1500, 1500] },
  { def: integerOrderOfOperations, oracle: exprOracle, minDistinct: [1000, 1800, 1800, 1800, 1800] },
  { def: integerAbsoluteValue, oracle: exprOracle, minDistinct: [800, 1800, 1800] },
  { def: integerCompare, oracle: compareOracle, minDistinct: [1500, 1900, 1900, 1900, 1900], kinds: { 0: ["greatest", "least"], 1: ["greatest", "least"], 2: ["position"], 3: ["position"], 4: ["position"] } },
  { def: integerPowers, oracle: powersOracle, minDistinct: [25, 50, 60], kinds: { 0: ["basic"], 1: ["minus-power", "negative-base", "zero"], 2: ["power-of-power", "product-quotient"] } },
  { def: integerRoots, oracle: exprOracle, minDistinct: [19, 15, 200], kinds: { 0: ["square"], 1: ["cube", "fourth"], 2: ["product", "sum"] } },
  { def: integerLogarithms, oracle: exprOracle, minDistinct: [10, 30, 60], kinds: { 0: ["basic"], 1: ["basic"], 2: ["negative", "sum", "unknown-base"] } },
];
