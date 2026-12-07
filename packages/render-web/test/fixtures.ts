/**
 * The pack's generators for the UI tests, with two cut down: no exercise in the pack has only one or two levels
 * any more, but the app must still handle any count from 1 to 5 (with one level the picker is disabled). The
 * metric-prefixes exercise stands in for a single level and mean-median-mode for two, each cut to its first
 * levels, so ids, taxonomy entries and messages stay real.
 */
import type { ExerciseDefinition, LevelCount } from "@exammaker/core";
import { generators as packGenerators } from "../src/app/setup.js";

export const SINGLE_LEVEL_ID = "measurement.metric-prefixes";
export const TWO_LEVEL_ID = "statistics.mean-median-mode";

const CUT: Record<string, LevelCount> = { [SINGLE_LEVEL_ID]: 1, [TWO_LEVEL_ID]: 2 };

export const generators: ExerciseDefinition[] = packGenerators.map((g) => (CUT[g.id] ? { ...g, levels: CUT[g.id]!, levelInfo: g.levelInfo?.slice(0, CUT[g.id]) } : g));
