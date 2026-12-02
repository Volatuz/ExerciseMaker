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

// Rigor per level, [k, share]: at least that share of the questions handle k or more decimal places. Levels 3 and 4
// ("Difícil" and "Muy difícil" in the five-level scale) reach ten-thousandths to millionths.
export const decimalCases: Case[] = [
  {
    def: fractionToDecimal,
    oracle: fractionToDecimalOracle,
    minDistinct: [50, 100, 200, 400, 600],
    rigor: { reach: [[2, 0.25], [3, 0.3], [4, 0.2], [5, 0.4], [6, 0.7]], maxPlaces: [2, 3, 4, 6, 7] },
  },
  {
    def: decimalToFraction,
    oracle: decimalToFractionOracle,
    minDistinct: [40, 500, 1000, 1500, 1500],
    rigor: { reach: [[2, 0.45], [3, 0.45], [4, 0.3], [5, 0.4], [6, 0.4]], maxPlaces: [2, 3, 4, 5, 6] },
  },
  {
    def: decimalPlaceValue,
    oracle: placeValueOracle,
    minDistinct: [500, 1500, 1800, 1800, 1800],
    kinds: { 0: ["value"], 1: ["digit", "value"], 2: ["digit", "value"], 3: ["digit", "value"], 4: ["digit", "value"] },
    // The "which digit" questions copy a digit of the number by design.
    rigor: { reach: [[2, 1], [3, 1], [4, 1], [5, 1], [6, 1]], maxPlaces: [2, 3, 4, 5, 6], maxTrivial: 0.25 },
  },
  {
    def: decimalCompare,
    oracle: compareOracle,
    minDistinct: [1800, 1800, 1800, 1800, 1800],
    // The answer is one of the numbers shown, by design.
    rigor: { reach: [[3, 0.8], [3, 0.8], [3, 0.8], [5, 0.6], [6, 0.6]], maxPlaces: [3, 3, 3, 5, 6], maxTrivial: 1 },
  },
  {
    def: decimalRounding,
    oracle: roundingOracle,
    minDistinct: [1500, 1800, 1900, 1900, 1900],
    kinds: { 0: ["round"], 1: ["round", "truncate"], 2: ["round", "truncate"], 3: ["round", "truncate"], 4: ["round", "truncate"] },
    rigor: { reach: [[2, 0.6], [3, 0.4], [4, 0.4], [5, 0.6], [6, 0.4]], maxPlaces: [3, 4, 5, 6, 7] },
  },
  {
    def: decimalAddSubtract,
    oracle: exprOracle,
    minDistinct: [1500, 1900, 1900, 1900, 1900],
    rigor: { reach: [[1, 1], [3, 0.6], [3, 0.7], [5, 0.55], [6, 0.6]], maxPlaces: [1, 3, 3, 5, 6] },
  },
  {
    def: decimalPowersOfTen,
    oracle: exprOracle,
    minDistinct: [1500, 1800, 1800, 1800, 1800],
    rigor: { reach: [[3, 0.25], [3, 0.5], [3, 0.6], [4, 0.5], [5, 0.45]], maxPlaces: [3, 6, 6, 6, 7] },
  },
  {
    def: decimalMultiply,
    oracle: exprOracle,
    minDistinct: [1000, 1800, 1800, 1800, 1800],
    rigor: { reach: [[2, 0.5], [3, 0.7], [3, 0.5], [5, 0.65], [6, 0.6]], maxPlaces: [2, 4, 4, 6, 7] },
  },
  {
    def: decimalDivide,
    oracle: exprOracle,
    minDistinct: [1000, 1800, 1800, 1800, 1800],
    rigor: { reach: [[2, 0.3], [3, 0.4], [3, 0.7], [5, 0.9], [6, 0.7]], maxPlaces: [2, 4, 4, 6, 7] },
  },
  {
    def: decimalUnitPrice,
    oracle: unitPriceOracle,
    minDistinct: [1500, 1800, 1800, 1800, 1800],
    kinds: { 0: ["unit"], 1: ["scale"], 2: ["best"], 3: ["unit-dec"], 4: ["best-dec"] },
    rigor: { reach: [[2, 0.45], [2, 0.35], [2, 0.55], [2, 0.85], [2, 0.95]], maxPlaces: [2, 2, 2, 3, 3] },
  },
];
