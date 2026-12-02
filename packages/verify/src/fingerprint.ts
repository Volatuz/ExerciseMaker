import { answerItems, generate, levelsOf } from "@exammaker/core";
import type { ExerciseDefinition, ExerciseInstance, TaxonomyArea } from "@exammaker/core";
import type { Catalog } from "@exammaker/i18n";
import { messageRefs } from "./index.js";

/**
 * Fingerprints say whether a generator's visible output changed. One generator's fingerprint hashes the instances
 * the browser checks open (seed "e2e", every level and format) plus a few more seeds, as JSON and as rendered text in every
 * locale. Equal fingerprints mean the same exercises, worded the same way, so a browser check that passed before
 * would see exactly what it saw then (as long as the app's own code did not change).
 */
export const FINGERPRINT_SEEDS = ["e2e", "fp-1", "fp-2", "fp-3"];

/** 53-bit string hash (cyrb53), as 14 hex digits. Not cryptographic; only for change detection. */
export function hash53(s: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

/** Everything a reader sees of an instance in one locale. */
function rendered(inst: ExerciseInstance, catalog: Catalog, locale: string): string[] {
  const shown = [...answerItems(inst.answer), ...inst.distractors];
  return [...messageRefs(inst).map((m) => catalog.t(m, locale)), ...shown.map((x) => catalog.display(x, locale))];
}

export function fingerprint(def: ExerciseDefinition, catalog: Catalog, locales: readonly string[]): string {
  const parts: unknown[] = [];
  for (const format of def.formats)
    for (const level of levelsOf(def))
      for (const seed of FINGERPRINT_SEEDS) {
        const inst = generate(def, { seed, level, format });
        parts.push(inst, ...locales.map((l) => rendered(inst, catalog, l)));
      }
  return hash53(JSON.stringify(parts));
}

/** Key for the pack-wide entry: where generators sit in the pickers and the labels shown there. */
export const LAYOUT_KEY = "(pickers)";
/**
 * Key for the picker tree itself, as JSON: each area and subtopic with a hash of its labels and its generator ids.
 * When LAYOUT_KEY changed, scripts/changed-generators.mjs reads it to tell a tree that only gained exercises (new
 * ones appended to a subtopic, new subtopics or areas) from one where existing entries moved or were relabelled.
 */
export const TREE_KEY = "(pickers-tree)";

/**
 * Fingerprints of every generator of a pack, sorted by id, plus two entries for the picker layout (taxonomy and its
 * labels): a hash, and the tree it was computed from (see TREE_KEY).
 */
export function packFingerprints(
  pack: { generators: readonly ExerciseDefinition[]; taxonomy: readonly TaxonomyArea[] },
  catalog: Catalog,
  locales: readonly string[],
): Record<string, string> {
  const labels = locales.map((l) =>
    pack.taxonomy.map((a) => [catalog.t({ key: `taxonomy.area.${a.id}` }, l), a.subtopics.map((s) => [catalog.t({ key: `taxonomy.subtopic.${a.id}.${s.id}` }, l), s.generators])]),
  );
  const label = (key: string) => hash53(JSON.stringify(locales.map((l) => catalog.t({ key }, l))));
  const tree = pack.taxonomy.map((a) => ({
    area: a.id,
    label: label(`taxonomy.area.${a.id}`),
    subtopics: a.subtopics.map((s) => ({ id: s.id, label: label(`taxonomy.subtopic.${a.id}.${s.id}`), generators: s.generators })),
  }));
  const out: Record<string, string> = { [LAYOUT_KEY]: hash53(JSON.stringify(labels)), [TREE_KEY]: JSON.stringify(tree) };
  for (const def of [...pack.generators].sort((a, b) => a.id.localeCompare(b.id))) out[def.id] = fingerprint(def, catalog, locales);
  return out;
}
