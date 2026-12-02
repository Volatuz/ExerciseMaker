import { percentChange, proportionalSharing, ratios, scales, simpleInterest, variationType } from "../../src/index.js";
import type { Case, RigorSpec } from "../harness.js";
import { percentChangeOracle, ratiosOracle, scaleOracle, sharingOracle, simpleInterestOracle, variationTypeOracle } from "../oracles/ratios.js";

const whole = (levels: number): [number, number][] => Array.from({ length: levels }, () => [0, 1] as [number, number]);
/** Whole-number answers at every level, never copied from the question. */
const noDecimals = (levels: number): RigorSpec => ({ reach: whole(levels), maxPlaces: Array(levels).fill(0) });

/** Ratios, scales, proportional sharing, simple interest, percentage change and kinds of variation (grades 6-7). */
export const ratiosCases: Case[] = [
  {
    // Level 2 reaches thousandths in the proportion; levels 3 (whole quantities) and 4 (ratios) bound the reach.
    def: ratios,
    oracle: ratiosOracle,
    minDistinct: [600, 1200, 1500, 1000, 800],
    kinds: { 0: ["simplify"], 1: ["missing"], 2: ["missing-decimal"], 3: ["other-part", "from-difference"], 4: ["simplify-decimal", "simplify-fraction"] },
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [0, 1], [1, 0.8]], maxPlaces: [0, 0, 3, 0, 2] },
  },
  {
    def: scales,
    oracle: scaleOracle,
    minDistinct: [200, 500, 350, 1200, 1200],
    kinds: { 0: ["plan-to-real"], 1: ["real-to-map"], 2: ["find-scale-map", "find-scale-plan"], 3: ["map-to-real-km"], 4: ["real-area", "rescale"] },
    rigor: { reach: [[1, 0.2], [1, 0.3], [1, 0.15], [2, 0.75], [2, 0.25]], maxPlaces: [1, 1, 1, 4, 4] },
  },
  {
    def: proportionalSharing,
    oracle: sharingOracle,
    minDistinct: [1200, 1500, 1500, 1200, 1500],
    kinds: { 0: ["direct-2"], 1: ["direct-3"], 2: ["direct-data"], 3: ["inverse-2"], 4: ["inverse-3"] },
    rigor: noDecimals(5),
  },
  {
    // Level 4 shows monthly rates such as 1.5 %.
    def: simpleInterest,
    oracle: simpleInterestOracle,
    minDistinct: [1200, 1200, 1200, 1200, 1500],
    kinds: { 0: ["interest"], 1: ["amount"], 2: ["months", "monthly-rate"], 3: ["find-rate", "find-time"], 4: ["capital-from-interest", "capital-from-amount"] },
    rigor: { reach: [...whole(4), [1, 0.2]], maxPlaces: [0, 0, 0, 0, 1] },
  },
  {
    // Level 3 combines two changes (a handful of percentages, so fewer distinct questions).
    def: percentChange,
    oracle: percentChangeOracle,
    minDistinct: [800, 800, 1000, 250, 1500],
    kinds: { 0: ["increase"], 1: ["decrease"], 2: ["increase", "decrease"], 3: ["successive"], 4: ["rounded-increase", "rounded-decrease"] },
    rigor: { reach: [[0, 1], [0, 1], [1, 1], [1, 0.25], [1, 0.85]], maxPlaces: [0, 0, 1, 2, 1] },
  },
  {
    def: variationType,
    oracle: variationTypeOracle,
    minDistinct: [1000, 800, 1200, 1200, 300],
    kinds: { 0: ["direct"], 1: ["inverse"], 2: ["direct", "inverse", "neither-linear", "neither-constant-sum"], 3: ["direct", "inverse", "neither-linear", "neither-constant-sum"], 4: ["direct", "inverse", "neither-linear"] },
    rigor: { reach: whole(5), maxPlaces: [0, 0, 0, 2, 0] },
  },
];
