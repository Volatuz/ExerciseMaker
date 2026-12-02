/**
 * The pack's generators for the UI tests, plus one with a single level: no exercise in the pack has only one
 * level any more, but the app must still handle it (the level picker is then disabled). The metric-prefixes
 * exercise stands in for it, cut to its first level, so its id, taxonomy entry and messages stay real.
 */
import type { ExerciseDefinition } from "@exammaker/core";
import { generators as packGenerators } from "../src/app/setup.js";

export const SINGLE_LEVEL_ID = "measurement.metric-prefixes";

export const generators: ExerciseDefinition[] = packGenerators.map((g) => (g.id === SINGLE_LEVEL_ID ? { ...g, levels: 1 } : g));
