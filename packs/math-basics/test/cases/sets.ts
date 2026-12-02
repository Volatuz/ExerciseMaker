import {
  fractionLikeUnlike,
  fractionProperImproper,
  setCardinality,
  setComprehensionToExtension,
  setExtensionToComprehension,
  setInclusion,
  setMembership,
  setOperations,
  setVennProblems,
} from "../../src/index.js";
import type { Case, RigorSpec } from "../harness.js";
import {
  cardinalityOracle,
  comprehensionToExtensionOracle,
  extensionToComprehensionOracle,
  inclusionOracle,
  likeUnlikeOracle,
  membershipOracle,
  operationsOracle,
  properImproperOracle,
  vennOracle,
} from "../oracles/sets.js";

/** Whole numbers only, and never an answer copied from the problem. */
const whole = (levels: number): RigorSpec => ({ reach: Array.from({ length: levels }, () => [0, 1] as [number, number]), maxPlaces: Array(levels).fill(0), maxTrivial: 0 });

/** Kinds of fractions and sets (grade 6). */
export const setCases: Case[] = [
  { def: fractionProperImproper, oracle: properImproperOracle, minDistinct: [1800, 1800, 1800] },
  { def: fractionLikeUnlike, oracle: likeUnlikeOracle, minDistinct: [1800, 1800, 1800] },
  { def: setExtensionToComprehension, oracle: extensionToComprehensionOracle, minDistinct: [350, 800, 1050] },
  { def: setComprehensionToExtension, oracle: comprehensionToExtensionOracle, minDistinct: [750, 1600, 1700], formatMinDistinct: { "multi-select": [1800, 1800, 1800] } },
  { def: setCardinality, oracle: cardinalityOracle, minDistinct: [1800, 1800, 1800] },
  { def: setMembership, oracle: membershipOracle, minDistinct: [1800, 1800, 1800] },
  { def: setInclusion, oracle: inclusionOracle, minDistinct: [1800, 1800, 1800] },
  { def: setOperations, oracle: operationsOracle, minDistinct: [1800, 1800, 1800, 1800, 1800], kinds: { 0: ["union", "intersection"], 1: ["difference", "union-intersection"], 2: ["complement", "difference"], 3: ["two-operations"], 4: ["complement-of-operation", "with-complement", "symmetric-difference"] } },
  { def: setVennProblems, oracle: vennOracle, minDistinct: [1800, 1800, 1800, 1800, 1800], kinds: { 0: ["onlyA", "onlyB"], 1: ["neither", "union", "exactlyOne"], 2: ["both", "exactlyOne"], 3: ["onlyA", "neither"], 4: ["exactlyOne", "exactlyTwo", "atLeastTwo"] }, rigor: whole(5) },
];
