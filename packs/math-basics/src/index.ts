import type { ExerciseDefinition } from "@exammaker/core";
import en from "../locales/en.json";
import es from "../locales/es.json";
import { centralTendency } from "./central-tendency.js";
import { combinations } from "./combinations.js";
import { permutations } from "./permutations.js";
import { probability } from "./probability.js";
import { range } from "./range.js";
import { linearEquations } from "./linear-equations.js";
import { slopeTwoPoints } from "./slope.js";

export const pack = {
  id: "math-basics",
  generators: [combinations, linearEquations, slopeTwoPoints, centralTendency, range, probability, permutations] as ExerciseDefinition[],
  locales: { en, es } as Record<string, Record<string, string>>,
};

export { centralTendency, combinations, linearEquations, permutations, probability, range, slopeTwoPoints };
