import type { ExerciseDefinition, Pack, PackManifest } from "@exammaker/core";
import { kitMath } from "@exammaker/kit-math";
import manifest from "../pack.json";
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
import { locales } from "./locales.js";
import { integers } from "./integers.js";
import { fractions } from "./fractions.js";
import { decimals } from "./decimals.js";
import { proportionMeasure } from "./proportion-measure.js";
import { geometryMeasures } from "./geometry-measures.js";
import { divisibility } from "./divisibility.js";
import { meanMedianMode } from "./mean-median-mode.js";
import { metricPrefixes } from "./metric-prefixes.js";
import { numeration } from "./numeration.js";
import { numberTheory } from "./number-theory.js";
import { fractionTypes } from "./fraction-types.js";
import { sets } from "./sets.js";
import { measuresStats } from "./measures-stats.js";
import { percent } from "./percent.js";
import { decimalContext } from "./decimal-context.js";
import { geometryFigures } from "./geometry-figures.js";
import { transformations } from "./transformations.js";
import { graphs } from "./graphs.js";
import { numbersExtra } from "./numbers-extra.js";
import { ratiosPack } from "./ratios.js";
import { measuresExtra } from "./measures-extra.js";
import { geometryExtra } from "./geometry-extra.js";
import { geometryAngles } from "./geometry-angles.js";
import { geometryShapes } from "./geometry-shapes.js";
import { statsExtra } from "./stats-extra.js";
import { parentheses } from "./parentheses.js";
import { fractionPercent, repeatingDecimals } from "./conversions.js";
import { polygonPerimeter } from "./perimeter.js";
import { classify } from "./classification.js";

/**
 * The math pack for primary to upper secondary (built around Colombian grades 6 and 7). Its manifest is pack.json;
 * it predates key prefixes, so its message keys are not namespaced (`keyPrefixes: null`) and must never be renamed.
 */
export const pack: Pack = {
  manifest: manifest as PackManifest,
  // Every generator with its skills and the stage of each level (src/classification.ts).
  generators: classify([combinations, linearEquations, slopeTwoPoints, geometricMean, harmonicMean, quadraticMean, centralTendency, meanMedianMode, range, probability, permutations, ...integers, ...divisibility, ...fractions, ...decimals, ...proportionMeasure, metricPrefixes, ...geometryMeasures, ...numeration, ...numberTheory, ...fractionTypes, ...sets, ...measuresStats, ...percent, ...decimalContext, ...geometryFigures, ...transformations, ...graphs, parentheses, repeatingDecimals, fractionPercent, polygonPerimeter, ...numbersExtra, ...ratiosPack, ...measuresExtra, ...geometryExtra, ...geometryAngles, ...geometryShapes, ...statsExtra] as ExerciseDefinition[]),
  locales,
  taxonomy,
  libraries: [kitMath],
};

export { centralTendency, combinations, meanMedianMode, metricPrefixes, geometricMean, harmonicMean, linearEquations, permutations, probability, quadraticMean, range, slopeTwoPoints };
export * from "./integers.js";
export { integerDivisibility, integerDivisionRemainder, divisibilityTrap } from "./divisibility.js";
export * from "./fractions.js";
export * from "./decimals.js";
export * from "./proportion-measure.js";
export * from "./geometry-measures.js";
export * from "./numeration.js";
export * from "./number-theory.js";
export * from "./fraction-types.js";
export * from "./sets.js";
export * from "./measures-stats.js";
export * from "./percent.js";
export * from "./geometry-figures.js";
export * from "./transformations.js";
export * from "./graphs.js";
export { parentheses } from "./parentheses.js";
export { fractionPercent, repeatingDecimals } from "./conversions.js";
export { polygonPerimeter } from "./perimeter.js";
export * from "./decimal-context.js";
export * from "./numbers-extra.js";
export * from "./ratios.js";
export * from "./measures-extra.js";
export * from "./geometry-extra.js";
export * from "./geometry-angles.js";
export * from "./geometry-shapes.js";
export * from "./stats-extra.js";
export { localeParts } from "./locales.js";
export { classification } from "./classification.js";
