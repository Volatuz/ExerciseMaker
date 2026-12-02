import { castillaLength, decimalWordProblems, decimalWordsToNumber, percentProblems, summation, variableTypes } from "../../src/index.js";
import type { Case, RigorSpec } from "../harness.js";
import { castillaOracle, decimalWordProblemsOracle, percentOracle, summationOracle, variableTypesOracle, wordsToNumberOracle } from "../oracles/applied.js";

/** Whole numbers only, and never an answer copied from the problem. */
const whole = (levels: number): RigorSpec => ({ reach: Array.from({ length: levels }, () => [0, 1] as [number, number]), maxPlaces: Array(levels).fill(0), maxTrivial: 0 });

/** Castilian units, variables, sums, percentages, decimals in words and in problems (grades 6-7). */
export const appliedCases: Case[] = [
  {
    def: castillaLength,
    oracle: castillaOracle,
    minDistinct: [500, 110, 450, 650, 1800],
    kinds: { 0: ["to-vara", "from-vara"], 1: ["vara"], 2: ["cuarta", "pie", "pulgada"], 3: ["m-to-vara", "legua"], 4: ["legua-vara"] },
    rigor: { reach: [[0, 1], [3, 1], [3, 1], [4, 1], [7, 1]], maxPlaces: [1, 4, 4, 5, 7], maxTrivial: 0 },
  },
  { def: variableTypes, oracle: variableTypesOracle, minDistinct: [1800, 1800, 1800], formatMinDistinct: { match: [1700, 1700, 1700] } },
  { def: summation, oracle: summationOracle, minDistinct: [200, 1300, 280, 900, 800], kinds: { 0: ["constant", "linear"], 1: ["linear"], 2: ["square"], 3: ["square"], 4: ["cube", "product", "alternating"] }, rigor: whole(5) },
  {
    def: percentProblems,
    oracle: percentOracle,
    minDistinct: [480, 1700, 1500, 1650, 1700],
    kinds: { 0: ["of"], 1: ["discount", "discount-amount"], 2: ["what-percent", "vat", "surcharge"], 3: ["whole", "before-discount", "before-vat"], 4: ["two-discounts", "discount-vat"] },
    rigor: whole(5),
  },
  {
    def: decimalWordsToNumber,
    oracle: wordsToNumberOracle,
    minDistinct: [1050, 1600, 1700, 1700, 1550],
    kinds: { 0: ["tenths", "hundredths"], 1: ["hundredths", "thousandths"], 2: ["thousandths", "tenthousandths"], 3: ["hundredthousandths", "millionths"], 4: ["tenthousandths", "hundredthousandths", "millionths"] },
    rigor: { reach: [[1, 1], [2, 1], [3, 1], [5, 1], [5, 0.6]], maxPlaces: [2, 3, 4, 6, 6], maxTrivial: 0 },
  },
  {
    def: decimalWordProblems,
    oracle: decimalWordProblemsOracle,
    minDistinct: [1800, 1800, 1800, 1800, 1800],
    kinds: { 0: ["add"], 1: ["subtract"], 2: ["multiply"], 3: ["three"], 4: ["grouped"] },
    rigor: { reach: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1]], maxPlaces: [3, 3, 3, 3, 5], maxTrivial: 0 },
  },
];
