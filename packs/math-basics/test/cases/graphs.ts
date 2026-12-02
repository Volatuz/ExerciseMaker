import { barChart, decimalFromGrid, decimalNumberLine, fractionFromPicture, histogram, lineChart, pieChart } from "../../src/index.js";
import type { Case, RigorSpec } from "../harness.js";
import { barChartOracle, fromPictureOracle, gridOracle, histogramOracle, lineChartOracle, numberLineOracle, pieChartOracle } from "../oracles/graphs.js";

/**
 * Whole-number answers. Reading a chart means copying a value the figure shows (a bar, a point, a sector), and the
 * values sit in params for the variety checks, so the "copied from the question" share cannot apply here.
 */
const chartRigor = (levels: number): RigorSpec => ({ reach: Array.from({ length: levels }, () => [0, 1] as [number, number]), maxPlaces: Array(levels).fill(0), maxTrivial: 1 });

/** Fractions and decimals read from pictures, and statistical charts (grades 6-7). */
export const graphCases: Case[] = [
  { def: fractionFromPicture, oracle: fromPictureOracle, minDistinct: [56, 175, 280, 81, 230], kinds: { 0: ["bar"], 1: ["circle"], 2: ["grid"], 3: ["bars"], 4: ["circle", "grid"] }, rigor: { reach: [[0, 1], [0, 1], [0, 1], [0, 1], [0, 1]], maxPlaces: [0, 0, 0, 0, 0], maxTrivial: 0 } },
  { def: decimalFromGrid, oracle: gridOracle, minDistinct: [24, 230, 230, 450], kinds: { 0: ["tenths"], 1: ["columns"], 2: ["scattered"], 3: ["wholes"] }, rigor: { reach: [[1, 1], [2, 1], [2, 1], [2, 1]], maxPlaces: [1, 2, 2, 2], maxTrivial: 0 } },
  {
    // Level 3 is about working out the size of a mark (0.2, 0.25, 0.05); only the quarter and twentieth lines need hundredths.
    def: decimalNumberLine,
    oracle: numberLineOracle,
    minDistinct: [8, 72, 610, 280, 360],
    kinds: { 0: ["tenths"], 1: ["tenths"], 2: ["hundredths"], 3: ["fifths", "quarters", "twentieths"], 4: ["negative-tenths", "negative-hundredths"] },
    rigor: { reach: [[1, 1], [1, 1], [2, 1], [2, 0.25], [2, 0.5]], maxPlaces: [1, 1, 2, 2, 2], maxTrivial: 0 },
  },
  { def: barChart, oracle: barChartOracle, minDistinct: [1800, 1800, 1800, 1800, 1800], kinds: { 0: ["read"], 1: ["read", "more"], 2: ["more", "both"], 3: ["total"], 4: ["percent", "mean"] }, rigor: chartRigor(5) },
  { def: lineChart, oracle: lineChartOracle, minDistinct: [1800, 1800, 1800, 1800, 1800], kinds: { 0: ["read"], 1: ["read", "change"], 2: ["range", "rise"], 3: ["total"], 4: ["mean"] }, rigor: chartRigor(5) },
  { def: pieChart, oracle: pieChartOracle, minDistinct: [1430, 1420, 1790, 1770, 1790], kinds: { 0: ["count"], 1: ["count"], 2: ["count"], 3: ["count", "percent"], 4: ["total", "more"] }, rigor: chartRigor(5) },
  { def: histogram, oracle: histogramOracle, minDistinct: [1790, 1790, 1790, 1790], kinds: { 0: ["class"], 1: ["below", "from"], 2: ["between", "total"], 3: ["percent"] }, rigor: chartRigor(4) },
];
