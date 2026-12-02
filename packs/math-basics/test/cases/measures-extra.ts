import { areaUnits, massUnits, timeSexagesimal, volumeCapacity } from "../../src/index.js";
import type { Case } from "../harness.js";
import { areaUnitsOracle, massOracle, timeSexagesimalOracle, volumeCapacityOracle } from "../oracles/measures-extra.js";

/** Units of area, volume and capacity, mass, and time and angles in base 60 (grades 6-7). */
export const measuresExtraCases: Case[] = [
  {
    // Each step is a factor of 100, so two or three steps reach millionths.
    def: areaUnits,
    oracle: areaUnitsOracle,
    minDistinct: [1100, 1400, 1400, 1400, 1400],
    kinds: { 0: ["adjacent"], 1: ["multi-step"], 2: ["agrarian"], 3: ["sum"], 4: ["rectangle"] },
    rigor: { reach: [[1, 0.3], [2, 0.55], [2, 0.55], [2, 0.45], [2, 0.4]], maxPlaces: [2, 6, 6, 4, 4] },
  },
  {
    // Cubic units go 1000 per step (level 1 reaches hundred-millionths); the tank problems have answers in litres or minutes.
    def: volumeCapacity,
    oracle: volumeCapacityOracle,
    minDistinct: [1400, 1400, 1400, 1300, 1300],
    kinds: { 0: ["capacity"], 1: ["volume"], 2: ["volume-capacity"], 3: ["tank"], 4: ["fill-time", "bottles"] },
    rigor: { reach: [[1, 0.7], [1, 0.8], [1, 0.75], [1, 0.6], [1, 0.25]], maxPlaces: [4, 8, 5, 2, 1] },
  },
  {
    def: massUnits,
    oracle: massOracle,
    minDistinct: [1000, 1400, 700, 500, 1100],
    kinds: { 0: ["metric-common"], 1: ["metric"], 2: ["libra"], 3: ["arroba"], 4: ["price", "mixed"] },
    rigor: { reach: [[1, 0.45], [1, 0.75], [1, 0.4], [1, 0.5], [1, 0.4]], maxPlaces: [3, 5, 2, 3, 2] },
  },
  {
    // Whole numbers of hours, minutes and seconds; the difficulty is in carrying and borrowing in base 60.
    def: timeSexagesimal,
    oracle: timeSexagesimalOracle,
    minDistinct: [1200, 1400, 1400, 1400, 1400],
    kinds: { 0: ["to-minutes", "to-seconds"], 1: ["split"], 2: ["add"], 3: ["subtract", "clock"], 4: ["angle-add", "angle-subtract", "angle-multiply"] },
    rigor: { reach: [[0, 1], [0, 1], [0, 1], [0, 1], [0, 1]], maxPlaces: [0, 0, 0, 0, 0] },
  },
];
