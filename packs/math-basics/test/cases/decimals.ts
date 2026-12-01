import {
  decimalAddSubtract,
  decimalCompare,
  decimalDivide,
  decimalMultiply,
  decimalPlaceValue,
  decimalPowersOfTen,
  decimalRounding,
  decimalToFraction,
  decimalUnitPrice,
  fractionToDecimal,
} from "../../src/index.js";
import type { Case } from "../harness.js";
import { compareOracle, decimalToFractionOracle, fractionToDecimalOracle, placeValueOracle, roundingOracle, unitPriceOracle } from "../oracles/arithmetic.js";
import { exprOracle } from "../oracles/exact.js";

export const decimalCases: Case[] = [
  { def: fractionToDecimal, oracle: fractionToDecimalOracle, minDistinct: [50, 100, 200] },
  { def: decimalToFraction, oracle: decimalToFractionOracle, minDistinct: [40, 500, 1000] },
  { def: decimalPlaceValue, oracle: placeValueOracle, minDistinct: [500, 1500, 1800], kinds: { 0: ["value"], 1: ["digit", "value"], 2: ["digit", "value"] } },
  { def: decimalCompare, oracle: compareOracle, minDistinct: [1800, 1800, 1800] },
  { def: decimalRounding, oracle: roundingOracle, minDistinct: [1500, 1800, 1900], kinds: { 0: ["round"], 1: ["round", "truncate"], 2: ["round", "truncate"] } },
  { def: decimalAddSubtract, oracle: exprOracle, minDistinct: [1500, 1900, 1900] },
  { def: decimalPowersOfTen, oracle: exprOracle, minDistinct: [1500, 1800, 1800] },
  { def: decimalMultiply, oracle: exprOracle, minDistinct: [1000, 1800, 1800] },
  { def: decimalDivide, oracle: exprOracle, minDistinct: [1000, 1800, 1800] },
  { def: decimalUnitPrice, oracle: unitPriceOracle, minDistinct: [1500, 1800, 1800], kinds: { 0: ["unit"], 1: ["scale"], 2: ["best"] } },
];
