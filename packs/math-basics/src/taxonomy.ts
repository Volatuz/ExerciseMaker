import type { TaxonomyArea } from "@exammaker/core";

/**
 * Where each generator sits when browsing: Area > Subtopic > exercise. Every generator in the pack must appear
 * exactly once (a test enforces it), and every label must exist in English (other locales fall back to it).
 */
export const taxonomy: TaxonomyArea[] = [
  {
    id: "numeration",
    subtopics: [
      { id: "roman", generators: ["numeration.roman-to-arabic", "numeration.arabic-to-roman"] },
      { id: "positional", generators: ["numeration.binary-to-decimal", "numeration.decimal-to-binary", "numeration.base-to-decimal"] },
    ],
  },
  {
    id: "sets",
    subtopics: [
      { id: "notation", generators: ["sets.extension-to-comprehension", "sets.comprehension-to-extension", "sets.cardinality"] },
      { id: "relations", generators: ["sets.membership", "sets.inclusion"] },
      { id: "operations", generators: ["sets.operations", "sets.venn-problems"] },
    ],
  },
  {
    id: "integers",
    subtopics: [
      { id: "operations", generators: ["integers.add-subtract", "integers.multiply-divide", "integers.order-of-operations", "integers.parentheses", "integers.long-multiplication"] },
      { id: "order-absolute", generators: ["integers.compare", "integers.absolute-value"] },
      { id: "divisibility", generators: ["integers.divisibility", "integers.division-remainder"] },
      { id: "number-theory", generators: ["integers.multiples", "integers.divisors", "integers.primes", "integers.prime-factorization", "integers.gcd", "integers.lcm"] },
      { id: "powers-roots", generators: ["integers.powers", "integers.roots", "integers.logarithms"] },
      { id: "problems", generators: ["integers.word-problems"] },
    ],
  },
  {
    id: "rationals",
    subtopics: [{ id: "order", generators: ["rationals.order", "rationals.number-line"] }],
  },
  {
    id: "fractions",
    subtopics: [
      { id: "concepts", generators: ["fractions.equivalent", "fractions.simplify", "fractions.compare", "fractions.mixed-numbers", "fractions.proper-improper", "fractions.like-unlike", "fractions.from-picture"] },
      { id: "operations", generators: ["fractions.add-subtract", "fractions.multiply", "fractions.divide", "fractions.powers-roots", "fractions.order-of-operations"] },
      { id: "problems", generators: ["fractions.word-problems"] },
    ],
  },
  {
    id: "decimals",
    subtopics: [
      { id: "concepts", generators: ["decimals.fraction-to-decimal", "decimals.decimal-to-fraction", "decimals.repeating", "decimals.place-value", "decimals.compare", "decimals.rounding", "decimals.words-to-number", "decimals.from-grid", "decimals.number-line"] },
      { id: "operations", generators: ["decimals.add-subtract", "decimals.powers-of-ten", "decimals.multiply", "decimals.divide"] },
      { id: "estimation", generators: ["decimals.scientific-notation", "decimals.estimation"] },
      { id: "problems", generators: ["decimals.unit-price", "decimals.word-problems"] },
    ],
  },
  {
    id: "patterns",
    subtopics: [{ id: "sequences", generators: ["patterns.sequences"] }],
  },
  {
    id: "algebra",
    subtopics: [{ id: "linear-equations", generators: ["algebra.one-step-equations", "algebra.linear-equations"] }],
  },
  {
    id: "proportionality",
    subtopics: [
      { id: "rule-of-three", generators: ["proportionality.direct", "proportionality.inverse", "proportionality.compound"] },
      { id: "ratios", generators: ["proportionality.ratios", "proportionality.scale", "proportionality.sharing", "proportionality.variation-type"] },
      { id: "percent", generators: ["proportionality.fraction-percent", "proportionality.percent-problems", "proportionality.simple-interest", "proportionality.percent-change"] },
    ],
  },
  {
    id: "measurement",
    subtopics: [
      { id: "length", generators: ["measurement.metric-length", "measurement.imperial-length", "measurement.castilla-length"] },
      { id: "prefixes", generators: ["measurement.metric-prefixes"] },
      { id: "area-volume", generators: ["measurement.area-units", "measurement.volume-capacity"] },
      { id: "mass-time", generators: ["measurement.mass", "measurement.time-sexagesimal"] },
    ],
  },
  {
    id: "geometry",
    subtopics: [
      { id: "coordinate-plane", generators: ["geometry.coordinates"] },
      { id: "angles", generators: ["geometry.angle-measure", "geometry.angle-classify", "geometry.angle-pairs", "geometry.parallel-transversal", "geometry.interior-angles"] },
      { id: "polygons", generators: ["geometry.polygon-identify", "geometry.convex-concave", "geometry.polygon-perimeter", "geometry.triangle-classify"] },
      { id: "transformations", generators: ["geometry.reflection", "geometry.translation", "geometry.rotation", "geometry.symmetry-axes", "geometry.scale-factor"] },
      { id: "right-triangles", generators: ["geometry.pythagorean"] },
      { id: "polygon-areas", generators: ["geometry.triangle-area", "geometry.quadrilateral-area", "geometry.composite-area", "geometry.regular-polygon-area"] },
      { id: "solids", generators: ["geometry.prism-volume", "geometry.prism-surface", "geometry.solids-euler"] },
      { id: "circle", generators: ["geometry.circle-area", "geometry.circumference"] },
      { id: "analytic", generators: ["geometry.slope-two-points", "geometry.distance-two-points"] },
    ],
  },
  {
    id: "statistics",
    subtopics: [
      {
        id: "central-tendency",
        generators: ["statistics.central-tendency", "statistics.mean-median-mode", "statistics.frequency-mean", "statistics.geometric-mean", "statistics.harmonic-mean", "statistics.quadratic-mean"],
      },
      { id: "dispersion", generators: ["statistics.range"] },
      { id: "data", generators: ["statistics.population-sample", "statistics.variable-types", "statistics.summation"] },
      { id: "frequency", generators: ["statistics.frequency-table"] },
      { id: "graphs", generators: ["statistics.bar-chart", "statistics.line-chart", "statistics.pie-chart", "statistics.histogram"] },
    ],
  },
  {
    id: "probability",
    subtopics: [
      { id: "simple-events", generators: ["probability.simple-events"] },
      { id: "experimental", generators: ["probability.experimental"] },
    ],
  },
  {
    id: "combinatorics",
    subtopics: [
      { id: "counting", generators: ["combinatorics.multiplication-principle"] },
      { id: "combinations", generators: ["combinatorics.combinations"] },
      { id: "permutations", generators: ["combinatorics.permutations"] },
    ],
  },
];
