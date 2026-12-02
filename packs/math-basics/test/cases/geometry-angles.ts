import { anglePairs, interiorAngles, parallelTransversal, triangleClassify } from "../../src/index.js";
import type { Case } from "../harness.js";
import { anglePairsOracle, interiorAnglesOracle, parallelTransversalOracle, triangleClassifyOracle } from "../oracles/geometry-angles.js";

/** Angle pairs, parallel lines and a transversal, interior angles, and classifying triangles (grades 6-7). */
export const geometryAnglesCases: Case[] = [
  {
    // Whole degrees first; half degrees (37.5°) from level 3.
    def: anglePairs,
    oracle: anglePairsOracle,
    minDistinct: [1500, 1900, 1900, 1300, 1400],
    kinds: { 0: ["complement", "supplement"], 1: ["around", "straight-two"], 2: ["three-lines", "around"], 3: ["complement", "supplement", "three-lines", "supp-of-comp", "comp-of-supp"], 4: ["ratio", "difference", "around"] },
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [1, 0.95], [1, 0.4]], maxPlaces: [0, 0, 0, 1, 1] },
  },
  {
    // Level 4 repeats the zigzag and the triangle with half degrees.
    def: parallelTransversal,
    oracle: parallelTransversalOracle,
    minDistinct: [1400, 1800, 1800, 1800, 1800],
    kinds: { 0: ["supplementary"], 1: ["bend"], 2: ["triangle", "bend"], 3: ["bend-obtuse", "bend-reverse", "triangle"], 4: ["bend", "bend-obtuse", "triangle"] },
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [0, 1], [1, 0.95]], maxPlaces: [0, 0, 0, 0, 1] },
  },
  {
    // Level 4 has only 18 regular polygons (those whose angles are exact to a tenth of a degree), two questions each.
    def: interiorAngles,
    oracle: interiorAnglesOracle,
    minDistinct: [1800, 1500, 950, 1800, 100],
    kinds: { 0: ["triangle"], 1: ["iso-base", "iso-apex"], 2: ["sum", "exterior"], 3: ["quadrilateral", "pentagon"], 4: ["regular-angle", "regular-sides"] },
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [0, 1], [1, 0.15]], maxPlaces: [0, 0, 0, 0, 1] },
  },
  {
    def: triangleClassify,
    oracle: triangleClassifyOracle,
    minDistinct: [1900, 1900, 1900, 1900, 1900],
    kinds: { 0: ["sides"], 1: ["angles"], 2: ["angles-two"], 3: ["inequality"], 4: ["both"] },
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [0, 1], [0, 1]], maxPlaces: [0, 0, 0, 0, 0] },
  },
];
