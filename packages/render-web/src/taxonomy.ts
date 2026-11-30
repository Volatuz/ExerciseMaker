import type { TaxonomyArea } from "@exammaker/core";

/** Group id for generators a pack did not place in its taxonomy. */
export const OTHER = "other";

export interface Placement {
  area: string;
  subtopic: string;
}

/**
 * The taxonomy limited to generators that exist, in the pack's order, with empty groups dropped and any
 * unplaced generators collected under other > other so nothing becomes unreachable.
 */
export function browseTree(taxonomy: readonly TaxonomyArea[], ids: readonly string[]): TaxonomyArea[] {
  const known = new Set(ids);
  const placed = new Set<string>();
  const tree: TaxonomyArea[] = [];
  for (const a of taxonomy) {
    const subtopics = a.subtopics
      .map((s) => ({ id: s.id, generators: s.generators.filter((g) => known.has(g) && !placed.has(g)) }))
      .filter((s) => s.generators.length > 0);
    for (const s of subtopics) for (const g of s.generators) placed.add(g);
    if (subtopics.length) tree.push({ id: a.id, subtopics });
  }
  const rest = ids.filter((g) => !placed.has(g));
  if (rest.length) tree.push({ id: OTHER, subtopics: [{ id: OTHER, generators: rest }] });
  return tree;
}

/** Where a generator sits in a tree from browseTree, or null if it is not there. */
export function locate(tree: readonly TaxonomyArea[], id: string): Placement | null {
  for (const a of tree) for (const s of a.subtopics) if (s.generators.includes(id)) return { area: a.id, subtopic: s.id };
  return null;
}

/** First generator of an area (optionally of one subtopic): what a cascading picker selects after a change. */
export function firstGenerator(tree: readonly TaxonomyArea[], area: string, subtopic?: string): string | null {
  const a = tree.find((x) => x.id === area);
  const s = subtopic === undefined ? a?.subtopics[0] : a?.subtopics.find((x) => x.id === subtopic);
  return s?.generators[0] ?? null;
}

/** Catalog keys for group labels; OTHER uses the UI catalog. */
export const areaLabelKey = (area: string) => (area === OTHER ? "ui.taxonomy.other" : `taxonomy.area.${area}`);
export const subtopicLabelKey = (area: string, subtopic: string) => (area === OTHER ? "ui.taxonomy.other" : `taxonomy.subtopic.${area}.${subtopic}`);
