import type { TaxonomyArea } from "@exammaker/core";

/**
 * Where each generator sits when browsing: Area > Subtopic > exercise. Every generator in the pack must appear
 * exactly once (a test enforces it), and every label must exist in every locale.
 */
export const taxonomy: TaxonomyArea[] = [
  {
    id: "algebra",
    subtopics: [{ id: "linear-equations", generators: ["algebra.linear-equations"] }],
  },
  {
    id: "geometry",
    subtopics: [{ id: "analytic", generators: ["geometry.slope-two-points"] }],
  },
  {
    id: "statistics",
    subtopics: [
      {
        id: "central-tendency",
        generators: ["statistics.central-tendency", "statistics.geometric-mean", "statistics.harmonic-mean", "statistics.quadratic-mean"],
      },
      { id: "dispersion", generators: ["statistics.range"] },
    ],
  },
  {
    id: "probability",
    subtopics: [{ id: "simple-events", generators: ["probability.simple-events"] }],
  },
  {
    id: "combinatorics",
    subtopics: [
      { id: "combinations", generators: ["combinatorics.combinations"] },
      { id: "permutations", generators: ["combinatorics.permutations"] },
    ],
  },
];
