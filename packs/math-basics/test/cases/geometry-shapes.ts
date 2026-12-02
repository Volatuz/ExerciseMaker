import { scaleFactor, solidsEuler, symmetryAxes } from "../../src/index.js";
import type { Case } from "../harness.js";
import { scaleFactorOracle, solidsEulerOracle, symmetryAxesOracle } from "../oracles/geometry-shapes.js";

const whole = (levels: number): [number, number][] => Array.from({ length: levels }, () => [0, 1] as [number, number]);

/** Faces, vertices and edges (Euler), axes of symmetry, and scale factors (grades 6-7). */
export const geometryShapesCases: Case[] = [
  {
    // Few distinct questions at level 1 (prisms and pyramids with 3 to 12 sides, three counts each) and level 4
    // (the polyhedra are real ones, from a fixed list).
    def: solidsEuler,
    oracle: solidsEulerOracle,
    minDistinct: [600, 170, 280, 650, 240],
    kinds: { 0: ["prism", "pyramid"], 1: ["prism", "pyramid"], 2: ["euler"], 3: ["prism-inverse", "pyramid-inverse"], 4: ["faces"] },
    rigor: { reach: whole(5), maxPlaces: [0, 0, 0, 0, 0] },
  },
  {
    // The count of axes is read from the drawing. 0 and 1 are real answers here (a parallelogram, a pinwheel),
    // and a regular polygon has as many axes as sides, a number the parameters hold: the trivial-answer measure
    // does not apply to this exercise.
    def: symmetryAxes,
    oracle: symmetryAxesOracle,
    minDistinct: [1200, 700, 1400, 1700, 1700],
    kinds: { 0: ["basic"], 1: ["regular", "star"], 2: ["grid", "marked"], 3: ["grid", "pinwheel", "marked"], 4: ["sectors"] },
    rigor: { reach: whole(5), maxPlaces: [1, 0, 0, 0, 0], maxTrivial: 1 },
  },
  {
    // Fractional scale factors (1/2, 3/2, 1/4...) from level 1.
    def: scaleFactor,
    oracle: scaleFactorOracle,
    minDistinct: [1100, 1450, 1300, 1450, 1450],
    kinds: { 0: ["find-side"], 1: ["find-factor", "find-side"], 2: ["perimeter", "perimeter-original"], 3: ["area", "area-original"], 4: ["factor-from-area", "perimeter-from-area"] },
    rigor: { reach: [[0, 1], [1, 0.3], [1, 0.3], [1, 0.3], [1, 0.25]], maxPlaces: [0, 2, 2, 3, 3] },
  },
];
