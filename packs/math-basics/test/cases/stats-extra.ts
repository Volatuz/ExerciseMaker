import { experimentalProbability, frequencyMean, frequencyTable, multiplicationPrinciple, populationSample } from "../../src/index.js";
import type { Case } from "../harness.js";
import { experimentalOracle, frequencyMeanOracle, frequencyTableOracle, multiplicationPrincipleOracle, populationSampleOracle } from "../oracles/stats-extra.js";

const whole = (levels: number): [number, number][] => Array.from({ length: levels }, () => [0, 1] as [number, number]);
const STUDIES = ["sleep", "transport", "fruit", "phones", "voters", "bulbs", "fish", "trees", "readers", "sport", "shoes", "water"];

/** Frequency tables, the mean of a frequency table, population and sample, counting, experimental probability (grades 6-7). */
export const statsExtraCases: Case[] = [
  {
    def: frequencyTable,
    oracle: frequencyTableOracle,
    minDistinct: [1800, 1800, 1800, 1800, 1800],
    kinds: { 0: ["absolute"], 1: ["cumulative", "missing"], 2: ["relative"], 3: ["percent", "cumulative-percent"], 4: ["from-relative", "missing-relative"] },
    rigor: { reach: [[0, 1], [0, 1], [1, 0.95], [1, 0.3], [1, 0.9]], maxPlaces: [0, 0, 3, 2, 3] },
  },
  {
    // Level 0 has a whole mean (a median between two values may still end in .5).
    def: frequencyMean,
    oracle: frequencyMeanOracle,
    minDistinct: [560, 1600, 1750, 1650, 1750],
    kinds: { 0: ["table"], 1: ["table"], 2: ["table"], 3: ["halves"], 4: ["grouped"] },
    rigor: { reach: [[0, 1], [1, 0.95], [2, 0.4], [2, 0.6], [2, 0.3]], maxPlaces: [1, 1, 2, 2, 2] },
  },
  {
    // A matching question: the kind is the study described.
    def: populationSample,
    oracle: populationSampleOracle,
    minDistinct: [1800, 1800, 1800],
    kinds: { all: STUDIES },
    rigor: { reach: whole(3), maxPlaces: [0, 0, 0] },
  },
  {
    // Few distinct questions at level 2: powers such as 2^5 or 4^3 are few.
    def: multiplicationPrinciple,
    oracle: multiplicationPrincipleOracle,
    minDistinct: [520, 1000, 85, 570, 330],
    kinds: { 0: ["two-stages"], 1: ["three-stages"], 2: ["coins", "coin-die", "quiz", "spinner"], 3: ["missing", "codes"], 4: ["or-and", "restricted"] },
    rigor: { reach: whole(5), maxPlaces: [0, 0, 0, 0, 0] },
  },
  {
    // The expected count (level 2) and the estimate from draws (level 4) are whole.
    def: experimentalProbability,
    oracle: experimentalOracle,
    minDistinct: [1800, 1800, 1700, 1800, 1400],
    kinds: { 0: ["face"], 1: ["event"], 2: ["expected", "event"], 3: ["compare", "event"], 4: ["estimate", "compare"] },
    rigor: { reach: [[1, 1], [1, 1], [1, 0.4], [1, 0.95], [1, 0.3]], maxPlaces: [3, 3, 3, 3, 3] },
  },
];
