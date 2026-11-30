import type { ExerciseDefinition } from "@exammaker/core";
import en from "../locales/en.json";
import es from "../locales/es.json";
import { centralTendency } from "./central-tendency.js";
import { combinations } from "./combinations.js";
import { geometricMean } from "./geometric-mean.js";
import { harmonicMean } from "./harmonic-mean.js";
import { permutations } from "./permutations.js";
import { probability } from "./probability.js";
import { range } from "./range.js";
import { linearEquations } from "./linear-equations.js";
import { quadraticMean } from "./quadratic-mean.js";
import { slopeTwoPoints } from "./slope.js";
import { taxonomy } from "./taxonomy.js";

export const pack = {
  id: "math-basics",
  generators: [combinations, linearEquations, slopeTwoPoints, geometricMean, harmonicMean, quadraticMean, centralTendency, range, probability, permutations] as ExerciseDefinition[],
  locales: { en, es } as Record<string, Record<string, string>>,
  taxonomy,
};

export { centralTendency, combinations, geometricMean, harmonicMean, linearEquations, permutations, probability, quadraticMean, range, slopeTwoPoints };
