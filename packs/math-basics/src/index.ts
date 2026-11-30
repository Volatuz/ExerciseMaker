import type { ExerciseDefinition } from "@exammaker/core";
import en from "../locales/en.json";
import es from "../locales/es.json";
import { combinations } from "./combinations.js";
import { geometricMean } from "./geometric-mean.js";
import { harmonicMean } from "./harmonic-mean.js";
import { linearEquations } from "./linear-equations.js";
import { quadraticMean } from "./quadratic-mean.js";
import { slopeTwoPoints } from "./slope.js";

export const pack = {
  id: "math-basics",
  generators: [combinations, linearEquations, slopeTwoPoints, geometricMean, harmonicMean, quadraticMean] as ExerciseDefinition[],
  locales: { en, es } as Record<string, Record<string, string>>,
};

export { combinations, linearEquations, slopeTwoPoints, geometricMean, harmonicMean, quadraticMean };
