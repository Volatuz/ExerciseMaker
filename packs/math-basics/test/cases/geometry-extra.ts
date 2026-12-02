import { compositeArea, prismSurface, prismVolume, regularPolygonArea } from "../../src/index.js";
import type { Case } from "../harness.js";
import { compositeAreaOracle, prismSurfaceOracle, prismVolumeOracle, regularPolygonAreaOracle } from "../oracles/geometry-extra.js";

const whole = (levels: number): [number, number][] => Array.from({ length: levels }, () => [0, 1] as [number, number]);

/** Composite areas, regular polygons, and the volume and surface area of prisms (grades 6-7). */
export const geometryExtraCases: Case[] = [
  {
    // Whole measures first; level 3 has decimal measures and level 4 uses π ≈ 3.14.
    def: compositeArea,
    oracle: compositeAreaOracle,
    minDistinct: [1400, 1400, 1200, 1400, 1000],
    kinds: { 0: ["l-shape"], 1: ["u-shape", "t-shape"], 2: ["house"], 3: ["l-shape", "house"], 4: ["semicircle", "quarter-cut"] },
    rigor: { reach: [[0, 1], [0, 1], [1, 0.2], [2, 0.8], [2, 0.9]], maxPlaces: [0, 0, 1, 3, 3] },
  },
  {
    // The apothem is the real one rounded to tenths or hundredths, so every level has decimals.
    def: regularPolygonArea,
    oracle: regularPolygonAreaOracle,
    minDistinct: [450, 1100, 700, 700, 700],
    kinds: { 0: ["area"], 1: ["area-decimal"], 2: ["from-perimeter"], 3: ["find-apothem"], 4: ["find-side"] },
    rigor: { reach: [[1, 0.9], [1, 0.95], [1, 0.85], [1, 0.85], [1, 0.85]], maxPlaces: [2, 4, 3, 3, 3] },
  },
  {
    // Level 1 has decimal measures; the later levels are about the method (triangular base, a missing measure, a hole).
    def: prismVolume,
    oracle: prismVolumeOracle,
    minDistinct: [1000, 1400, 1300, 1100, 1400],
    kinds: { 0: ["box", "cube"], 1: ["box-decimal"], 2: ["triangular"], 3: ["missing-height", "cube-edge"], 4: ["hollow", "l-prism"] },
    rigor: { reach: whole(5), maxPlaces: [0, 3, 1, 1, 0] },
  },
  {
    def: prismSurface,
    oracle: prismSurfaceOracle,
    minDistinct: [450, 1300, 1300, 1300, 850],
    kinds: { 0: ["cube"], 1: ["box"], 2: ["lateral", "box-decimal"], 3: ["open-box"], 4: ["triangular"] },
    rigor: { reach: whole(5), maxPlaces: [2, 0, 2, 0, 0] },
  },
];
