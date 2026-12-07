import { defineExercise, type ExerciseDefinition, type Stage } from "@exammaker/core";

/**
 * What each generator practises (skills in the shared skill graph, `@exammaker/curriculum`, the main one first)
 * and the stage of each of its levels, easiest first. Every generator of the pack must be here exactly once, with
 * one stage per level (a test enforces it). This adds metadata only: no exercise changes.
 *
 * A level's stage is where its content is typically taught: P (primary) when students usually meet it by the end
 * of primary school (for example the US Common Core up to grade 5), L (lower secondary) for grades 6 to 9 content,
 * U (upper secondary) for content usually left to grades 10 to 12. The pack targets Colombian grades 6 and 7, so
 * most levels are L, and easy levels that review primary work are P. Grades of a given country are not set here:
 * they come from the curriculum files.
 */
const P: Stage = "primary";
const L: Stage = "lower-secondary";
const U: Stage = "upper-secondary";

type Entry = readonly [id: string, skills: readonly string[], stages: readonly Stage[]];

export const classification: readonly Entry[] = [
  // Numeral systems
  ["numeration.roman-to-arabic", ["math.number.numeration.roman"], [P, P, P, P, L]],
  ["numeration.arabic-to-roman", ["math.number.numeration.roman"], [P, P, P, P, P]],
  ["numeration.binary-to-decimal", ["math.number.numeration.positional"], [L, L, L, L, L]],
  ["numeration.decimal-to-binary", ["math.number.numeration.positional"], [L, L, L, L, L]],
  ["numeration.base-to-decimal", ["math.number.numeration.positional"], [L, L, L, L, L]],

  // Sets
  ["sets.extension-to-comprehension", ["math.sets.notation"], [L, L, L]],
  ["sets.comprehension-to-extension", ["math.sets.notation"], [L, L, L]],
  ["sets.cardinality", ["math.sets.notation"], [L, L, L]],
  ["sets.membership", ["math.sets.relations"], [L, L, L]],
  ["sets.inclusion", ["math.sets.relations"], [L, L, L]],
  ["sets.operations", ["math.sets.operations"], [L, L, L, L, L]],
  ["sets.venn-problems", ["math.sets.operations"], [L, L, L, L, L]],

  // Whole numbers and integers
  ["integers.long-multiplication", ["math.number.whole.operations"], [P, P, P, P, P]],
  ["integers.division-remainder", ["math.number.whole.operations"], [P, P, P, L]],
  ["integers.parentheses", ["math.number.whole.operations"], [P, P, P, L, L]],
  ["integers.divisibility", ["math.number.whole.divisibility"], [P, P, P, L, L]],
  ["integers.divisors", ["math.number.whole.divisibility"], [P, P, L, L, L]],
  ["integers.multiples", ["math.number.whole.divisibility"], [P, P, L, L, L]],
  ["integers.primes", ["math.number.whole.primes"], [P, P, L, L, L]],
  ["integers.prime-factorization", ["math.number.whole.primes"], [L, L, L, L, L]],
  ["integers.gcd", ["math.number.whole.gcd-lcm"], [L, L, L, L, L]],
  ["integers.lcm", ["math.number.whole.gcd-lcm"], [L, L, L, L, L]],
  ["integers.compare", ["math.number.integers.order"], [L, L, L, L, L]],
  ["integers.absolute-value", ["math.number.integers.order"], [L, L, L]],
  ["integers.add-subtract", ["math.number.integers.operations"], [L, L, L, L, L]],
  ["integers.multiply-divide", ["math.number.integers.operations"], [L, L, L]],
  ["integers.order-of-operations", ["math.number.integers.operations"], [P, L, L, L, L]],
  ["integers.word-problems", ["math.number.integers.problems"], [L, L, L, L, L]],
  ["integers.powers", ["math.number.powers-roots.powers"], [L, L, L]],
  ["integers.roots", ["math.number.powers-roots.roots"], [L, L, L]],
  // Colombia teaches logarithms with whole results in grade 6; their properties (level 2) come later.
  ["integers.logarithms", ["math.number.powers-roots.logarithms"], [L, L, U]],

  // Rational numbers
  ["rationals.order", ["math.number.rationals.order"], [L, L, L, L, L]],
  ["rationals.number-line", ["math.number.rationals.order", "math.number.integers.order"], [L, L, L, L, L]],

  // Fractions
  ["fractions.equivalent", ["math.number.fractions.concepts"], [P, P, P]],
  ["fractions.simplify", ["math.number.fractions.concepts"], [P, P, L]],
  ["fractions.compare", ["math.number.fractions.concepts"], [P, P, L, L, L]],
  ["fractions.mixed-numbers", ["math.number.fractions.concepts"], [P, P, L]],
  ["fractions.proper-improper", ["math.number.fractions.concepts"], [P, P, P]],
  ["fractions.like-unlike", ["math.number.fractions.concepts"], [P, P, P]],
  ["fractions.from-picture", ["math.number.fractions.concepts"], [P, P, P, P, P]],
  ["fractions.add-subtract", ["math.number.fractions.operations"], [P, P, L, L, L]],
  ["fractions.multiply", ["math.number.fractions.operations"], [P, L, L, L, L]],
  ["fractions.divide", ["math.number.fractions.operations"], [L, L, L]],
  ["fractions.powers-roots", ["math.number.fractions.operations", "math.number.powers-roots.powers"], [L, L, L]],
  ["fractions.order-of-operations", ["math.number.fractions.operations"], [L, L, L, L, L]],
  ["fractions.word-problems", ["math.number.fractions.problems"], [P, P, L]],

  // Decimals
  ["decimals.fraction-to-decimal", ["math.number.decimals.conversions"], [P, L, L, L, L]],
  ["decimals.decimal-to-fraction", ["math.number.decimals.conversions"], [P, P, L, L, L]],
  ["decimals.repeating", ["math.number.decimals.conversions"], [L, L, L, L, L]],
  ["decimals.place-value", ["math.number.decimals.concepts"], [P, P, L, L, L]],
  ["decimals.compare", ["math.number.decimals.concepts"], [P, P, L, L, L]],
  ["decimals.rounding", ["math.number.decimals.estimation"], [P, P, L, L, L]],
  ["decimals.words-to-number", ["math.number.decimals.concepts"], [P, P, L, L, L]],
  ["decimals.from-grid", ["math.number.decimals.concepts"], [P, P, P, P]],
  ["decimals.number-line", ["math.number.decimals.concepts"], [P, P, P, L, L]],
  ["decimals.add-subtract", ["math.number.decimals.operations"], [P, P, L, L, L]],
  ["decimals.powers-of-ten", ["math.number.decimals.operations"], [P, P, L, L, L]],
  ["decimals.multiply", ["math.number.decimals.operations"], [P, P, L, L, L]],
  ["decimals.divide", ["math.number.decimals.operations"], [P, L, L, L, L]],
  ["decimals.scientific-notation", ["math.number.decimals.scientific-notation"], [L, L, L, L, L]],
  ["decimals.estimation", ["math.number.decimals.estimation"], [P, P, P, L, L]],
  ["decimals.unit-price", ["math.number.decimals.problems", "math.ratio.ratios"], [L, L, L, L, L]],
  ["decimals.word-problems", ["math.number.decimals.problems"], [P, P, P, L, L]],

  // Algebra
  ["patterns.sequences", ["math.algebra.patterns"], [P, L, L, L, L]],
  ["statistics.summation", ["math.algebra.summation"], [L, L, L, L, L]],
  ["algebra.one-step-equations", ["math.algebra.equations.linear"], [L, L, L]],
  ["algebra.linear-equations", ["math.algebra.equations.linear"], [L, L, L, L, L]],
  ["geometry.slope-two-points", ["math.algebra.linear-functions", "math.geometry.coordinates"], [L, L, L]],

  // Ratios and proportionality
  ["proportionality.direct", ["math.ratio.proportion"], [L, L, L, L, L]],
  ["proportionality.inverse", ["math.ratio.proportion"], [L, L, L, L, L]],
  ["proportionality.compound", ["math.ratio.proportion"], [L, L, L]],
  ["proportionality.variation-type", ["math.ratio.proportion"], [L, L, L, L, L]],
  ["proportionality.ratios", ["math.ratio.ratios"], [L, L, L, L, L]],
  ["proportionality.sharing", ["math.ratio.ratios"], [L, L, L, L, L]],
  ["proportionality.scale", ["math.ratio.scale", "math.measurement.length"], [L, L, L, L, L]],
  ["proportionality.fraction-percent", ["math.ratio.percent", "math.number.fractions.concepts"], [L, L, L, L, L]],
  ["proportionality.percent-problems", ["math.ratio.percent"], [L, L, L, L, L]],
  ["proportionality.percent-change", ["math.ratio.percent"], [L, L, L, L, L]],
  ["proportionality.simple-interest", ["math.ratio.interest"], [L, L, L, L, L]],

  // Measurement
  ["measurement.metric-length", ["math.measurement.length"], [P, P, P, L, L]],
  ["measurement.imperial-length", ["math.measurement.length"], [P, P, L]],
  ["measurement.castilla-length", ["math.measurement.length"], [L, L, L, L, L]],
  ["measurement.metric-prefixes", ["math.measurement.prefixes"], [P, L, L]],
  ["measurement.area-units", ["math.measurement.area-volume"], [L, L, L, L, L]],
  ["measurement.volume-capacity", ["math.measurement.area-volume"], [P, L, L, L, L]],
  ["measurement.mass", ["math.measurement.mass"], [P, P, L, L, L]],
  ["measurement.time-sexagesimal", ["math.measurement.time", "math.geometry.angles"], [P, P, P, P, L]],

  // Geometry
  ["geometry.angle-classify", ["math.geometry.angles"], [P, P, L]],
  ["geometry.angle-measure", ["math.geometry.angles"], [P, P, P, P, P]],
  ["geometry.angle-pairs", ["math.geometry.angles"], [L, L, L, L, L]],
  ["geometry.parallel-transversal", ["math.geometry.angles"], [L, L, L, L, L]],
  ["geometry.interior-angles", ["math.geometry.angles", "math.geometry.polygons"], [L, L, L, L, L]],
  ["geometry.polygon-identify", ["math.geometry.polygons"], [P, P, P]],
  ["geometry.convex-concave", ["math.geometry.polygons"], [L, L, L]],
  ["geometry.triangle-classify", ["math.geometry.polygons"], [P, P, L, L, L]],
  ["geometry.polygon-perimeter", ["math.geometry.perimeter-area"], [P, P, P, P, L]],
  ["geometry.triangle-area", ["math.geometry.perimeter-area"], [L, L, L, L, L]],
  ["geometry.quadrilateral-area", ["math.geometry.perimeter-area"], [P, L, L, L, L]],
  ["geometry.regular-polygon-area", ["math.geometry.perimeter-area"], [L, L, L, L, L]],
  ["geometry.composite-area", ["math.geometry.perimeter-area"], [P, P, L, L, L]],
  ["geometry.circumference", ["math.geometry.circles"], [L, L, L]],
  ["geometry.circle-area", ["math.geometry.circles", "math.geometry.perimeter-area"], [L, L, L]],
  ["geometry.solids-euler", ["math.geometry.solids"], [P, L, L, L, L]],
  ["geometry.prism-volume", ["math.geometry.solids"], [P, L, L, L, L]],
  ["geometry.prism-surface", ["math.geometry.solids", "math.geometry.perimeter-area"], [L, L, L, L, L]],
  ["geometry.coordinates", ["math.geometry.coordinates"], [P, P, L, L, L]],
  ["geometry.distance-two-points", ["math.geometry.coordinates", "math.geometry.right-triangles"], [L, L, L, L, L]],
  ["geometry.pythagorean", ["math.geometry.right-triangles"], [L, L, L, L, L]],
  ["geometry.translation", ["math.geometry.transformations"], [P, L, L, L, L]],
  ["geometry.reflection", ["math.geometry.transformations"], [L, L, L, L, L]],
  ["geometry.rotation", ["math.geometry.transformations"], [L, L, L, L, L]],
  ["geometry.symmetry-axes", ["math.geometry.transformations"], [P, P, P, L, L]],
  ["geometry.scale-factor", ["math.geometry.transformations", "math.ratio.scale"], [L, L, L, L, L]],

  // Statistics
  ["statistics.population-sample", ["math.statistics.data"], [L, L, L]],
  ["statistics.variable-types", ["math.statistics.data"], [L, L, L]],
  ["statistics.frequency-table", ["math.statistics.frequency"], [P, L, L, L, L]],
  ["statistics.bar-chart", ["math.statistics.graphs"], [P, P, P, P, L]],
  ["statistics.line-chart", ["math.statistics.graphs"], [P, P, P, P, L]],
  ["statistics.pie-chart", ["math.statistics.graphs", "math.ratio.percent"], [L, L, L, L, L]],
  ["statistics.histogram", ["math.statistics.graphs"], [L, L, L, L]],
  ["statistics.central-tendency", ["math.statistics.center"], [L, L, L, L, L]],
  ["statistics.mean-median-mode", ["math.statistics.center"], [L, L, L, L]],
  ["statistics.frequency-mean", ["math.statistics.center", "math.statistics.frequency"], [L, L, L, L, L]],
  // No curriculum code: kept at the stage of the Colombian secondary syllabus (SIDAMAT) they come from.
  ["statistics.geometric-mean", ["math.statistics.center"], [L, L, L, L, L]],
  ["statistics.harmonic-mean", ["math.statistics.center"], [L, L, L, L, L]],
  ["statistics.quadratic-mean", ["math.statistics.center"], [L, L, L, L, L]],
  ["statistics.range", ["math.statistics.spread"], [L, L, L]],

  // Probability and counting
  ["combinatorics.multiplication-principle", ["math.probability.counting"], [L, L, L, L, L]],
  ["combinatorics.permutations", ["math.probability.counting"], [U, U, U]],
  ["combinatorics.combinations", ["math.probability.counting"], [U, U, U]],
  ["probability.simple-events", ["math.probability.events"], [L, L, L]],
  ["probability.experimental", ["math.probability.events", "math.statistics.frequency"], [L, L, L, L, L]],
];

/**
 * The generators with their skills and level stages filled in from `classification`. Throws on a generator that is
 * missing from the table, an id the table lists twice or that is not a generator, or a wrong number of stages.
 */
export function classify(generators: readonly ExerciseDefinition[]): ExerciseDefinition[] {
  const table = new Map<string, Entry>();
  for (const e of classification) {
    if (table.has(e[0])) throw new Error(`classification lists ${e[0]} twice`);
    table.set(e[0], e);
  }
  const known = new Set(generators.map((g) => g.id));
  for (const id of table.keys()) if (!known.has(id)) throw new Error(`classification lists ${id}, which is not a generator of the pack`);
  return generators.map((def) => {
    const e = table.get(def.id);
    if (!e) throw new Error(`${def.id} is missing from src/classification.ts (skills and the stage of each level)`);
    // defineExercise checks one stage per level, known stages, and that stages never go down.
    return defineExercise({ ...def, skills: e[1], levelInfo: e[2].map((stage) => ({ stage })) });
  });
}
