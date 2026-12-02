import { estimation, integerWordProblems, rationalNumberLine, rationalOrder, scientificNotation, sequences } from "../../src/index.js";
import type { Case, RigorSpec } from "../harness.js";
import { estimationOracle, integerWordProblemsOracle, rationalNumberLineOracle, rationalOrderOracle, scientificNotationOracle, sequencesOracle } from "../oracles/numbers-extra.js";

/** Integer (or fraction) answers with no decimals, never copied from the question. */
const noDecimals = (levels: number, maxTrivial = 0): RigorSpec => ({ reach: Array.from({ length: levels }, () => [0, 1] as [number, number]), maxPlaces: Array(levels).fill(0), maxTrivial });

/** Integers in context, rational numbers, scientific notation, sequences and estimation (grades 6-7). */
export const numbersExtraCases: Case[] = [
  {
    def: integerWordProblems,
    oracle: integerWordProblemsOracle,
    minDistinct: [1000, 1500, 1800, 1700, 1800],
    kinds: { 0: ["temp-change", "depth-change"], 1: ["bc-years", "temp-difference", "altitude-difference"], 2: ["account", "points", "temp-day"], 3: ["rate-temp", "rate-depth", "share-debt"], 4: ["mean-temp", "two-steps"] },
    rigor: noDecimals(5),
  },
  {
    // Level 1 uses tenths only; levels 3 and 4 tell numbers apart at the hundredths and thousandths.
    def: rationalOrder,
    oracle: rationalOrderOracle,
    minDistinct: [1800, 1800, 1800, 1800, 1800],
    rigor: { reach: [[1, 1], [1, 1], [2, 0.5], [2, 1], [3, 0.8]], maxPlaces: [2, 1, 3, 2, 3], maxTrivial: 0 },
  },
  {
    def: rationalNumberLine,
    oracle: rationalNumberLineOracle,
    minDistinct: [100, 100, 150, 120, 150],
    kinds: { 0: ["integers"], 1: ["halves-quarters"], 2: ["thirds-fifths"], 3: ["ends-only"], 4: ["negative-span"] },
    rigor: noDecimals(5, 0.05),
  },
  {
    def: scientificNotation,
    oracle: scientificNotationOracle,
    minDistinct: [200, 1000, 1000, 1500, 1500],
    kinds: { 0: ["to-sci-large"], 1: ["to-sci-large"], 2: ["to-sci-small"], 3: ["from-sci"], 4: ["product"] },
    // Levels 2 and 3 reach millionths and beyond; level 4 is about the exponents, with coefficients in hundredths or thousandths.
    rigor: { reach: [[1, 0.45], [2, 0.5], [3, 0.9], [3, 0.6], [3, 0.2]], maxPlaces: [1, 2, 9, 9, 3], maxTrivial: 0 },
  },
  {
    def: sequences,
    oracle: sequencesOracle,
    minDistinct: [500, 1500, 850, 1800, 900],
    kinds: { 0: ["arithmetic"], 1: ["decreasing", "missing"], 2: ["geometric", "decimal-step"], 3: ["nth-term", "position"], 4: ["second-order", "geometric-fraction"] },
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [0, 1], [0, 1]], maxPlaces: [0, 0, 2, 0, 0] },
  },
  {
    def: estimation,
    oracle: estimationOracle,
    minDistinct: [1500, 1800, 1800, 1800, 1800],
    kinds: { 0: ["sum-tens"], 1: ["diff-hundreds"], 2: ["product-leading"], 3: ["decimal-sum", "decimal-product"], 4: ["lead-product", "lead-quotient"] },
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [1, 1], [3, 1]], maxPlaces: [0, 0, 0, 2, 4], maxTrivial: 0.01 },
  },
];
